import { test, expect } from 'playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { db } from '../../src/lib/db';

const routes = ['/', '/login', '/login?mode=sign-up', '/local-life', '/events', '/directory', '/recipes', '/marketplace', '/help-wanted', '/memoriam', '/search', '/about', '/about/mission', '/report-a-story'];
let communityId: string;
let authorId: string;
let articleId: string;
const articleTitle = "Accessible published story";
test.beforeAll(async () => {
  communityId = (await db.community.create({ data: { name: 'Accessibility Test Community', slug: `accessibility-${randomUUID()}`, domain: '127.0.0.1' } })).id;
  const category = await db.category.create({data:{communityId,name:'Local Life',slug:'local-life',contentModel:'ARTICLE'}});
  const childCategory = await db.category.create({data:{communityId,name:'Community News',slug:'community-news',contentModel:'ARTICLE',parentCategoryId:category.id}});
  authorId = (await db.user.create({data:{email:`${randomUUID()}@example.test`,firstName:'Story',lastName:'Author'}})).id;
  articleId = (await db.article.create({data:{communityId,authorUserId:authorId,categoryId:childCategory.id,title:articleTitle,slug:`accessible-${randomUUID()}`,body:'<p onclick="window.__unsafeStory = true">Accessible historical story body.</p><script>window.__unsafeStory = true</script>',status:'PUBLISHED',publishedAt:new Date()}})).id;
  routes.push(`/local-life/${articleId}`);
});
test.afterAll(async () => {
  if (communityId) await db.community.delete({ where: { id: communityId } });
  if (authorId) await db.user.delete({where:{id:authorId}});
  await db.$disconnect();
});
for (const viewport of [{ width: 1280, height: 900 }, { width: 390, height: 844 }]) {
  test(`public surfaces meet automated WCAG A/AA checks at ${viewport.width}px`, async ({ page }, testInfo) => {
    test.setTimeout(180000);
    await page.setViewportSize(viewport);
    const results = [];
    for (const route of routes) {
      const response = await page.goto(route);
      expect(response?.status(), route).toBeLessThan(400);
      await page.locator('#main-content').waitFor();
      if (route === '/local-life') await expect(page.getByText(articleTitle,{exact:true}).first()).toBeVisible();
      if (route === `/local-life/${articleId}`) {
        await expect(page.getByRole('heading',{name:articleTitle,exact:true})).toBeVisible();
        expect(await page.evaluate(()=>Boolean((window as Window & {__unsafeStory?:boolean}).__unsafeStory))).toBe(false);
      }
      const scan = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      results.push({ route, resolvedUrl: new URL(page.url()).pathname + new URL(page.url()).search, viewport, overflow, violations: scan.violations.map((v) => ({ id:v.id, impact:v.impact, help:v.help, nodes:v.nodes.map((n)=>({ target:n.target, summary:n.failureSummary })) })) });
    }
    await testInfo.attach(`accessibility-${viewport.width}.json`, { body: JSON.stringify(results,null,2), contentType:'application/json' });
    expect(results.filter((r)=>r.overflow || r.violations.length), JSON.stringify(results.filter((r)=>r.overflow || r.violations.length),null,2)).toEqual([]);
  });
}

test('supports keyboard skip navigation and accessible sign-in fields', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link',{name:'Skip to main content'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
  await expect(page.getByLabel('Email', { exact:true })).toBeVisible();
  await expect(page.getByLabel('Password', { exact:true })).toBeVisible();
});
