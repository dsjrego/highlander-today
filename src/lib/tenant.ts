import { TenantDomainStatus } from '@prisma/client';
import { db } from './db';
import { runAsPlatform } from './tenant-scope';

export interface ResolveTenantCommunityOptions {
  preferredCommunityId?: string;
  preferredDomain?: string;
  host?: string;
}

export function normalizeDomain(domain: string) {
  return domain
    .trim()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split(':')[0]
    .toLowerCase();
}

export function isLocalDevelopmentHost(domain: string) {
  return domain === 'localhost' || domain === '127.0.0.1';
}

async function findCommunityIdByTenantDomain(domain: string) {
  const tenantDomain = await db.tenantDomain.findFirst({
    where: {
      domain: {
        equals: domain,
        mode: 'insensitive',
      },
      status: TenantDomainStatus.ACTIVE,
    },
    select: { communityId: true },
  });

  return tenantDomain?.communityId ?? null;
}

async function findCommunityIdByLegacyDomain(domain: string) {
  const community = await db.community.findFirst({
    where: {
      domain: {
        equals: domain,
        mode: 'insensitive',
      },
    },
    select: { id: true },
  });

  return community?.id ?? null;
}

/**
 * Per-process cache for domain -> community resolution. Every request needs this answer, and
 * tenant domains change rarely. Each server instance keeps its own copy, so a domain change made
 * on one instance reaches the others within TENANT_CACHE_TTL_MS; the instance that made the change
 * clears its copy immediately via clearTenantResolutionCache().
 */
const TENANT_CACHE_TTL_MS = 60_000;
const TENANT_NEGATIVE_CACHE_TTL_MS = 10_000;

// Set TENANT_RESOLUTION_CACHE=off where tenant routing is edited directly in the database (browser
// test fixtures); admin domain changes already clear the cache.
function isTenantResolutionCacheEnabled() {
  return process.env.TENANT_RESOLUTION_CACHE?.trim().toLowerCase() !== 'off';
}
const TENANT_CACHE_MAX_ENTRIES = 1_000;

const tenantResolutionCache = new Map<
  string,
  { communityId: string | null; expiresAt: number; pending?: Promise<string | null> }
>();

export function clearTenantResolutionCache() {
  tenantResolutionCache.clear();
}

export async function resolveCommunityIdByDomain(domain: string) {
  const normalizedDomain = normalizeDomain(domain);

  if (!normalizedDomain) {
    return null;
  }

  if (!isTenantResolutionCacheEnabled()) {
    return runAsPlatform(() => resolveCommunityIdByDomainUncached(normalizedDomain));
  }

  const now = Date.now();
  const cached = tenantResolutionCache.get(normalizedDomain);
  if (cached) {
    if (cached.pending) {
      return cached.pending;
    }
    if (cached.expiresAt > now) {
      return cached.communityId;
    }
    tenantResolutionCache.delete(normalizedDomain);
  }

  // The lookup reads routing tables that are not tenant-scoped. It must run without a tenant
  // scope: deriving a scope for these queries would ask this same function again and wait on itself.
  const pending = runAsPlatform(() => resolveCommunityIdByDomainUncached(normalizedDomain));
  tenantResolutionCache.set(normalizedDomain, { communityId: null, expiresAt: 0, pending });

  try {
    const communityId = await pending;
    if (tenantResolutionCache.size >= TENANT_CACHE_MAX_ENTRIES) {
      const oldestKey = tenantResolutionCache.keys().next().value;
      if (oldestKey !== undefined) {
        tenantResolutionCache.delete(oldestKey);
      }
    }
    tenantResolutionCache.set(normalizedDomain, {
      communityId,
      expiresAt:
        Date.now() + (communityId ? TENANT_CACHE_TTL_MS : TENANT_NEGATIVE_CACHE_TTL_MS),
    });
    return communityId;
  } catch (error) {
    tenantResolutionCache.delete(normalizedDomain);
    throw error;
  }
}

async function resolveCommunityIdByDomainUncached(domain: string) {
  const normalizedDomain = normalizeDomain(domain);

  if (!normalizedDomain) {
    return null;
  }

  const candidateDomains = [normalizedDomain, `www.${normalizedDomain}`];

  for (const candidate of candidateDomains) {
    const communityId =
      (await findCommunityIdByTenantDomain(candidate)) ||
      (await findCommunityIdByLegacyDomain(candidate));

    if (communityId) {
      return communityId;
    }
  }

  if (isLocalDevelopmentHost(normalizedDomain)) {
    return (await db.community.findFirst({
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    }))?.id ?? null;
  }

  return null;
}

export async function resolveTenantCommunityId(options?: ResolveTenantCommunityOptions) {
  if (options?.preferredCommunityId) {
    return options.preferredCommunityId;
  }

  if (options?.preferredDomain) {
    const communityId = await resolveCommunityIdByDomain(options.preferredDomain);
    if (communityId) {
      return communityId;
    }
  }

  if (options?.host) {
    const communityId = await resolveCommunityIdByDomain(options.host);
    if (communityId) {
      return communityId;
    }
  }

  if (options?.preferredDomain || options?.host) {
    return null;
  }

  return null;
}
