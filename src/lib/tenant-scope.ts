import type { AsyncLocalStorage as NodeAsyncLocalStorage } from 'node:async_hooks';
import { Prisma, PrismaClient } from '@prisma/client';

/**
 * Database-enforced tenant isolation (row-level security).
 *
 * Tenant-owned tables carry Postgres policies (see the
 * `20261130000000_tenant_row_level_security` migration) that only return or accept rows whose
 * `communityId` matches the transaction setting `app.current_community_id`. This module sets that
 * value for every query:
 *
 * 1. An explicit scope from `runWithTenantScope` / `runAsPlatform` wins.
 * 2. Otherwise, inside a Next.js request, the tenant comes from the trusted `x-community-id`
 *    header (set by middleware) or, failing that, from the request host.
 * 3. Outside a request (scripts, migrations, jobs) no tenant is set and the policies allow all
 *    rows. Background work that acts for one tenant should wrap itself in `runWithTenantScope`.
 *
 * Set TENANT_RLS_SCOPING=off to stop sending the setting (policies then allow all rows) as an
 * emergency fallback. It is on by default.
 */

export const TENANT_SETTING_NAME = 'app.current_community_id';

type TenantScope =
  | { mode: 'community'; communityId: string }
  | { mode: 'platform' }
  // Inside an array-form transaction whose first statement already set the tenant.
  | { mode: 'batch' };

// Loaded without a static import because some client components import modules that import the
// database client; browser bundles cannot resolve Node built-ins. Next.js installs
// globalThis.AsyncLocalStorage on the server; plain Node (scripts, tests) uses getBuiltinModule.
type AsyncLocalStorageConstructor = new <S>() => NodeAsyncLocalStorage<S>;

function loadAsyncLocalStorage(): AsyncLocalStorageConstructor {
  const fromGlobal = (globalThis as { AsyncLocalStorage?: AsyncLocalStorageConstructor })
    .AsyncLocalStorage;
  if (fromGlobal) return fromGlobal;
  const nodeProcess = globalThis.process as
    | (NodeJS.Process & { getBuiltinModule?: (id: string) => unknown })
    | undefined;
  const builtin = nodeProcess?.getBuiltinModule?.('node:async_hooks') as
    | { AsyncLocalStorage: AsyncLocalStorageConstructor }
    | undefined;
  if (builtin) return builtin.AsyncLocalStorage;
  // Browser bundles never query the database; a pass-through keeps the module importable there.
  return class PassThroughStorage<S> {
    getStore(): S | undefined {
      return undefined;
    }
    run<R>(_store: S, fn: () => R): R {
      return fn();
    }
  } as unknown as AsyncLocalStorageConstructor;
}

const tenantScopeStorage = new (loadAsyncLocalStorage())<TenantScope>();

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Run `fn` with every database query limited to one community's rows.
 *
 * The result is awaited inside the scope on purpose: Prisma queries are lazy and only start when
 * awaited, so returning an un-awaited query would otherwise run it after the scope has ended.
 */
export function runWithTenantScope<T>(communityId: string, fn: () => T | PromiseLike<T>): Promise<T> {
  if (!communityId?.trim()) {
    return Promise.reject(new Error('runWithTenantScope requires a community id'));
  }
  return tenantScopeStorage.run({ mode: 'community', communityId }, async () => await fn());
}

/**
 * Run `fn` without a tenant limit. Only for platform-level work that is already authorized to
 * span communities (site provisioning, platform super-admin views, global schedulers).
 */
export function runAsPlatform<T>(fn: () => T | PromiseLike<T>): Promise<T> {
  return tenantScopeStorage.run({ mode: 'platform' }, async () => await fn());
}

export function isTenantScopingEnabled() {
  return process.env.TENANT_RLS_SCOPING?.trim().toLowerCase() !== 'off';
}

type RequestTenantResolver = () => Promise<string | null>;

let requestTenantResolver: RequestTenantResolver = defaultRequestTenantResolver;

