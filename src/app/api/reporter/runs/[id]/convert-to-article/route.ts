import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { getCurrentCommunity } from '@/lib/community';
import { logActivity } from '@/lib/activity-log';
import { sanitizeArticleHtml, stripHtmlToText } from '@/lib/sanitize';
import { canConvertReporterToArticle } from '@/lib/reporter/permissions';
import { findIncompleteReporterCopy } from '@/lib/reporter/draft-validator';

class ReporterConversionConflict extends Error {}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function draftBodyToArticleHtml(body: string) {
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map((paragraph) => `<p>${escapeHtml(paragraph).replace(/\n/g, '<br />')}</p>`);

  return sanitizeArticleHtml(paragraphs.join(''));
}

export async function POST(request: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  try {
    const userId = request.headers.get('x-user-id');
    const userRole = request.headers.get('x-user-role') || '';
    const ipAddress = request.headers.get('x-client-ip');

    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    if (!canConvertReporterToArticle(userRole)) {
      return NextResponse.json({ error: 'Insufficient permissions' }, { status: 403 });
    }

    const currentCommunity = await getCurrentCommunity({ headers: request.headers });
    const run = await db.reporterRun.findUnique({
      where: { id: params.id },
      include: {
        linkedArticle: {
          select: { id: true, title: true, slug: true, status: true },
        },
        drafts: {
          where: { draftType: 'ARTICLE_DRAFT' },
          orderBy: [{ createdAt: 'desc' }],
          include: { validationIssues: { where: { isResolved: false, severity: 'CRITICAL' } } },
        },
      },
    });

    if (!run || (!currentCommunity || run.communityId !== currentCommunity.id)) {
      return NextResponse.json({ error: 'Reporter run not found' }, { status: 404 });
    }

    if (run.linkedArticle) {
      return NextResponse.json(
        { error: 'Reporter run is already linked to an article draft' },
        { status: 400 }
      );
    }

    const draft = run.drafts.find((candidate) => candidate.draftType === 'ARTICLE_DRAFT');
    if (!draft) {
      return NextResponse.json({ error: 'No reporter draft found' }, { status: 400 });
    }

    if (run.status === 'BLOCKED' || run.status === 'ARCHIVED' || draft.status === 'REJECTED' || draft.validationIssues?.length || findIncompleteReporterCopy(draft)) {
      return NextResponse.json({ error: 'Resolve the reporting and validation issues before creating an article draft.' }, { status: 422 });
    }

    const baseSlug = slugify(draft.headline || run.title || run.topic || 'reporter-draft');
    const existingSlug = await db.article.findUnique({
      where: {
        communityId_slug: {
          communityId: run.communityId,
          slug: baseSlug,
        },
      },
      select: { id: true },
    });
    const slug = existingSlug ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug;

    const article = await db.$transaction(async (tx) => {
      const createdArticle = await tx.article.create({
        data: {
          communityId: run.communityId,
          authorUserId: userId,
          title: draft.headline || run.title || run.topic,
          slug,
          excerpt: stripHtmlToText(draft.dek || draft.body).slice(0, 500) || null,
          body: draftBodyToArticleHtml(draft.body),
          status: 'DRAFT',
        },
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
        },
      });

      const claimed = await tx.reporterRun.updateMany({
        where: { id: run.id, communityId: run.communityId, linkedArticleId: null },
        data: {
          linkedArticleId: createdArticle.id,
          status: 'CONVERTED_TO_ARTICLE',
        },
      });
      if (claimed.count !== 1) throw new ReporterConversionConflict();

      await tx.reporterDraft.update({
        where: { id: draft.id },
        data: { status: 'CONVERTED_TO_ARTICLE' },
      });

      return createdArticle;
    });

    await logActivity({
      userId,
      action: 'CREATE',
      resourceType: 'ARTICLE',
      resourceId: article.id,
      ipAddress,
      metadata: {
        sourceReporterRunId: run.id,
        sourceReporterDraftId: draft.id,
        title: article.title,
        status: article.status,
      },
    });

    return NextResponse.json(article, { status: 201 });
  } catch (error) {
    if (error instanceof ReporterConversionConflict || (error && typeof error === 'object' && 'code' in error && error.code === 'P2002')) {
      return NextResponse.json({ error: 'Reporter conversion changed concurrently; reload the run' }, { status: 409 });
    }
    console.error('Error converting reporter run to article:', error);
    return NextResponse.json(
      { error: 'Failed to convert reporter run to article' },
      { status: 500 }
    );
  }
}
