import { test, expect, type BrowserContext } from 'playwright/test';
import { randomUUID } from 'node:crypto';
import { encode } from 'next-auth/jwt';
import AxeBuilder from '@axe-core/playwright';
import { db } from '../../src/lib/db';
import { ensureDefaultSiteSettings } from '../../src/lib/community';

// Draft content is an explicit fixture: this smoke suite checks real browser,
// middleware, persistence, review, and conversion behavior, not live model quality.
test.describe('human editorial review and tenant boundaries', () => {
  const communityIds: string[] = [];
  let editorId: string;
  let runId: string;
  let foreignRunId: string;
  const title = `County service update ${randomUUID().slice(0, 8)}`;

  test.beforeAll(async () => {
    const community = await db.community.create({ data: { name: 'Browser Test Community', slug: `browser-${randomUUID()}`, domain: '127.0.0.1' } });
    communityIds.push(community.id);
    // Initialize prerequisites before layout/page tenant resolution runs concurrently.
    await ensureDefaultSiteSettings(community.id);
    const foreign = await db.community.create({ data: { name: 'Foreign Browser Community', slug: `foreign-${randomUUID()}` } });
    communityIds.push(foreign.id);
    const editor = await db.user.create({ data: {
      email: `${randomUUID()}@example.test`, firstName: 'Test', lastName: 'Editor', trustLevel: 'TRUSTED',
      dateOfBirth: new Date('1980-01-01T00:00:00Z'),
      placeRelationships: { create: { relationshipType: 'CURRENT_RESIDENT', isPrimary: true, isCurrent: true, fallbackLocationText: 'Browser Test County' } },
      memberships: { create: { communityId: community.id, role: 'EDITOR' } },
    } });
    editorId = editor.id;
    const run = await db.reporterRun.create({ data: {
      communityId: community.id, createdByUserId: editor.id, topic: title, title, status: 'DRAFT_CREATED', mode: 'RESEARCH',
      sources: { create: { sourceType: 'OFFICIAL_URL', title: 'Official notice', url: 'https://county.example/notice', reliabilityTier: 'PRIMARY', contentText: 'The county announced a service update.' } },
      drafts: { create: { headline: title, body: 'The county announced a service update.\n\nThe official notice describes the updated service.', draftType: 'ARTICLE_DRAFT', modelProvider: 'test-fixture', generationNotes: 'Deterministic fixture; no external model call.' } },
    } });
    runId = run.id;
    foreignRunId = (await db.reporterRun.create({ data: { communityId: foreign.id, topic: 'Foreign tenant story' } })).id;
  });

  test.afterAll(async () => {
    if (communityIds.length) await db.community.deleteMany({ where: { id: { in: communityIds } } });
    if (editorId) await db.user.delete({ where: { id: editorId } });
    await db.$disconnect();
  });

  async function editorSession(context: BrowserContext) {
    const value = await encode({ secret: 'isolated-browser-test-secret', token: {
      sub: editorId, id: editorId, role: 'EDITOR', trust_level: 'TRUSTED',
      tenantMemberships: [{ communityId: communityIds[0], role: 'EDITOR', domains: ['127.0.0.1'] }],
    } });
    await context.addCookies([{ name: 'next-auth.session-token', value, url: 'http://127.0.0.1:3105', httpOnly: true, sameSite: 'Lax' }]);
  }

  test('navigates Reporter submenu links without header buttons', async ({ page, context }) => {
    await editorSession(context);
    await page.goto('/admin/reporter');
    const header = page.locator('.admin-page-header');
    await expect(header.getByRole('link', { name: 'Source Monitor' })).toHaveCount(0);
    await expect(header.getByRole('link', { name: 'Public Intake' })).toHaveCount(0);
    const submenu = page.getByRole('list', { name: 'Reporter submenu' });
    await expect(submenu.getByRole('link')).toHaveCount(2);
    await submenu.getByRole('link', { name: 'Source Monitor' }).click();
    await expect(page).toHaveURL(/\/admin\/reporter\/sources$/);
    await expect(submenu.getByRole('link', { name: 'Source Monitor' })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'Reporter', exact: true })).not.toHaveAttribute('aria-current');
    await page.getByRole('button', { name: 'Collapse admin sidebar' }).click();
    await expect(submenu.getByRole('link', { name: 'Public Intake' })).toBeVisible();
    await submenu.getByRole('link', { name: 'Public Intake' }).click();
    await expect(page).toHaveURL(/\/report-a-story$/);
  });

  test('Reporter tabs default to Editor Ready and preserve queue links', async ({ page, context }, testInfo) => {
    await editorSession(context);
    await page.goto('/admin/reporter');
    const tabs = page.getByRole('tablist', { name: 'Reporter queues' });
    await expect(tabs.getByRole('tab')).toHaveText(['Editor Ready', 'Assigned Stories', 'Candidates', 'Interviews']);
    await expect(tabs.getByRole('tab', { name: 'Editor Ready', exact: true })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel', { name: 'Editor Ready', exact: true })).toBeVisible();
    await expect(page.getByRole('tabpanel', { name: 'Assigned Stories', exact: true })).toBeHidden();
    const desk = page.locator('.admin-card').filter({ has: page.getByText('Morning Reporter Desk', { exact: true }) });
    await expect(desk).toBeVisible();
    await expect(desk.getByText('Candidate queue', { exact: true })).toHaveCount(0);
    await tabs.getByRole('tab', { name: 'Editor Ready', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tabpanel', { name: 'Assigned Stories', exact: true })).toBeVisible();
    await page.getByRole('tabpanel', { name: 'Assigned Stories', exact: true }).getByLabel('Status', { exact: true }).selectOption('NEW');
    await tabs.getByRole('tab', { name: 'Candidates', exact: true }).click();
    await expect(page.getByRole('tabpanel', { name: 'Candidates', exact: true })).toBeVisible();
    await page.reload();
    await expect(tabs.getByRole('tab', { name: 'Candidates', exact: true })).toHaveAttribute('aria-selected', 'true');
    await tabs.getByRole('tab', { name: 'Interviews', exact: true }).click();
    await expect(page.getByRole('tabpanel', { name: 'Interviews', exact: true })).toBeVisible();
    await expect(desk).toBeVisible();
    await page.goto('/admin/reporter?view=NEW');
    await expect(page.getByRole('tabpanel', { name: 'Assigned Stories', exact: true })).toBeVisible();
    await page.goto('/admin/reporter');
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(tabs).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`reporter-tabs-${width}.png`), fullPage: true });
    }
    const scan = await new AxeBuilder({ page }).include('[aria-label="Reporter queues"]').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(scan.violations).toEqual([]);
  });

  test('requires authentication and rejects spoofed editorial headers', async ({ page, request }) => {
    await page.goto('/admin/reporter');
    await expect(page).toHaveURL(/\/login/);
    const response = await request.post(`/api/reporter/runs/${runId}/convert-to-article`, {
      headers: { 'x-user-id': editorId, 'x-user-role': 'EDITOR', 'x-community-id': communityIds[0] },
    });
    expect(response.status()).toBe(401);
    expect(await db.article.count({ where: { communityId: communityIds[0] } })).toBe(0);
  });

  test('lets a trusted editor preview and convert a draft without publishing it', async ({ page, context }) => {
    await editorSession(context);
    await page.goto(`/admin/reporter/${runId}?view=drafts`);
    const preview = page.getByRole('button', { name: 'View reporter draft', exact: true });
    await expect(preview).toBeVisible();
    await preview.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog')).toContainText('The county announced a service update.');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).not.toBeVisible();
    const converted = page.waitForResponse((response) => response.url().endsWith(`/api/reporter/runs/${runId}/convert-to-article`) && response.request().method() === 'POST');
    await page.getByRole('button', { name: 'Convert draft to article', exact: true }).click();
    expect((await converted).status()).toBe(201);
    const run = await db.reporterRun.findUniqueOrThrow({ where: { id: runId }, include: { linkedArticle: true } });
    expect(run.linkedArticle?.status).toBe('DRAFT');
    expect(run.linkedArticle?.publishedAt).toBeNull();
    expect(run.linkedArticle?.communityId).toBe(communityIds[0]);
    expect(await db.article.count({ where: { communityId: communityIds[0], status: 'PUBLISHED' } })).toBe(0);
    // Retrying conversion cannot create a second article.
    const repeated = await page.request.post(`/api/reporter/runs/${runId}/convert-to-article`);
    expect(repeated.status()).toBe(400);
    expect(await db.article.count({ where: { communityId: communityIds[0] } })).toBe(1);
  });

  test('rejects a valid editor session attempting conversion in another tenant', async ({ context, page }) => {
    await editorSession(context);
    const response = await page.request.post(`/api/reporter/runs/${foreignRunId}/convert-to-article`);
    expect(response.status()).toBe(404);
    expect(await db.article.count({ where: { communityId: communityIds[1] } })).toBe(0);
  });

  test('shared admin headers align titles with search and preserve keyboard navigation', async ({ page, context }, testInfo) => {
    await editorSession(context);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/admin/reporter', '/admin/articles', '/admin/events']) {
        await page.goto(route);
        const header = page.locator('.admin-page-header');
        const title = header.locator('h1');
        const search = header.getByRole('button', { name: 'Jump to an administrator route' });
        await expect(search).toBeVisible();
        await expect(page.locator('.admin-topbar')).toBeHidden();
        await expect(title).toHaveCSS('font-weight', '500');
        await expect(title).toHaveCSS('color', 'rgb(82, 98, 119)');
        const titleBox = (await title.boundingBox())!;
        const searchBox = (await search.boundingBox())!;
        expect(searchBox.x).toBeGreaterThan(titleBox.x + titleBox.width);
        expect(Math.abs(titleBox.y + titleBox.height / 2 - searchBox.y - searchBox.height / 2)).toBeLessThan(2);
        expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)).toBe(false);
        if (route === '/admin/reporter') {
          const screenshotPath = testInfo.outputPath(`reporter-header-${width}.png`);
          await header.screenshot({ path: screenshotPath });
          await testInfo.attach(`reporter-header-${width}.png`, { path: screenshotPath, contentType: 'image/png' });
        }
        await search.click();
        await expect(page.getByRole('dialog', { name: 'Administrator route search' })).toBeVisible();
        const input = page.getByLabel('Search administrator routes');
        await expect(input).toBeFocused();
        if (route === '/admin/reporter') {
          const scan = await new AxeBuilder({ page }).include('.admin-palette').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
          expect(scan.violations).toEqual([]);
        }
        await input.fill('Publishing: Reporter');
        await page.keyboard.press('Tab');
        await expect(page.getByRole('button', { name: 'Publishing: Reporter', exact: true })).toBeFocused();
        await page.keyboard.press('Tab');
        await expect(input).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog')).toBeHidden();
        await expect(search).toBeFocused();
        await page.keyboard.press('Control+k');
        await expect(input).toBeFocused();
        await input.fill('Publishing: Articles');
        await page.keyboard.press('Tab');
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/\/admin\/articles$/);
        await expect(page.getByRole('dialog')).toBeHidden();
      }
    }
    await page.goto('/admin/content');
    await expect(page.locator('.admin-topbar')).toBeVisible();
    await page.locator('.admin-topbar').getByRole('button', { name: 'Jump to an administrator route' }).click();
    await expect(page.getByLabel('Search administrator routes')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('.admin-topbar').getByRole('button', { name: 'Jump to an administrator route' })).toBeFocused();
  });
  test('editorial pages and draft dialog pass automated accessibility checks', async ({page,context},testInfo) => {
    test.setTimeout(120000);
    await editorSession(context);
    const findings = [];
    for (const width of [1280,390]) {
      await page.setViewportSize({width,height:900});
      for (const route of ['/admin/reporter', `/admin/reporter/${runId}?view=drafts`, `/profile/${editorId}/workspace`]) {
        await page.goto(route);
        await page.locator('#main-content').waitFor();
        const scan = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
        findings.push({route,resolvedUrl:new URL(page.url()).pathname,width,violations:scan.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
        if (route.includes('?view=drafts')) {
          await page.getByRole('button',{name:'View reporter draft',exact:true}).click();
          const dialog = page.getByRole('dialog');
          await expect(dialog).toBeVisible();
          const dialogScan = await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
          findings.push({route:route+'#dialog',width,violations:dialogScan.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))});
          await page.keyboard.press('Escape');
          await expect(dialog).not.toBeVisible();
          await expect(page.getByRole('button',{name:'View reporter draft',exact:true})).toBeFocused();
        }
      }
    }
    await testInfo.attach('editorial-accessibility.json',{body:JSON.stringify(findings,null,2),contentType:'application/json'});
    expect(findings.filter(r=>r.violations.length),JSON.stringify(findings.filter(r=>r.violations.length),null,2)).toEqual([]);
  });

});
