import { randomUUID } from 'node:crypto';
import { db } from '@/lib/db';
import {
  runAsPlatform,
  runWithTenantScope,
  setRequestTenantResolverForTesting,
} from '@/lib/tenant-scope';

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

  beforeAll(async () => {
    setRequestTenantResolverForTesting(async () => null);
    const [rolsuper] = await db.$queryRaw<Array<{ rolsuper: boolean }>>`
      SELECT rolsuper FROM pg_roles WHERE rolname = current_user`;
    if (rolsuper?.rolsuper) {
      throw new Error('Run this suite as a non-superuser role; superusers bypass row-level security.');
    }

    communityA = (await db.community.create({ data: { name: 'RLS A', slug: `rls-a-${randomUUID()}` } })).id;
    communityB = (await db.community.create({ data: { name: 'RLS B', slug: `rls-b-${randomUUID()}` } })).id;
    await db.siteSetting.create({ data: { communityId: communityA, key, value: 'a' } });
    settingB = (await db.siteSetting.create({ data: { communityId: communityB, key, value: 'b' } })).id;
    sharedCategory = (await db.category.create({ data: { name: 'Shared', slug: `shared-${randomUUID()}` } })).id;
  });

  afterAll(async () => {
    setRequestTenantResolverForTesting(null);
    await runAsPlatform(async () => {
      await db.category.deleteMany({ where: { id: sharedCategory } });
      await db.community.deleteMany({ where: { id: { in: [communityA, communityB] } } });
    });
    await db.$disconnect();
  });

  it('returns only the current tenant rows, even when a query forgets the tenant filter', async () => {
    const rows = await runWithTenantScope(communityA, () =>
      db.siteSetting.findMany({ where: { key } })
    );
    expect(rows.map((row) => row.communityId)).toEqual([communityA]);
  });

  it('hides another tenant row looked up directly by id', async () => {
    const row = await runWithTenantScope(communityA, () =>
      db.siteSetting.findUnique({ where: { id: settingB } })
    );
    expect(row).toBeNull();
  });

  it('refuses to write a row for another tenant', async () => {
    await expect(
      runWithTenantScope(communityA, () =>
        db.siteSetting.create({ data: { communityId: communityB, key: `${key}-forged`, value: 'x' } })
      )
    ).rejects.toThrow(/row-level security/i);
  });

  it('cannot update or delete another tenant rows', async () => {
    const result = await runWithTenantScope(communityA, async () => ({
      updated: await db.siteSetting.updateMany({ where: { id: settingB }, data: { value: 'hijacked' } }),
      deleted: await db.siteSetting.deleteMany({ where: { id: settingB } }),
    }));
    expect(result).toEqual({ updated: { count: 0 }, deleted: { count: 0 } });
    const untouched = await runAsPlatform(() => db.siteSetting.findUnique({ where: { id: settingB } }));
    expect(untouched?.value).toBe('b');
  });

  it('applies inside interactive transactions and raw SQL', async () => {
    const counts = await runWithTenantScope(communityB, () =>
      db.$transaction(async (tx) => ({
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
      db.$queryRaw<Array<{ count: bigint }>>`SELECT count(*) FROM site_settings WHERE key = ${key}`
    );
    expect(Number(rawOutsideTransaction[0].count)).toBe(1);
  });

  it('does not leak the tenant setting to later queries on the same pooled connection', async () => {
    await runWithTenantScope(communityA, () => db.siteSetting.count({ where: { key } }));
    const unscoped = await db.siteSetting.count({ where: { key } });
    expect(unscoped).toBe(2);
  });

  it('shows shared rows with no community to every tenant', async () => {
    const seen = await runWithTenantScope(communityB, () =>
      db.category.findUnique({ where: { id: sharedCategory } })
    );
    expect(seen?.id).toBe(sharedCategory);
  });

  it('uses the request tenant when no explicit scope is set', async () => {
    setRequestTenantResolverForTesting(async () => communityB);
    try {
      const rows = await db.siteSetting.findMany({ where: { key } });
      expect(rows.map((row) => row.communityId)).toEqual([communityB]);
    } finally {
      setRequestTenantResolverForTesting(async () => null);
    }
  });

  it('lets explicitly platform-level work see every tenant', async () => {
    setRequestTenantResolverForTesting(async () => communityA);
    try {
      const count = await runAsPlatform(() => db.siteSetting.count({ where: { key } }));
      expect(count).toBe(2);
    } finally {
      setRequestTenantResolverForTesting(async () => null);
    }
  });

  it('can be switched off as an emergency fallback', async () => {
    process.env.TENANT_RLS_SCOPING = 'off';
    try {
      const count = await runWithTenantScope(communityA, () => db.siteSetting.count({ where: { key } }));
      expect(count).toBe(2);
    } finally {
      delete process.env.TENANT_RLS_SCOPING;
    }
  });
});
