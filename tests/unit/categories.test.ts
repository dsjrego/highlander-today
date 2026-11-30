import type { Mock } from 'jest-mock';
jest.mock('server-only',()=>({}));
jest.mock('next/cache',()=>({unstable_cache:(fn:unknown)=>fn}));
jest.mock('next/headers',()=>({headers:jest.fn(()=>new Headers({host:'tenant.test'}))}));
jest.mock('@/lib/tenant',()=>({resolveCommunityIdByDomain:jest.fn()}));
jest.mock('@/lib/db',()=>({db:{category:{findMany:jest.fn(),findFirst:jest.fn()}}}));
import { getCategories } from '@/lib/categories';
import { resolveCommunityIdByDomain } from '@/lib/tenant';
import { db } from '@/lib/db';

beforeEach(()=>{ jest.clearAllMocks(); });
it('scopes cached categories and gives tenant records precedence over shared defaults',async()=>{
  (resolveCommunityIdByDomain as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue('tenant-a');
  (db.category.findMany as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue([{id:'shared',communityId:null,slug:'news',sortOrder:0},{id:'own',communityId:'tenant-a',slug:'news',sortOrder:1}]);
  expect(await getCategories({topOnly:true})).toEqual([expect.objectContaining({id:'own'})]);
  expect(db.category.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{isArchived:false,OR:[{communityId:'tenant-a'},{communityId:null}],parentCategoryId:null}}));
});
it('does not query categories for an unresolved host',async()=>{
  (resolveCommunityIdByDomain as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue(null);
  expect(await getCategories()).toEqual([]);
  expect(db.category.findMany).not.toHaveBeenCalled();
});
it('resolves parents in the tenant before using a shared fallback',async()=>{
  (resolveCommunityIdByDomain as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue('tenant-a');
  (db.category.findFirst as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValueOnce(null).mockResolvedValueOnce({id:'shared-parent'});
  (db.category.findMany as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue([]);
  await getCategories({parentSlug:'news'});
  expect(db.category.findFirst).toHaveBeenNthCalledWith(1,expect.objectContaining({where:{slug:'news',isArchived:false,communityId:'tenant-a'}}));
  expect(db.category.findFirst).toHaveBeenNthCalledWith(2,expect.objectContaining({where:{slug:'news',isArchived:false,communityId:null}}));
});

it('preserves equal child slugs belonging to different sections',async()=>{
  (resolveCommunityIdByDomain as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue('tenant-a');
  (db.category.findMany as unknown as Mock<(...args: unknown[]) => Promise<unknown>>).mockResolvedValue([
    {id:'local',communityId:'tenant-a',slug:'news',sortOrder:0,parentCategory:{slug:'local-life'}},
    {id:'state',communityId:'tenant-a',slug:'news',sortOrder:1,parentCategory:{slug:'state'}},
  ]);
  expect(await getCategories()).toHaveLength(2);
});