/** Test seam: replace how the tenant is read from the current request. */
export function setRequestTenantResolverForTesting(resolver: RequestTenantResolver | null) {
  requestTenantResolver = resolver ?? defaultRequestTenantResolver;
}

async function defaultRequestTenantResolver(): Promise<string | null> {
  let requestHeaders: Headers;
  try {
    // Loaded lazily so scripts and tests that never run inside Next.js do not need it.
    const { headers } = await import('next/headers');
    requestHeaders = (await headers()) as unknown as Headers;
  } catch (error) {
    // Let Next.js control-flow errors (e.g. "this page is dynamic") propagate unchanged.
    try {
      const { unstable_rethrow } = await import('next/navigation');
      unstable_rethrow(error);
    } catch (rethrown) {
      if (rethrown === error) throw error;
    }
    return null; // Not inside a request.
  }

  const headerCommunityId = requestHeaders.get('x-community-id');
  if (headerCommunityId && UUID_PATTERN.test(headerCommunityId)) {
    return headerCommunityId;
  }

  const host = requestHeaders.get('x-community-domain') || requestHeaders.get('host');
  if (!host) {
    return null;
  }

  const { resolveCommunityIdByDomain } = await import('./tenant');
  return resolveCommunityIdByDomain(host);
}

async function currentCommunityId(): Promise<string | null> {
  if (!isTenantScopingEnabled()) {
    return null;
  }

  const scope = tenantScopeStorage.getStore();
  if (scope) {
    return scope.mode === 'community' ? scope.communityId : null;
  }

  return requestTenantResolver();
}

function setTenantStatement(client: PrismaClient | Prisma.TransactionClient, communityId: string) {
  return client.$executeRaw`SELECT set_config(${TENANT_SETTING_NAME}, ${communityId}, TRUE)`;
}

/**
 * Wrap a Prisma client so each query runs in a short transaction that first sets the current
 * tenant. Interactive transactions set it once at the start; queries on their `tx` client then
 * run inside that transaction unchanged. Array-form `$transaction([...])` gets the tenant statement
 * prepended to the same batch.
 */
export function createTenantScopedClient<T extends PrismaClient>(base: T): T {
  // Some client components import modules that import the database client. In the browser
  // Prisma is an inert stub that throws on any property access, so leave it untouched there.
  if (typeof window !== 'undefined') {
    return base;
  }

  const extended = base.$extends({
    name: 'tenant-row-level-security',
    query: {
      async $allOperations({ args, query }) {
        if (tenantScopeStorage.getStore()?.mode === 'batch') {
          return query(args);
        }
        const communityId = await currentCommunityId();
        if (!communityId) {
          return query(args);
        }
        const [, result] = await base.$transaction([
          setTenantStatement(base, communityId),
          query(args) as Prisma.PrismaPromise<unknown>,
        ]);
        return result;
      },
    },
  });

  async function scopedTransaction(arg: unknown, options?: unknown) {
    if (typeof arg !== 'function') {
      const communityId = await currentCommunityId();
      if (!communityId) {
        return (base.$transaction as any)(arg, options);
      }
      // The batch's own operations must not open nested transactions; the first statement in
      // this same transaction sets the tenant for all of them.
      const results = await tenantScopeStorage.run({ mode: 'batch' }, () =>
        (base.$transaction as any)(
          [setTenantStatement(base, communityId), ...(arg as Prisma.PrismaPromise<unknown>[])],
          options
        )
      );
      return (results as unknown[]).slice(1);
    }

    const communityId = await currentCommunityId();
    return (base.$transaction as any)(async (tx: Prisma.TransactionClient) => {
      if (communityId) {
        await setTenantStatement(tx, communityId);
      }
      return (arg as (tx: Prisma.TransactionClient) => unknown)(tx);
    }, options);
  }

  return new Proxy(extended as unknown as T, {
    get(target, property, receiver) {
      if (property === '$transaction') {
        return scopedTransaction;
      }
      return Reflect.get(target, property, receiver);
    },
  });
}
