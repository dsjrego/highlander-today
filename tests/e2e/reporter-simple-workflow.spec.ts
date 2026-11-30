import { test, expect, type BrowserContext } from 'playwright/test';
import { randomUUID } from 'node:crypto';
import { encode } from 'next-auth/jwt';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';
import { db } from '../../src/lib/db';
import { ensureDefaultSiteSettings } from '../../src/lib/community';

test.describe('simple reporter workflow', () => {
  let communityId: string;
  let otherCommunityId: string;
  let editorId: string;
  let staffId: string;
  let categoryId: string;
  test.beforeAll(async () => {
    communityId = (await db.community.create({ data: { name: 'Simple Newsroom', slug: `simple-${randomUUID()}`, domain: '127.0.0.1' } })).id;
    otherCommunityId = (await db.community.create({ data: { name: 'Other newsroom', slug: `other-${randomUUID()}` } })).id;
    await ensureDefaultSiteSettings(communityId);
    for (const role of ['EDITOR', 'STAFF_WRITER'] as const) {
      const user = await db.user.create({ data: {
        email: `${randomUUID()}@example.test`, firstName: role === 'EDITOR' ? 'Test' : 'Staff', lastName: 'Reporter', trustLevel: 'TRUSTED', dateOfBirth: new Date('1980-01-01'),
        placeRelationships: { create: { relationshipType: 'CURRENT_RESIDENT', isPrimary: true, isCurrent: true, fallbackLocationText: 'County' } },
        memberships: { create: { communityId, role } },
      } });
      if (role === 'EDITOR') editorId = user.id; else staffId = user.id;
    }
    categoryId = (await db.category.create({ data: { communityId, name: 'Local News', slug: 'local-news', contentModel: 'ARTICLE' } })).id;
  });
  test.afterAll(async () => {
    await db.community.deleteMany({ where: { id: { in: [communityId, otherCommunityId].filter(Boolean) } } });
    await db.user.deleteMany({ where: { id: { in: [editorId, staffId].filter(Boolean) } } });
    await db.$disconnect();
  });
  async function session(context: BrowserContext, role: 'EDITOR' | 'STAFF_WRITER' = 'EDITOR') {
    const id = role === 'EDITOR' ? editorId : staffId;
    const value = await encode({ secret: 'isolated-browser-test-secret', token: { sub: id, id, role, trust_level: 'TRUSTED', tenantMemberships: [{ communityId, role, domains: ['127.0.0.1'] }] } });
    await context.addCookies([{ name: 'next-auth.session-token', value, url: 'http://127.0.0.1:3105', httpOnly: true, sameSite: 'Lax' }]);
  }
  async function drafted(tenantId = communityId) {
    return db.reporterRun.create({ data: {
      communityId: tenantId, topic: `Bridge repair ${randomUUID()}`, status: 'DRAFT_CREATED', assignedToUserId: staffId,
      sources: { create: { sourceType: 'OFFICIAL_URL', title: 'County notice', url: 'https://county.example/notice', contentText: 'The bridge closes Monday for repairs.', reliabilityTier: 'PRIMARY' } },
      drafts: { create: { headline: 'Bridge closes Monday', body: 'The bridge closes Monday for repairs, according to the county notice.', draftType: 'ARTICLE_DRAFT', modelProvider: 'fixture' } },
    }, include: { drafts: true } });
  }
  const input = (run: Awaited<ReturnType<typeof drafted>>) => ({ intent: 'publish', title: 'Bridge closes Monday', body: '<p>The bridge closes Monday for repairs.</p>', categoryId, draftId: run.drafts[0].id, runVersion: run.updatedAt.toISOString(), articleVersion: null });

  test('assigns a lead, prepares its draft and publishes from one review page', async ({ page, context }, testInfo) => {
    await session(context);
    const source = await db.reporterMonitoredSource.create({ data: { communityId, label: 'County notices', sourceType: 'MUNICIPAL_AGENDA', sourceFormat: 'HTML', url: 'https://county.example/notices' } });
    const item = await db.reporterSourceIngestionItem.create({ data: { monitoredSourceId: source.id, dedupeKey: randomUUID(), title: 'Bridge closes Monday', canonicalUrl: 'https://county.example/bridge', contentText: 'The bridge closes Monday for repairs.', excerpt: 'The bridge closes Monday.' } });
    const candidate = await db.reporterStoryCandidate.create({ data: { communityId, title: 'Bridge closes Monday', signalLevel: 'LIKELY', score: 10, latestSourceAt: new Date(), sourceCount: 1, itemCount: 1, candidateItems: { create: { ingestionItemId: item.id } } } });
    await page.goto('/admin/reporter?section=candidates');
    const row = page.getByRole('row').filter({ hasText: 'Bridge closes Monday' });
    await row.getByLabel('Reporter', { exact: true }).selectOption(staffId);
    await expect(row.getByRole('link', { name: 'View assigned story' })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/reporter\?section=candidates$/);
    await expect(page.getByRole('tabpanel', { name: 'Candidates', exact: true })).toBeVisible();
    const run = await db.reporterRun.findFirstOrThrow({ where: { storyCandidates: { some: { id: candidate.id } } }, include: { sources: true } });
    expect(run.assignedToUserId).toBe(staffId);
    expect(run.sources[0].contentText).toBe(item.contentText);
    await page.reload();
    await expect(row.getByRole('link', { name: 'View assigned story' })).toHaveAttribute('href', `/admin/reporter/${run.id}`);
    await page.getByRole('tab', { name: 'Assigned Stories', exact: true }).click();
    await expect(page.getByRole('tabpanel', { name: 'Assigned Stories', exact: true }).getByRole('tablist')).toHaveCount(0);
    await expect(page.getByText('1 source', { exact: true })).toBeVisible();
    // Only model inference is stubbed; persistence, navigation and publication are real.
    await page.route(`**/api/reporter/runs/${run.id}/draft`, async (route) => {
      expect(route.request().postDataJSON()).toEqual({ draftType: 'ARTICLE_DRAFT' });
      const draft = await db.reporterDraft.create({ data: { reporterRunId: run.id, headline: 'Bridge closes Monday', body: 'The bridge closes Monday for repairs, according to the county notice.', draftType: 'ARTICLE_DRAFT', modelProvider: 'fixture' } });
      await db.reporterRun.update({ where: { id: run.id }, data: { status: 'DRAFT_CREATED' } });
      await route.fulfill({ json: { draft, validation: { hasCriticalIssues: false, issues: [] } } });
    });
    await page.getByRole('row').filter({ hasText: 'Bridge closes Monday' }).getByRole('button', { name: 'Prepare Draft' }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/reporter/${run.id}/review$`));
    await page.getByLabel('Headline (required)').fill('Bridge repair starts Monday');
    await page.getByLabel('Category (required to publish)').selectOption(categoryId);
    await page.getByRole('textbox', { name: 'Story', exact: true }).fill('The county says bridge repairs begin Monday. Drivers should use the signed detour.');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const saved = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { linkedArticle: true } });
    expect(saved.linkedArticle?.status).toBe('DRAFT');
    expect(saved.linkedArticle?.body).toContain('signed detour');
    const scan = await new AxeBuilder({ page }).include('.admin-main').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(scan.violations).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('review-publish-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('review-publish-mobile.png'), fullPage: true });
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Story published.');
    expect(await db.article.count({ where: { id: saved.linkedArticleId!, communityId, status: 'PUBLISHED' } })).toBe(1);
    await expect(page.getByRole('link', { name: 'View published story' })).toHaveAttribute('href', `/local-life/${saved.linkedArticleId}`);
    await page.goto('/admin/reporter');
    await expect(page.getByRole('tabpanel', { name: 'Editor Ready', exact: true }).getByText('Bridge repair starts Monday')).toHaveCount(0);
  });

  test('candidate assignment autosaves, disables pending controls and retries a failed save in place', async ({ page, context }) => {
    await session(context);
    const candidate = await db.reporterStoryCandidate.create({ data: {
      communityId, title: `Autosave candidate ${randomUUID()}`, signalLevel: 'POSSIBLE',
      score: 5, latestSourceAt: new Date(),
    } });
    const endpoint = `**/api/admin/reporter/story-candidates/${candidate.id}/assign`;
    let finishFailure!: () => void;
    const pendingFailure = new Promise<void>((resolve) => { finishFailure = resolve; });
    let requests = 0;
    await page.route(endpoint, async (route) => {
      requests += 1;
      expect(route.request().postDataJSON()).toEqual({ assignedToUserId: staffId });
      await pendingFailure;
      await route.fulfill({ status: 500, json: { error: 'Assignment unavailable. Please try again.' } });
    });
    await page.goto('/admin/reporter?section=candidates');
    const panel = page.getByRole('tabpanel', { name: 'Candidates', exact: true });
    const row = panel.getByRole('row').filter({ hasText: candidate.title });
    const reporter = row.getByLabel('Reporter', { exact: true });
    expect(requests).toBe(0);
    await reporter.selectOption(staffId);
    await expect(reporter).toBeDisabled();
    await expect(row.getByRole('button', { name: 'Dismiss candidate' })).toBeDisabled();
    await expect(row.getByRole('status')).toHaveText('Saving…');
    await expect.poll(() => requests).toBe(1);
    finishFailure();
    await expect(row.getByRole('alert')).toHaveText('Assignment unavailable. Please try again.');
    await expect(reporter).toBeEnabled();
    await expect(reporter).toHaveValue('');
    expect((await db.reporterStoryCandidate.findUniqueOrThrow({ where: { id: candidate.id } })).linkedReporterRunId).toBeNull();
    await expect(page).toHaveURL(/\/admin\/reporter\?section=candidates$/);
    await page.unroute(endpoint);
    await reporter.selectOption(staffId);
    await expect(row.getByRole('link', { name: 'View assigned story' })).toBeVisible();
    await expect(row.getByRole('status')).toHaveText('Story assigned.');
    await expect(row.getByRole('alert')).toHaveCount(0);
    await expect(panel).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/reporter\?section=candidates$/);
    const run = await db.reporterRun.findFirstOrThrow({ where: { storyCandidates: { some: { id: candidate.id } } } });
    expect(run.assignedToUserId).toBe(staffId);
    expect(await db.reporterRun.count({ where: { communityId, topic: candidate.title } })).toBe(1);
    await page.reload();
    await expect(row.getByRole('link', { name: 'View assigned story' })).toHaveAttribute('href', `/admin/reporter/${run.id}`);
    await expect(panel).toBeVisible();
  });

  test('creates a story with a reporter using the short form', async ({ page, context }) => {
    await session(context);
    const topic = `Road notice ${randomUUID()}`;
    await page.goto('/admin/reporter?section=assigned');
    await page.getByRole('button', { name: 'New Story', exact: true }).click();
    const form = page.getByRole('dialog', { name: 'New Story' });
    await form.getByLabel('Reporter (required)', { exact: true }).selectOption(staffId);
    await form.getByLabel('Story topic (required)', { exact: true }).fill(topic);
    await form.getByLabel('Source notes (optional)', { exact: true }).fill('County notice says the road closes Monday for repairs.');
    await form.getByRole('button', { name: 'Create Story', exact: true }).click();
    await expect(form).toBeHidden();
    const row = page.getByRole('row').filter({ hasText: topic });
    await expect(row.getByRole('button', { name: 'Prepare Draft' })).toBeVisible();
    const run = await db.reporterRun.findFirstOrThrow({ where: { communityId, topic } });
    expect(run.assignedToUserId).toBe(staffId);
    await row.getByRole('combobox').selectOption(editorId);
    await expect.poll(async () => (await db.reporterRun.findUniqueOrThrow({ where: { id: run.id } })).assignedToUserId).toBe(editorId);
  });

  test('orders review actions and Cancel returns to Reporter without saving', async ({ page, context }, testInfo) => {
    await session(context);
    const run = await drafted();
    await page.goto(`/admin/reporter/${run.id}/review`);
    const actions = page.getByRole('group', { name: 'Story actions' });
    await expect(actions.locator('a, button')).toHaveText(['Cancel', 'Re-Run', 'Save', 'Publish']);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`review-actions-${width}.png`), fullPage: true });
    }
    await page.getByLabel('Headline (required)').fill('Unsaved headline');
    await actions.getByRole('link', { name: 'Cancel', exact: true }).click();
    await expect(page).toHaveURL(/\/admin\/reporter$/);
    expect((await db.reporterRun.findUniqueOrThrow({ where: { id: run.id } })).linkedArticleId).toBeNull();
    expect((await db.reporterDraft.findUniqueOrThrow({ where: { id: run.drafts[0].id } })).headline).toBe('Bridge closes Monday');
  });

  test('Re-Run shows the new draft over saved copy and waits for Save before replacing the article', async ({ page, context }) => {
    await session(context);
    const run = await drafted();
    await page.goto(`/admin/reporter/${run.id}/review`);
    await page.getByLabel('Category (required to publish)').selectOption(categoryId);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const savedRun = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { linkedArticle: true } });
    const savedBody = savedRun.linkedArticle!.body;
    await db.article.update({ where: { id: savedRun.linkedArticleId! }, data: { featuredImageUrl: '/uploads/article/retained.webp', featuredImageCaption: 'Retain this credit' } });
    await page.reload();
    await page.getByLabel('Headline (required)').fill('Unsaved old headline');
    let releaseResponse!: () => void;
    const responseGate = new Promise<void>((resolve) => { releaseResponse = resolve; });
    await page.route(`**/api/reporter/runs/${run.id}/draft`, async (route) => {
      expect(route.request().postDataJSON()).toEqual({ draftType: 'ARTICLE_DRAFT', forceRefresh: true });
      await responseGate;
      const draft = await db.reporterDraft.create({ data: { reporterRunId: run.id, headline: 'Confirmed bridge repair schedule', body: 'The county confirmed the repair schedule.\n\nThe signed detour opens Tuesday.', draftType: 'ARTICLE_DRAFT', modelProvider: 'fixture' } });
      await db.reporterSource.create({ data: { reporterRunId: run.id, sourceType: 'OFFICIAL_URL', title: 'New agency evidence', url: 'https://agency.example/report', contentText: 'The signed detour opens Tuesday.', reliabilityTier: 'PRIMARY' } });
      await db.reporterRun.update({ where: { id: run.id }, data: { status: 'CONVERTED_TO_ARTICLE' } });
      await route.fulfill({ json: { draft, validation: { hasCriticalIssues: false, issues: [] } } });
    });
    await page.getByRole('button', { name: 'Re-Run', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Researching sources');
    await expect(page.getByRole('button', { name: 'Re-Running…', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    releaseResponse();
    await expect(page.getByLabel('Headline (required)')).toHaveValue('Confirmed bridge repair schedule');
    await expect(page.getByLabel('Headline (required)')).toBeFocused();
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveValue('Retain this credit');
    await expect(page.getByRole('textbox', { name: 'Story', exact: true })).toContainText('signed detour opens Tuesday');
    await expect(page.getByText('New agency evidence — primary', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Category (required to publish)')).toHaveValue(categoryId);
    expect(await db.reporterDraft.count({ where: { reporterRunId: run.id } })).toBe(2);
    expect((await db.article.findUniqueOrThrow({ where: { id: savedRun.linkedArticleId! } })).body).toBe(savedBody);
    await page.reload();
    await expect(page.getByLabel('Headline (required)')).toHaveValue('Confirmed bridge repair schedule');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const article = await db.article.findUniqueOrThrow({ where: { id: savedRun.linkedArticleId! } });
    expect(article.status).toBe('DRAFT');
    expect(article.body).toContain('signed detour opens Tuesday');
  });

  test('a failed Re-Run keeps current edits available', async ({ page, context }) => {
    await session(context);
    const run = await drafted();
    await page.goto(`/admin/reporter/${run.id}/review`);
    await page.getByLabel('Headline (required)').fill('Keep my current edits');
    await page.getByRole('textbox', { name: 'Story', exact: true }).fill('The editor’s current text should remain available.');
    await page.route(`**/api/reporter/runs/${run.id}/draft`, (route) => route.fulfill({ status: 422, json: { error: 'Reporting is incomplete: agency evidence unavailable.', needsReporting: true } }));
    await page.getByRole('button', { name: 'Re-Run', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'agency evidence unavailable' })).toContainText('agency evidence unavailable');
    await expect(page.getByLabel('Headline (required)')).toHaveValue('Keep my current edits');
    await expect(page.getByRole('textbox', { name: 'Story', exact: true })).toContainText('current text should remain');
    await expect(page.getByRole('button', { name: 'Re-Run', exact: true })).toBeEnabled();
    expect(await db.reporterDraft.count({ where: { reporterRunId: run.id } })).toBe(1);
  });

  test('attaches, captions, reloads and removes Reporter article images', async ({ page, context }, testInfo) => {
    await session(context);
    const run = await drafted();
    await page.route('**/uploads/article/reporter-test.webp', (route) => route.fulfill({ contentType: 'image/png', body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1cAAAAASUVORK5CYII=', 'base64') }));
    let releaseUpload!: () => void;
    const uploadGate = new Promise<void>((resolve) => { releaseUpload = resolve; });
    await page.route('**/api/upload', async (route) => {
      expect(route.request().postData()).toContain('name="context"');
      await uploadGate;
      await route.fulfill({ status: 201, json: { url: '/uploads/article/reporter-test.webp', filename: 'reporter-test.webp', size: 68 } });
    });
    await page.goto(`/admin/reporter/${run.id}/review`);
    const file = { name: 'bridge.png', mimeType: 'image/png', buffer: Buffer.from('fixture') };
    await page.getByLabel('Featured image (optional)').setInputFiles(file);
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Re-Run', exact: true })).toBeDisabled();
    releaseUpload();
    await page.getByLabel('Caption / photo credit (optional)').fill('Bridge repairs — County photo');
    await page.screenshot({ path: testInfo.outputPath('reporter-image-desktop.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('reporter-image-mobile.png'), fullPage: true });
    const scan = await new AxeBuilder({ page }).include('.admin-main').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(scan.violations).toEqual([]);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const saved = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { linkedArticle: true } });
    expect(saved.linkedArticle?.featuredImageUrl).toBe('/uploads/article/reporter-test.webp');
    expect(saved.linkedArticle?.featuredImageCaption).toBe('Bridge repairs — County photo');
    await page.reload();
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveValue('Bridge repairs — County photo');
    await page.getByRole('button', { name: 'Remove image', exact: true }).click();
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveCount(0);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    expect((await db.article.findUniqueOrThrow({ where: { id: saved.linkedArticleId! } })).featuredImageUrl).toBeNull();
    await page.route('**/api/upload', (route) => route.fulfill({ status: 500, json: { error: 'Storage unavailable' } }));
    await page.getByLabel('Featured image (optional)').setInputFiles(file);
    await expect(page.getByRole('alert').filter({ hasText: 'Storage unavailable' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
  });

  test('reviews, regenerates and selects an editorial hero image before saving it', async ({ page, context }, testInfo) => {
    await session(context);
    const run = await drafted();
    const caption = 'AI-generated photorealistic image; not a photograph of a reported event.';
    const imageBytes = await sharp({ create: { width: 1536, height: 1024, channels: 3, background: '#d9e5e0' } }).png().toBuffer();
    await page.route('**/uploads/article/hero-*.webp', (route) => route.fulfill({ contentType: 'image/png', body: imageBytes }));
    let attempts = 0;
    let releaseGeneration!: () => void;
    const generationGate = new Promise<void>((resolve) => { releaseGeneration = resolve; });
    await page.route(`**/api/reporter/runs/${run.id}/hero-image`, async (route) => {
      const content = route.request().postDataJSON();
      expect(content.draftId).toBe(run.drafts[0].id);
      expect(content.title).toBe('Editor’s bridge repair headline');
      expect(content.body).toContain('thematic illustration');
      attempts++;
      if (attempts === 1) await generationGate;
      if (attempts === 2) return route.fulfill({ status: 502, json: { error: 'The image provider is unavailable.' } });
      return route.fulfill({ status: 201, json: { image: { url: `/uploads/article/hero-${attempts}.webp`, caption } } });
    });
    await page.goto(`/admin/reporter/${run.id}/review`);
    await page.getByLabel('Headline (required)').fill('Editor’s bridge repair headline');
    await page.getByRole('textbox', { name: 'Story', exact: true }).fill('The story needs a thematic illustration about bridge maintenance.');
    await page.getByRole('button', { name: 'Generate hero image', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Generating hero image…', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Re-Run', exact: true })).toBeDisabled();
    releaseGeneration();
    await expect(page.getByRole('button', { name: 'Use this image', exact: true })).toBeFocused();
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveCount(0);
    expect((await db.reporterRun.findUniqueOrThrow({ where: { id: run.id } })).linkedArticleId).toBeNull();
    await page.getByRole('button', { name: 'Regenerate hero image', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'image provider is unavailable' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'AI-generated photorealistic image for review' })).toHaveAttribute('src', '/uploads/article/hero-1.webp');
    await page.getByRole('button', { name: 'Regenerate hero image', exact: true }).click();
    await expect(page.getByRole('img', { name: 'AI-generated photorealistic image for review' })).toHaveAttribute('src', '/uploads/article/hero-3.webp');
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`hero-image-review-${width}.png`), fullPage: true });
    }
    const scan = await new AxeBuilder({ page }).include('.admin-main').withTags(['wcag2a','wcag2aa','wcag21aa']).analyze();
    expect(scan.violations).toEqual([]);
    await page.getByRole('button', { name: 'Use this image', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Generate hero image', exact: true })).toBeFocused();
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveValue(caption);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const saved = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { linkedArticle: true } });
    expect(saved.linkedArticle).toMatchObject({ status: 'DRAFT', featuredImageUrl: '/uploads/article/hero-3.webp', featuredImageCaption: caption });
    await page.reload();
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveValue(caption);
    await page.getByRole('button', { name: 'Generate hero image', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Use this image', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Discard generated image', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Generate hero image', exact: true })).toBeFocused();
    await expect(page.getByRole('img', { name: 'AI-generated photorealistic image for review' })).toHaveCount(0);
    await expect(page.getByLabel('Caption / photo credit (optional)')).toHaveValue(caption);
    await page.getByLabel('Category (required to publish)').selectOption(categoryId);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Story published.');
    expect((await db.article.findUniqueOrThrow({ where: { id: saved.linkedArticleId! } }))).toMatchObject({ status: 'PUBLISHED', featuredImageUrl: '/uploads/article/hero-3.webp', featuredImageCaption: caption });
  });

  test('archives an assigned story and keeps it accessible through the Archived filter', async ({ page, context }, testInfo) => {
    await session(context);
    const topic = `Declined assignment ${randomUUID()}`;
    const run = await db.reporterRun.create({ data: {
      communityId, topic, status: 'NEW', assignedToUserId: staffId,
      sources: { create: { sourceType: 'STAFF_NOTE', title: 'Retained reporting', contentText: 'Keep these notes for the archive.' } },
      blockers: { create: { code: 'CONFIRM', message: 'Awaiting confirmation.' } },
    } });
    await page.goto('/admin/reporter?section=assigned');
    const panel = page.getByRole('tabpanel', { name: 'Assigned Stories', exact: true });
    await panel.getByLabel('Search stories').fill(topic);
    const row = panel.getByRole('row').filter({ hasText: topic });
    await expect(panel.getByText('1 story', { exact: true })).toBeVisible();
    await page.route(`**/api/reporter/runs/${run.id}`, (route) => route.fulfill({ status: 500, json: { error: 'Please retry archiving' } }));
    await row.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(row.getByRole('alert')).toHaveText('Please retry archiving');
    expect((await db.reporterRun.findUniqueOrThrow({ where: { id: run.id } })).status).toBe('NEW');
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`assigned-active-${width}.png`), fullPage: true });
    }
    await page.unroute(`**/api/reporter/runs/${run.id}`);
    let releaseArchive!: () => void;
    const gate = new Promise<void>((resolve) => { releaseArchive = resolve; });
    await page.route(`**/api/reporter/runs/${run.id}`, async (route) => { await gate; await route.continue(); });
    await row.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Archiving…', exact: true })).toBeDisabled();
    releaseArchive();
    await expect(row).toHaveCount(0);
    await expect(panel.getByText('0 stories', { exact: true })).toBeVisible();
    await page.reload();
    await expect(row).toHaveCount(0);
    await panel.getByLabel('Status', { exact: true }).selectOption('ARCHIVED');
    await expect(row).toBeVisible();
    await expect(row.getByRole('button', { name: 'Archive', exact: true })).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Prepare Draft', exact: true })).toHaveCount(0);
    await expect(row.getByRole('link', { name: 'View story', exact: true })).toHaveAttribute('href', `/admin/reporter/${run.id}?view=details`);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`assigned-archive-${width}.png`), fullPage: true });
    }
    const archived = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { sources: true, blockers: true } });
    expect(archived.status).toBe('ARCHIVED');
    expect(archived.assignedToUserId).toBe(staffId);
    expect(archived.sources[0].contentText).toBe('Keep these notes for the archive.');
    expect(archived.blockers[0].message).toBe('Awaiting confirmation.');
  });

  test('archives an Editor Ready story from the queue while retaining its article and reporting', async ({ page, context }, testInfo) => {
    await session(context);
    const run = await drafted();
    await page.goto(`/admin/reporter/${run.id}/review`);
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    const saved = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { linkedArticle: true } });
    await page.goto('/admin/reporter?section=editor-ready');
    const row = page.getByRole('row').filter({ has: page.locator(`a[href="/admin/reporter/${run.id}/review"]`) });
    await page.route(`**/api/reporter/runs/${run.id}`, (route) => route.fulfill({ status: 500, json: { error: 'Please retry archiving' } }));
    await row.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(row.getByRole('alert')).toHaveText('Please retry archiving');
    await expect(row).toBeVisible();
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`archive-queue-${width}.png`), fullPage: true });
    }
    await page.unroute(`**/api/reporter/runs/${run.id}`);
    let releaseArchive!: () => void;
    const archiveGate = new Promise<void>((resolve) => { releaseArchive = resolve; });
    await page.route(`**/api/reporter/runs/${run.id}`, async (route) => { await archiveGate; await route.continue(); });
    await row.getByRole('button', { name: 'Archive', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Archiving…', exact: true })).toBeDisabled();
    releaseArchive();
    await expect(row).toHaveCount(0);
    await page.reload();
    await expect(row).toHaveCount(0);
    const archived = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id }, include: { sources: true, drafts: true, linkedArticle: true } });
    expect(archived.status).toBe('ARCHIVED');
    expect(archived.sources).toHaveLength(1);
    expect(archived.drafts).toHaveLength(1);
    expect(archived.linkedArticle?.id).toBe(saved.linkedArticleId);
    expect(archived.linkedArticle?.body).toBe(saved.linkedArticle?.body);
    expect(archived.linkedArticle?.status).toBe('DRAFT');
  });

  test('assigns a candidate once during concurrent requests and rejects foreign reporters', async ({ page, context }) => {
    await session(context);
    const candidate = await db.reporterStoryCandidate.create({ data: { communityId, title: 'A possible story', signalLevel: 'POSSIBLE', score: 5, latestSourceAt: new Date() } });
    const endpoint = `/api/admin/reporter/story-candidates/${candidate.id}/assign`;
    const responses = await Promise.all([page.request.post(endpoint, { data: { assignedToUserId: staffId } }), page.request.post(endpoint, { data: { assignedToUserId: staffId } })]);
    expect(responses.filter((response) => response.status() === 201)).toHaveLength(1);
    expect(responses.every((response) => [200,201,409].includes(response.status()))).toBe(true);
    const claimed = await db.reporterStoryCandidate.findUniqueOrThrow({ where: { id: candidate.id } });
    expect(await db.reporterRun.count({ where: { id: claimed.linkedReporterRunId!, assignedToUserId: staffId } })).toBe(1);
    const foreign = await db.reporterStoryCandidate.create({ data: { communityId: otherCommunityId, title: 'Foreign lead', signalLevel: 'POSSIBLE', score: 1, latestSourceAt: new Date() } });
    expect((await page.request.post(`/api/admin/reporter/story-candidates/${foreign.id}/assign`, { data: { assignedToUserId: staffId } })).status()).toBe(404);
    const fresh = await db.reporterStoryCandidate.create({ data: { communityId, title: 'Another lead', signalLevel: 'POSSIBLE', score: 1, latestSourceAt: new Date() } });
    expect((await page.request.post(`/api/admin/reporter/story-candidates/${fresh.id}/assign`, { data: { assignedToUserId: randomUUID() } })).status()).toBe(400);
    await session(context, 'STAFF_WRITER');
    expect((await page.request.post(`/api/admin/reporter/story-candidates/${fresh.id}/assign`, { data: { assignedToUserId: staffId } })).status()).toBe(403);
  });

  test('concurrent human publication creates one article and rejects stale/foreign writes', async ({ page, context }) => {
    await session(context);
    const run = await drafted();
    const endpoint = `/api/reporter/runs/${run.id}/editorial`;
    const responses = await Promise.all([page.request.post(endpoint, { data: input(run) }), page.request.post(endpoint, { data: input(run) })]);
    expect(responses.map((response) => response.status()).sort()).toEqual([200,409]);
    const changed = await db.reporterRun.findUniqueOrThrow({ where: { id: run.id } });
    expect(await db.article.count({ where: { id: changed.linkedArticleId! } })).toBe(1);
    const foreign = await drafted(otherCommunityId);
    expect((await page.request.post(`/api/reporter/runs/${foreign.id}/editorial`, { data: input(foreign) })).status()).toBe(404);
    const wrongCategory = await db.category.create({ data: { communityId: otherCommunityId, name: 'Foreign', slug: randomUUID(), contentModel: 'ARTICLE' } });
    const pending = await drafted();
    expect((await page.request.post(`/api/reporter/runs/${pending.id}/editorial`, { data: { ...input(pending), categoryId: wrongCategory.id } })).status()).toBe(400);
    await session(context, 'STAFF_WRITER');
    expect((await page.request.post(`/api/reporter/runs/${pending.id}/editorial`, { data: input(pending) })).status()).toBe(403);
  });

  test('requires explicit correction of critical notes and blocks unresolved reporting issues', async ({ page, context }) => {
    await session(context);
    const run = await drafted();
    const issue = await db.reporterValidationIssue.create({ data: { reporterRunId: run.id, reporterDraftId: run.drafts[0].id, code: 'FIXTURE', severity: 'CRITICAL', message: 'Check the closure date against the source.' } });
    expect((await page.request.post(`/api/reporter/runs/${run.id}/editorial`, { data: input(run) })).status()).toBe(400);
    await page.goto(`/admin/reporter/${run.id}/review`);
    await page.getByLabel('Category (required to publish)').selectOption(categoryId);
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    await page.getByLabel('I corrected: Check the closure date against the source.').check();
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Story published.');
    expect((await db.reporterValidationIssue.findUniqueOrThrow({ where: { id: issue.id } })).isResolved).toBe(true);
    const blocked = await drafted();
    await db.reporterBlocker.create({ data: { reporterRunId: blocked.id, code: 'CONFIRM', message: 'Confirm road access.' } });
    await page.goto(`/admin/reporter/${blocked.id}/review`);
    await expect(page.getByText('Confirm road access.', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled();
    expect((await page.request.post(`/api/reporter/runs/${blocked.id}/editorial`, { data: input(blocked) })).status()).toBe(400);
  });
  test('keeps candidate rows compact and dismisses leads durably without removing assigned stories', async ({ page, context }, testInfo) => {
    await session(context);
    const topic = `Candidate dismissal ${randomUUID()}`;
    const summary = 'The county announced a public hearing on the school budget. '.repeat(20);
    const source = await db.reporterMonitoredSource.create({ data: {
      communityId, label: 'Candidate dismissal notices', sourceType: 'MUNICIPAL_AGENDA',
      sourceFormat: 'HTML', url: 'https://county.example/dismissal-notices',
    } });
    const item = await db.reporterSourceIngestionItem.create({ data: {
      monitoredSourceId: source.id, dedupeKey: randomUUID(), title: topic,
      canonicalUrl: 'https://county.example/dismissal-hearing', excerpt: summary,
    } });
    const run = await db.reporterRun.create({ data: { communityId, topic, assignedToUserId: staffId } });
    const candidate = await db.reporterStoryCandidate.create({ data: {
      communityId, title: topic, summary, signalLevel: 'LIKELY', score: 10,
      latestSourceAt: new Date(), sourceCount: 1, itemCount: 1,
      candidateItems: { create: { ingestionItemId: item.id } },
    } });
    await page.goto('/admin/reporter?section=candidates');
    const panel = page.getByRole('tabpanel', { name: 'Candidates', exact: true });
    const row = panel.getByRole('row').filter({ hasText: topic });
    await expect(panel.getByRole('columnheader', { name: 'Readiness' })).toHaveCount(0);
    await expect(row.getByLabel('Reporter', { exact: true })).toBeVisible();
    await expect(row.getByText('Reporter', { exact: true })).toHaveClass('sr-only');
    await expect(row.getByRole('button', { name: 'Assign story', exact: true })).toHaveCount(0);
    expect((await row.boundingBox())!.height).toBeLessThanOrEqual(65);
    const accessibility = await new AxeBuilder({ page }).include('#reporter-panel-candidates').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(accessibility.violations).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('candidates-compact-desktop.png'), fullPage: true });
    await row.locator('summary').click();
    await expect(row.locator('details')).toHaveAttribute('open', '');
    expect((await row.boundingBox())!.height).toBeGreaterThan(65);
    await row.locator('summary').click();
    const dismissalUrl = `**/api/admin/reporter/story-candidates/${candidate.id}/dismiss`;
    let finishFailure!: () => void;
    const pendingFailure = new Promise<void>((resolve) => { finishFailure = resolve; });
    await page.route(dismissalUrl, async (route) => {
      await pendingFailure;
      await route.fulfill({ status: 500, json: { error: 'Try again later.' } });
    });
    await row.getByRole('button', { name: 'Dismiss candidate', exact: true }).click();
    await expect(row.getByRole('button', { name: 'Dismiss candidate', exact: true })).toBeDisabled();
    await expect(row.getByLabel('Reporter', { exact: true })).toBeDisabled();
    finishFailure();
    await expect(row.getByRole('alert')).toHaveText('Try again later.');
    expect((await db.reporterStoryCandidate.findUniqueOrThrow({ where: { id: candidate.id } })).dismissedAt).toBeNull();
    await page.unroute(dismissalUrl);
    // Dismissal of an already assigned lead keeps the linked assignment intact.
    await db.reporterStoryCandidate.update({ where: { id: candidate.id }, data: { linkedReporterRunId: run.id } });
    await page.reload();
    await expect(row.getByRole('link', { name: 'View assigned story' })).toHaveAttribute('href', `/admin/reporter/${run.id}`);
    for (const width of [1280, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      expect((await row.boundingBox())!.height).toBeLessThanOrEqual(65);
      await page.screenshot({ path: testInfo.outputPath(`candidates-compact-${width}.png`), fullPage: true });
    }
    await row.getByRole('button', { name: 'Dismiss candidate', exact: true }).click();
    await expect(row).toHaveCount(0);
    const dismissed = await db.reporterStoryCandidate.findUniqueOrThrow({ where: { id: candidate.id }, include: { candidateItems: true } });
    expect(dismissed.dismissedAt).not.toBeNull();
    expect(dismissed.linkedReporterRunId).toBe(run.id);
    expect(dismissed.candidateItems).toHaveLength(1);
    expect(await db.reporterRun.count({ where: { id: run.id } })).toBe(1);
    expect(await db.reporterSourceIngestionItem.count({ where: { id: item.id } })).toBe(1);
    const refresh = await page.request.post('/api/admin/reporter/story-candidates/refresh', { data: {} });
    expect(refresh.ok()).toBe(true);
    await page.reload();
    await expect(row).toHaveCount(0);
    expect(await db.reporterStoryCandidate.count({ where: { communityId, dismissedAt: null, candidateItems: { some: { ingestionItemId: item.id } } } })).toBe(0);
    const assignment = await page.request.post(`/api/admin/reporter/story-candidates/${candidate.id}/assign`, { data: { assignedToUserId: staffId } });
    expect(assignment.status()).toBe(404);
    const foreignCandidate = await db.reporterStoryCandidate.create({ data: {
      communityId: otherCommunityId, title: 'Other tenant', signalLevel: 'LOW', score: 0, latestSourceAt: new Date(),
    } });
    expect((await page.request.post(`/api/admin/reporter/story-candidates/${foreignCandidate.id}/dismiss`)).status()).toBe(404);
    expect((await db.reporterStoryCandidate.findUniqueOrThrow({ where: { id: foreignCandidate.id } })).dismissedAt).toBeNull();
  });

});
