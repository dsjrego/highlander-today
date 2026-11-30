import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const tenantDomainFindFirst = jest.fn<(...args: unknown[]) => Promise<unknown>>();
const communityFindFirst = jest.fn<(...args: unknown[]) => Promise<unknown>>();

jest.mock('@/lib/db', () => ({
  db: {
    tenantDomain: { findFirst: (...args: unknown[]) => tenantDomainFindFirst(...args) },
    community: { findFirst: (...args: unknown[]) => communityFindFirst(...args) },
  },
}));

const tenant = require('@/lib/tenant') as typeof import('@/lib/tenant');

describe('tenant resolution cache', () => {
  beforeEach(() => {
    tenant.clearTenantResolutionCache();
    tenantDomainFindFirst.mockReset();
    communityFindFirst.mockReset();
  });

  it('looks a domain up once and serves repeats from the cache', async () => {
    tenantDomainFindFirst.mockResolvedValue({ communityId: 'community-1' });

    await expect(tenant.resolveCommunityIdByDomain('HighlanderToday.com')).resolves.toBe('community-1');
    await expect(tenant.resolveCommunityIdByDomain('https://highlandertoday.com:443')).resolves.toBe(
      'community-1'
    );

    expect(tenantDomainFindFirst).toHaveBeenCalledTimes(1);
  });

  it('shares one database lookup between concurrent requests', async () => {
    tenantDomainFindFirst.mockResolvedValue({ communityId: 'community-1' });

    const results = await Promise.all(
      Array.from({ length: 5 }, () => tenant.resolveCommunityIdByDomain('highlandertoday.com'))
    );

    expect(results).toEqual(Array(5).fill('community-1'));
    expect(tenantDomainFindFirst).toHaveBeenCalledTimes(1);
  });

  it('keeps different domains apart', async () => {
    tenantDomainFindFirst.mockImplementation(async (args: any) => ({
      communityId: args.where.domain.equals === 'a.example' ? 'community-a' : 'community-b',
    }));

    await expect(tenant.resolveCommunityIdByDomain('a.example')).resolves.toBe('community-a');
    await expect(tenant.resolveCommunityIdByDomain('b.example')).resolves.toBe('community-b');
  });

  it('looks the domain up again after the cache is cleared', async () => {
    tenantDomainFindFirst.mockResolvedValueOnce({ communityId: 'community-1' });
    tenantDomainFindFirst.mockResolvedValueOnce({ communityId: 'community-2' });

    await expect(tenant.resolveCommunityIdByDomain('moved.example')).resolves.toBe('community-1');
    tenant.clearTenantResolutionCache();
    await expect(tenant.resolveCommunityIdByDomain('moved.example')).resolves.toBe('community-2');
  });

  it('does not cache a failed lookup', async () => {
    tenantDomainFindFirst.mockRejectedValueOnce(new Error('database unavailable'));
    tenantDomainFindFirst.mockResolvedValueOnce({ communityId: 'community-1' });

    await expect(tenant.resolveCommunityIdByDomain('flaky.example')).rejects.toThrow(
      'database unavailable'
    );
    await expect(tenant.resolveCommunityIdByDomain('flaky.example')).resolves.toBe('community-1');
  });
});
