import { test, expect } from 'playwright/test';
import { randomUUID } from 'node:crypto';
import { encode } from 'next-auth/jwt';
import { db } from '../../src/lib/db';

let communityId: string;
let userId: string;
test.beforeAll(async () => {
  communityId = (await db.community.create({ data: { name: 'Security checks', slug: `security-${randomUUID()}`, domain: '127.0.0.1' } })).id;
  await db.category.create({data:{communityId,name:'Own category',slug:'own-category'}});
  userId = (await db.user.create({ data: { email: `${randomUUID()}@example.test`, firstName: 'Security', lastName: 'Editor', trustLevel: 'TRUSTED', memberships: { create: { communityId, role: 'EDITOR' } } } })).id;
});
test.afterAll(async () => {
  if (communityId) await db.community.delete({ where: { id: communityId } });
  if (userId) await db.user.deleteMany({ where: { id: userId } });
  await db.$disconnect();
});
test.beforeEach(async ({ context }) => {
  await db.user.update({ where: { id:userId }, data: { trustLevel:'TRUSTED' } });
  await db.userCommunityMembership.upsert({ where:{ userId_communityId:{userId,communityId} }, update:{role:'EDITOR'}, create:{userId,communityId,role:'EDITOR'} });
  const value = await encode({ secret:'isolated-browser-test-secret', token:{ sub:userId,id:userId,role:'EDITOR',trust_level:'TRUSTED',tenantMemberships:[{communityId,role:'EDITOR',domains:['127.0.0.1']}] } });
  await context.addCookies([{name:'next-auth.session-token',value,url:'http://127.0.0.1:3105',httpOnly:true,sameSite:'Lax'}]);
});

test('revokes stale JWT privileges after role, membership, and trust changes', async ({ page }) => {
  await db.userCommunityMembership.update({ where:{userId_communityId:{userId,communityId}},data:{role:'READER'} });
  await page.goto('/admin/reporter');
  await expect(page).toHaveURL((url)=>url.pathname === '/');
  await db.userCommunityMembership.delete({ where:{userId_communityId:{userId,communityId}} });
  await page.goto('/admin/reporter');
  await expect(page).toHaveURL((url)=>url.pathname === '/');
  await db.user.update({ where:{id:userId},data:{trustLevel:'SUSPENDED'} });
  await page.goto('/admin/reporter');
  await expect(page).toHaveURL(/\/login/);
});

test('rejects foreign and opaque mutation origins with a valid session', async ({ page }) => {
  for (const origin of ['https://attacker.example','null']) {
    const response = await page.request.post('/api/reporter/runs/not-a-run/convert-to-article',{headers:{origin}});
    expect(response.status()).toBe(403);
    expect(await response.json()).toEqual({error:'Cross-origin mutation rejected'});
  }
});

test('concurrent conversions persist exactly one unpublished article', async ({ page }) => {
  const run = await db.reporterRun.create({data:{communityId,createdByUserId:userId,topic:'Concurrent conversion',status:'DRAFT_CREATED',drafts:{create:{draftType:'ARTICLE_DRAFT',headline:`Concurrent ${randomUUID()}`,body:'A deterministic test article.',modelProvider:'fixture'}}}});
  const results = await Promise.all([1,2].map(()=>page.request.post(`/api/reporter/runs/${run.id}/convert-to-article`)));
  expect(results.filter(r=>r.status()===201)).toHaveLength(1);
  expect(results.every(r=>[201,400,409].includes(r.status()))).toBe(true);
  const articles = await db.article.findMany({where:{communityId}});
  expect(articles).toHaveLength(1);
  expect(articles[0].status).toBe('DRAFT');
  expect(articles[0].publishedAt).toBeNull();
  expect((await db.reporterRun.findUniqueOrThrow({where:{id:run.id}})).linkedArticleId).toBe(articles[0].id);
});

test('categories exclude foreign tenant records and spoofed tenant headers', async ({page}) => {
  const foreign = await db.community.create({data:{name:'Foreign categories',slug:`foreign-${randomUUID()}`}});
  try {
    await db.category.create({data:{communityId:foreign.id,name:'Private foreign category',slug:'foreign-category'}});
    const response = await page.request.get('/api/categories',{headers:{'x-community-id':foreign.id,'x-community-domain':'attacker.test'}});
    expect(response.status()).toBe(200);
    const payload = await response.json();
    expect(JSON.stringify(payload)).toContain('own-category');
    expect(JSON.stringify(payload)).not.toContain('foreign-category');
  } finally { await db.community.delete({where:{id:foreign.id}}); }
});

test('deleted accounts cannot reuse their JWT', async ({ page }) => {
  await db.user.delete({where:{id:userId}});
  await page.goto('/admin/reporter');
  await expect(page).toHaveURL(/\/login/);
});
