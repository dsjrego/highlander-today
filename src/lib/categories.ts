import 'server-only';

import { headers } from 'next/headers';
import { resolveCommunityIdByDomain } from './tenant';
import { unstable_cache } from 'next/cache';
import { db } from '@/lib/db';

type CategoryQueryArgs = {
  parentSlug?: string | null;
  topOnly?: boolean;
};

const getCachedCategories = unstable_cache(
  async (communityId: string, { parentSlug, topOnly = false }: CategoryQueryArgs) => {
    const scope = { OR: [{ communityId }, { communityId: null }] };
    const where: Record<string, unknown> = { isArchived: false, ...scope };

    if (parentSlug) {
      const parent = await db.category.findFirst({
        where: { slug: parentSlug, isArchived: false, communityId },
        select: { id: true },
      });

      const resolvedParent = parent || await db.category.findFirst({
        where: { slug: parentSlug, isArchived: false, communityId: null }, select: { id: true },
      });
      if (!resolvedParent) {
        return [];
      }

      where.parentCategoryId = resolvedParent.id;
    } else if (topOnly) {
      where.parentCategoryId = null;
    }

    const categories = await db.category.findMany({
      where,
      orderBy: { sortOrder: 'asc' },
      select: {
        communityId: true,
        id: true,
        name: true,
        slug: true,
        contentModel: true,
        minTrustLevel: true,
        parentCategoryId: true,
        sortOrder: true,
        parentCategory: {
          select: { id: true, name: true, slug: true },
        },
      },
    });
    // Tenant overrides replace shared defaults with the same slug.
    const bySlug = new Map<string, typeof categories[number]>();
    for (const category of categories) {
      const key = JSON.stringify([category.parentCategory?.slug ?? null, category.slug]);
      if (!bySlug.has(key) || category.communityId === communityId) bySlug.set(key, category);
    }
    return [...bySlug.values()].sort((a,b)=>a.sortOrder-b.sortOrder);
  },
  ['categories'],
  { revalidate: 3600, tags: ['categories'] }
);

export async function getCategories(args: CategoryQueryArgs = {}) {
  const requestHeaders = await headers();
  const communityId = await resolveCommunityIdByDomain(requestHeaders.get('host') || '');
  if (!communityId) return [];
  return getCachedCategories(communityId, args);
}
