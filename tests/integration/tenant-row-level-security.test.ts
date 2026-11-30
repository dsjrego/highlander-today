import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { db } from '@/lib/db';
import {
  runAsPlatform,
  runWithTenantScope,
  setRequestTenantResolverForTesting,
  createTenantScopedClient,
} from '@/lib/tenant-scope';
import { clearTenantResolutionCache, resolveCommunityIdByDomain } from '@/lib/tenant';

/**
 * Proves the Postgres row-level security policies and the scoped Prisma client together keep
 * tenants apart. Connect as a NON-superuser role (superusers bypass row-level security); the
 * table-owner case is covered because the migration uses FORCE ROW LEVEL SECURITY.
 */
describe('tenant row-level security against isolated PostgreSQL', () => {
  let communityA: string;
  let communityB: string;
  let settingB: string;
  let sharedCategory: string;
  const key = `rls-${randomUUID()}`;
  // Superusers bypass row-level security. When the test database connects as one (CI), run the
  // suite through a temporary ordinary role instead.
  let client: PrismaClient = db;
  let probeRole: string | null = null;
  let probeClient: PrismaClient | null = null;

  beforeAll(async () => {
    setRequestTenantResolverForTesting(async () => null);
    const [role] = await db.$queryRaw<Array<{ rolsuper: boolean; rolbypassrls: boolean }>>`
      SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
    if (role?.rolsuper || role?.rolbypassrls) {
      probeRole = `rls_probe_${randomUUID().replace(/-/g, '').slice(0, 12)}`;
      const password = randomUUID();
      await db.$executeRawUnsafe(`CREATE ROLE ${probeRole} LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '${password}'`);
      await db.$executeRawUnsafe(`GRANT USAGE ON SCHEMA public TO ${probeRole}`);
      await db.$executeRawUnsafe(
        `GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${probeRole}`
      );
      const url = new URL(process.env.DATABASE_URL!);
      url.username = probeRole;
      url.password = password;
      probeClient = createTenantScopedClient(new PrismaClient({ datasources: { db: { url: url.toString() } } }));
      client = probeClient;
    }

    communityA = (await client.community.create({ data: { name: 'RLS A', slug: `rls-a-${randomUUID()}` } })).id;
    communityB = (await client.community.create({ data: { name: 'RLS B', slug: `rls-b-${randomUUID()}` } })).id;
    await client.siteSetting.create({ data: { communityId: communityA, key, value: 'a' } });
    settingB = (await client.siteSetting.create({ data: { communityId: communityB, key, value: 'b' } })).id;
    sharedCategory = (await client.category.create({ data: { name: 'Shared', slug: `shared-${randomUUID()}` } })).id;
  });

  afterAll(async () => {
    setRequestTenantResolverForTesting(null);
    await runAsPlatform(async () => {
      await client.category.deleteMany({ where: { id: sharedCategory } });
      await client.community.deleteMany({ where: { id: { in: [communityA, communityB] } } });
    });
    if (probeClient) await probeClient.$disconnect();
    if (probeRole) {
      await db.$executeRawUnsafe(`DROP OWNED BY ${probeRole}`);
      await db.$executeRawUnsafe(`DROP ROLE ${probeRole}`);
    }
    await db.$disconnect();
  });

  it('returns only the current tenant rows, even when a query forgets the tenant filter', async () => {
    const rows = await runWithTenantScope(communityA, () =>
      client.siteSetting.findMany({ where: { key } })
    );
    expect(rows.map((row) => row.communityId)).toEqual([communityA]);
  });

  it('hides another tenant row looked up directly by id', async () => {
    const row = await runWithTenantScope(communityA, () =>
      client.siteSetting.findUnique({ where: { id: settingB } })
    );
    expect(row).toBeNull();
  });

  it('refuses to write a row for another tenant', async () => {
    await expect(
      runWithTenantScope(communityA, () =>
        client.siteSetting.create({ data: { communityId: communityB, key: `${key}-forged`, value: 'x' } })
      )
    ).rejects.toThrow(/row-level security/i);
  });

  it('cannot update or delete another tenant rows', async () => {
    const result = await runWithTenantScope(communityA, async () => ({
      updated: await client.siteSetting.updateMany({ where: { id: settingB }, data: { value: 'hijacked' } }),
      deleted: await client.siteSetting.deleteMany({ where: { id: settingB } }),
    }));
    expect(result).toEqual({ updated: { count: 0 }, deleted: { count: 0 } });
    const untouched = await runAsPlatform(() => client.siteSetting.findUnique({ where: { id: settingB } }));
    expect(untouched?.value).toBe('b');
  });

  it('applies inside interactive transactions and raw SQL', async () => {
    const counts = await runWithTenantScope(communityB, () =>
      client.$transaction(async (tx) => ({
        orm: await tx.siteSetting.count({ where: { key } }),
        raw: Number(
          (
            await tx.$queryRaw<Array<{ count: bigint }>>`
              SELECT count(*) FROM site_settings WHERE key = ${key}`
          )[0].count
        ),
      }))
    );
    expect(counts).toEqual({ orm: 1, raw: 1 });

    const rawOutsideTransaction = await runWithTenantScope(communityB, () =>
      client.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) FROM site_settings WHERE key = ${key}`
    );
    expect(Number(rawOutsideTransaction[0].count)).toBe(1);
  });

  it('applies inside array-form (batch) transactions, atomically', async () => {
    const [rows, count] = await runWithTenantScope(communityA, () =>
      client.$transaction([
        client.siteSetting.findMany({ where: { key } }),
        client.siteSetting.count({ where: { key } }),
      ])
    );
    expect(rows.map((row) => row.communityId)).toEqual([communityA]);
    expect(count).toBe(1);

    const ownKey = `${key}-batch`;
    await expect(
      runWithTenantScope(communityA, () =>
        client.$transaction([
          client.siteSetting.create({ data: { communityId: communityA, key: ownKey, value: 'ok' } }),
          client.siteSetting.create({ data: { communityId: communityB, key: ownKey, value: 'forged' } }),
        ])
      )
    ).rejects.toThrow(/row-level security/i);
    // The whole batch rolled back, including the allowed first write.
    expect(await runAsPlatform(() => client.siteSetting.count({ where: { key: ownKey } }))).toBe(0);
  });

  it('does not leak the tenant setting to later queries on the same pooled connection', async () => {
    await runWithTenantScope(communityA, () => client.siteSetting.count({ where: { key } }));
    const unscoped = await client.siteSetting.count({ where: { key } });
    expect(unscoped).toBe(2);
  });

  it('shows shared rows with no community to every tenant', async () => {
    const seen = await runWithTenantScope(communityB, () =>
      client.category.findUnique({ where: { id: sharedCategory } })
    );
    expect(seen?.id).toBe(sharedCategory);
  });

  it('uses the request tenant when no explicit scope is set', async () => {
    setRequestTenantResolverForTesting(async () => communityB);
    try {
      const rows = await client.siteSetting.findMany({ where: { key } });
      expect(rows.map((row) => row.communityId)).toEqual([communityB]);
    } finally {
      setRequestTenantResolverForTesting(async () => null);
    }
  });

  it('resolves the request tenant from its domain without waiting on itself', async () => {
    const domain = `rls-${randomUUID()}.example`;
    await client.tenantDomain.create({ data: { communityId: communityA, domain, status: 'ACTIVE' } });
    // Mirrors the real request resolver: derive the tenant from the host via the cached lookup.
    setRequestTenantResolverForTesting(() => resolveCommunityIdByDomain(domain));
    try {
      const rows = await Promise.race([
        client.siteSetting.findMany({ where: { key } }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('tenant lookup hung')), 5000)),
      ]);
      expect(rows.map((row) => row.communityId)).toEqual([communityA]);
    } finally {
      setRequestTenantResolverForTesting(async () => null);
      clearTenantResolutionCache();
    }
  });

  it('lets explicitly platform-level work see every tenant', async () => {
    setRequestTenantResolverForTesting(async () => communityA);
    try {
      const count = await runAsPlatform(() => client.siteSetting.count({ where: { key } }));
      expect(count).toBe(2);
    } finally {
      setRequestTenantResolverForTesting(async () => null);
    }
  });

  it('can be switched off as an emergency fallback', async () => {
    process.env.TENANT_RLS_SCOPING = 'off';
    try {
      const count = await runWithTenantScope(communityA, () => client.siteSetting.count({ where: { key } }));
      expect(count).toBe(2);
    } finally {
      delete process.env.TENANT_RLS_SCOPING;
    }
  });
});
