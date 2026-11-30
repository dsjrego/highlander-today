import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { runWithTenantScope } from '@/lib/tenant-scope';
import { getCurrentCommunity } from '@/lib/community';
import { logActivity } from '@/lib/activity-log';
import { canEditReporterRun } from '@/lib/reporter/permissions';
import { runDueReporterMonitoredSources } from '@/lib/reporter/monitored-source-scheduler';
import {
  isReporterAutomationEnabled,
  REPORTER_AUTOMATION_DISABLED_MESSAGE,
} from '@/lib/reporter/automation-switch';

export const runDueSchema = z.object({
  limit: z.number().int().min(1).max(50).optional(),
  communityId: z.string().guid().optional(),
  communitySlug: z.string().trim().min(1).max(120).optional(),
});

export const runDueQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
  communityId: z.string().guid().optional(),
  communitySlug: z.string().trim().min(1).max(120).optional(),
});

export const monitoredSourceSelect = {
  id: true,
  communityId: true,
  label: true,
  sourceType: true,
  sourceFormat: true,
  executionLane: true,
  coverageScope: true,
  url: true,
  publisher: true,
  notes: true,
  status: true,
  fetchFrequencyMinutes: true,
  lastFetchedAt: true,
  lastSuccessfulAt: true,
  lastChangedAt: true,
  lastErrorAt: true,
  lastErrorMessage: true,
  lastHttpStatus: true,
  createdAt: true,
  updatedAt: true,
  place: {
    select: {
      id: true,
      displayName: true,
      slug: true,
      type: true,
    },
  },
  _count: {
    select: {
      fetches: true,
      ingestionItems: true,
    },
  },
  fetches: {
    orderBy: [{ startedAt: 'desc' as const }],
    take: 3,
    select: {
      id: true,
      status: true,
      startedAt: true,
      completedAt: true,
      httpStatus: true,
      itemCount: true,
      newItemCount: true,
      changedItemCount: true,
      errorMessage: true,
    },
  },
  ingestionItems: {
    orderBy: [{ publishedAt: 'desc' as const }, { lastSeenAt: 'desc' as const }],
    take: 8,
    select: {
      id: true,
      title: true,
      canonicalUrl: true,
      publishedAt: true,
      firstSeenAt: true,
      lastSeenAt: true,
      publisher: true,
      excerpt: true,
    },
  },
};

class ReporterAutomationDisabledError extends Error {
  constructor() {
    super(REPORTER_AUTOMATION_DISABLED_MESSAGE);
  }
}

function getSchedulerSecrets() {
  return [process.env.REPORTER_SCHEDULER_TOKEN?.trim(), process.env.CRON_SECRET?.trim()].filter(
    (value): value is string => Boolean(value)
  );
}

async function resolveRequestedCommunity(
  request: NextRequest,
  payload: z.infer<typeof runDueSchema>
) {
  const userId = request.headers.get('x-user-id');
  const userRole = request.headers.get('x-user-role') || '';
  const schedulerSecrets = getSchedulerSecrets();
  const authorization = request.headers.get('authorization') || '';
  const bearerToken = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';

  if (userId && canEditReporterRun(userRole)) {
    const community = await getCurrentCommunity({ headers: request.headers });
    if (!community) {
      throw new Error('Community context not found.');
    }
    return {
      community,
      actorUserId: userId,
    };
  }

  if (schedulerSecrets.length > 0 && bearerToken && schedulerSecrets.includes(bearerToken)) {
    if (!isReporterAutomationEnabled()) {
      throw new ReporterAutomationDisabledError();
    }

    if (!payload.communityId && !payload.communitySlug) {
      throw new Error('Scheduler-triggered runs require a communityId or communitySlug.');
    }

    const community = await db.community.findFirst({
      where: payload.communityId
        ? { id: payload.communityId }
        : { slug: payload.communitySlug },
      select: {
        id: true,
        name: true,
        slug: true,
      },
    });

    if (!community) {
      throw new Error('Requested community not found.');
    }

    return {
      community,
      actorUserId: null,
    };
  }

  throw new Error('Insufficient permissions');
}

export async function handleRunDueRequest(
  request: NextRequest,
  payload: z.infer<typeof runDueSchema>
) {
  const ipAddress = request.headers.get('x-client-ip');
  let resolved: Awaited<ReturnType<typeof resolveRequestedCommunity>>;
  try {
    resolved = await resolveRequestedCommunity(request, payload);
  } catch (error) {
    if (error instanceof ReporterAutomationDisabledError) {
      return NextResponse.json({ skipped: true, reason: error.message });
    }
    throw error;
  }
  const { community, actorUserId } = resolved;
  // Scheduler calls name their community explicitly; scope all work to it.
  return runWithTenantScope(community.id, () =>
    runDueForCommunity(payload, community, actorUserId, ipAddress)
  );
}

async function runDueForCommunity(
  payload: z.infer<typeof runDueSchema>,
  community: Awaited<ReturnType<typeof resolveRequestedCommunity>>['community'],
  actorUserId: string | null,
  ipAddress: string | null
) {
  const result = await runDueReporterMonitoredSources({
    communityId: community.id,
    limit: payload.limit,
  });

  const refreshedSources = result.results.length
    ? await db.reporterMonitoredSource.findMany({
        where: {
          id: {
            in: result.results.map((entry) => entry.monitoredSourceId),
          },
        },
        orderBy: [{ label: 'asc' }],
        select: monitoredSourceSelect,
      })
    : [];

  if (actorUserId) {
    await logActivity({
      userId: actorUserId,
      action: 'UPDATE',
      resourceType: 'REPORTER_MONITORED_SOURCE',
      resourceId: community.id,
      ipAddress,
      metadata: {
        jobType: 'run_due_monitored_sources',
        communityId: community.id,
        attemptedCount: result.attemptedCount,
        ...result.summary,
      },
    });
  }

  return NextResponse.json({
    community,
    attemptedCount: result.attemptedCount,
    summary: result.summary,
    results: result.results,
    sources: refreshedSources,
  });
}
