'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { AdminViewTabs } from '@/components/admin/AdminViewTabs';
import ConfirmDialog from '@/components/shared/ConfirmDialog';
import { useDialogAccessibility } from '@/components/shared/useDialogAccessibility';
import {
  REPORTER_INTERVIEW_PRIORITY_OPTIONS,
  REPORTER_INTERVIEW_REQUEST_STATUS_OPTIONS,
  REPORTER_INTERVIEW_TYPE_OPTIONS,
  REPORTER_SUPPORTED_LANGUAGE_OPTIONS,
  getReporterInterviewAccessState,
} from '@/lib/reporter/interview';
import {
  canAddReporterSource,
  canAssignReporterRun,
  canConvertReporterToArticle,
  canEditReporterRun,
  canGenerateReporterDraft,
} from '@/lib/reporter/permissions';

type TabKey =
  | 'details'
  | 'interviews'
  | 'sources'
  | 'blockers'
  | 'analysis'
  | 'drafts'
  | 'agent';
type PreviewDialogState =
  | { kind: 'draft'; id: string }
  | { kind: 'analysis'; id: string }
  | null;
type DeleteInterviewDialogState =
  | {
      id: string;
      intervieweeName: string;
    }
  | null;

interface ReporterRunDetailClientProps {
  run: any;
  assignees: { id: string; firstName: string; lastName: string }[];
  userRole: string;
}

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'details', label: 'Details' },
  { key: 'interviews', label: 'Interviews' },
  { key: 'sources', label: 'Sources' },
  { key: 'blockers', label: 'Blockers' },
  { key: 'analysis', label: 'Analysis' },
  { key: 'drafts', label: 'Drafts' },
  { key: 'agent', label: 'Agent' },
];

const EMPTY_SOURCE_FORM = {
  sourceType: 'STAFF_NOTE',
  title: '',
  url: '',
  publisher: '',
  author: '',
  excerpt: '',
  note: '',
  contentText: '',
  reliabilityTier: 'UNVERIFIED',
};

const BLOCKER_CODE_OPTIONS = [
  'SOURCE_GAP',
  'CORROBORATION_NEEDED',
  'TIMEFRAME_UNCLEAR',
  'SUBJECT_UNCLEAR',
  'AWAITING_RESPONSE',
  'MISSING_PRIMARY_SOURCE',
  'LEGAL_REVIEW',
  'EDITORIAL_REVIEW',
  'OTHER',
] as const;

const CLAIM_VERIFICATION_STATUS_OPTIONS = [
  'UNREVIEWED',
  'SUPPORTED',
  'NEEDS_CORROBORATION',
  'DISPUTED',
  'REJECTED',
] as const;

type ClaimFilterKey = 'all' | 'actionable' | 'supported' | 'follow-up';

const EMPTY_INTERVIEW_FORM = {
  status: 'DRAFT',
  interviewType: 'GENERAL_SOURCE',
  priority: 'NORMAL',
  intervieweeName: '',
  intervieweeUserId: '',
  inviteEmail: '',
  relationshipToStory: '',
  purpose: '',
  editorBrief: '',
  mustLearn: '',
  knownContext: '',
  sensitivityNotes: '',
  suggestedLanguage: 'ENGLISH',
  nativeLanguage: '',
  interviewLanguage: '',
  requiresTranslationSupport: false,
  scheduledFor: '',
};

function normalizeOptionalUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return '';
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return '—';
  }

  return new Date(value).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatJsonValue(value: unknown) {
  if (value === null || value === undefined) {
    return '—';
  }

  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

function formatClaimTypeLabel(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatVerificationStatusLabel(value: string) {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatClaimFilterLabel(value: ClaimFilterKey) {
  switch (value) {
    case 'actionable':
      return 'Actionable';
    case 'supported':
      return 'Supported';
    case 'follow-up':
      return 'Follow-Up';
    default:
      return 'All Claims';
  }
}

function parseClaimFilter(value: string | null): ClaimFilterKey {
  if (value === 'all' || value === 'actionable' || value === 'supported' || value === 'follow-up') {
    return value;
  }
  return 'actionable';
}

function EditIcon() {
  return <span aria-hidden="true" className="text-sm font-semibold leading-none">✎</span>;
}

function DeleteIcon() {
  return <span aria-hidden="true" className="text-sm font-semibold leading-none">✕</span>;
}

function ResolveIcon() {
  return <span aria-hidden="true" className="text-sm font-semibold leading-none">✓</span>;
}

function ReopenIcon() {
  return <span aria-hidden="true" className="text-sm font-semibold leading-none">↺</span>;
}

function getDraftDisplayLabel(drafts: any[], draftId: string | null) {
  if (!draftId) {
    return null;
  }

  const index = drafts.findIndex((draft: any) => draft.id === draftId);

  if (index === -1) {
    return null;
  }

  return `Draft ${drafts.length - index}`;
}

function getInterviewStatusGuidance(interview: any) {
  if (!interview.intervieweeUserId && !interview.inviteEmail) {
    return 'Add an account or invite email before sending the session link.';
  }
  if (interview.status === 'DRAFT') {
    return 'Setup is still internal only. Send invite when details are ready.';
  }
  if (interview.status === 'INVITED') {
    return 'Invite is ready to share. The interviewee can open the browser session.';
  }
  if (interview.status === 'READY') {
    return 'Linked account is ready. Share the session link directly.';
  }
  if (interview.status === 'IN_PROGRESS') {
    return 'Interview is actively underway in the browser flow.';
  }
  if (interview.status === 'COMPLETED') {
    return 'Interview finished. Review transcript, facts, and any safety flags below.';
  }
  if (interview.status === 'BLOCKED') {
    return 'Interview output is blocked pending editorial review or follow-up.';
  }
  if (interview.status === 'DECLINED' || interview.status === 'NO_SHOW') {
    return 'Reopen when you want to reissue the session link.';
  }
  if (interview.status === 'CANCELLED') {
    return 'Cancelled requests stay closed until you reopen them.';
  }
  return 'Review setup details before sharing the interview link.';
}

export default function ReporterRunDetailClient({
  run,
  assignees,
  userRole,
}: ReporterRunDetailClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const previewDialogTitleId = useId();
  const previewDialogRef = useRef<HTMLDivElement | null>(null);
  const previewDialogCloseRef = useRef<HTMLButtonElement | null>(null);
  const activeTab = (searchParams.get('view') as TabKey) || 'details';
  const initialClaimFilter = parseClaimFilter(searchParams.get('claimFilter'));
  const [currentRun, setCurrentRun] = useState(run);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [sourceForm, setSourceForm] = useState(EMPTY_SOURCE_FORM);
  const [editingSourceId, setEditingSourceId] = useState<string | null>(null);
  const [savingSource, setSavingSource] = useState(false);
  const [deletingSourceId, setDeletingSourceId] = useState<string | null>(null);
  const [interviewForm, setInterviewForm] = useState(EMPTY_INTERVIEW_FORM);
  const [editingInterviewId, setEditingInterviewId] = useState<string | null>(null);
  const [savingInterview, setSavingInterview] = useState(false);
  const [interviewActionId, setInterviewActionId] = useState<string | null>(null);
  const [deleteInterviewDialog, setDeleteInterviewDialog] =
    useState<DeleteInterviewDialogState>(null);
  const [deletingInterviewId, setDeletingInterviewId] = useState<string | null>(null);
  const [copiedInterviewId, setCopiedInterviewId] = useState<string | null>(null);
  const [reviewingSessionId, setReviewingSessionId] = useState<string | null>(null);
  const [blockerForm, setBlockerForm] = useState({
    code: 'SOURCE_GAP',
    message: '',
  });
  const [isGeneratingDraft, setIsGeneratingDraft] = useState(false);
  const [isGeneratingAnalysis, setIsGeneratingAnalysis] = useState(false);
  const [isRunningTriage, setIsRunningTriage] = useState(false);
  const [updatingClaimId, setUpdatingClaimId] = useState<string | null>(null);
  const [claimFilter, setClaimFilter] = useState<ClaimFilterKey>(initialClaimFilter);
  const [isConvertingDraft, setIsConvertingDraft] = useState<string | null>(null);
  const [previewDialog, setPreviewDialog] = useState<PreviewDialogState>(null);
  const articleDrafts = currentRun.drafts.filter((draft: any) => draft.draftType === 'ARTICLE_DRAFT');
  const analysisDrafts = currentRun.drafts.filter(
    (draft: any) => draft.draftType === 'SOURCE_PACKET_SUMMARY'
  );
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(
    run.drafts?.find((draft: any) => draft.draftType === 'ARTICLE_DRAFT')?.id || null
  );
  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(
    run.drafts?.find((draft: any) => draft.draftType === 'SOURCE_PACKET_SUMMARY')?.id || null
  );
  const openBlockers = currentRun.blockers.filter((blocker: any) => !blocker.isResolved);
  const unresolvedValidationIssues = (currentRun.validationIssues || []).filter(
    (issue: any) => !issue.isResolved
  );
  const hasSources = currentRun.sources.length > 0;
  const canEditRun = canEditReporterRun(userRole);
  const canAssignRun = canAssignReporterRun(userRole);
  const canManageSources = canAddReporterSource(userRole);
  const canGenerateDraft = canGenerateReporterDraft(userRole);
  const canConvertDraft = canConvertReporterToArticle(userRole);
  const interviews = currentRun.interviewRequests || [];
  const agentTasks = currentRun.agentTasks || [];
  const agentTraces = currentRun.agentTraces || [];
  const claims = useMemo(() => currentRun.claims || [], [currentRun.claims]);
  const latestTriageTask =
    agentTasks.find((task: any) => task.taskType === 'TRIAGE_REPORTER_RUN') || null;
  const latestTriageTrace =
    agentTraces.find((trace: any) => trace.traceType === 'TRIAGE_SUMMARY') || null;
  const completedInterviewSessions = interviews.flatMap((interview: any) =>
    (interview.sessions || [])
      .filter((session: any) => session.status === 'COMPLETED')
      .map((session: any) => ({
        interview,
        session,
      }))
  );
  const unreviewedCompletedInterviewSessions = completedInterviewSessions.filter(
    ({ session }: any) => !session.reviewedAt
  );
  const isConvertedRun =
    currentRun.status === 'CONVERTED_TO_ARTICLE' || Boolean(currentRun.linkedArticle);
  const selectedDraft =
    articleDrafts.find((draft: any) => draft.id === selectedDraftId) || articleDrafts[0] || null;
  const selectedAnalysis =
    analysisDrafts.find((draft: any) => draft.id === selectedAnalysisId) || analysisDrafts[0] || null;
  const claimSummary = useMemo(() => {
    const actionable = claims.filter(
      (claim: any) =>
        claim.verificationStatus === 'UNREVIEWED' ||
        claim.verificationStatus === 'NEEDS_CORROBORATION' ||
        claim.verificationStatus === 'DISPUTED' ||
        claim.claimType === 'FOLLOW_UP_REQUIREMENT'
    ).length;
    const supported = claims.filter((claim: any) => claim.verificationStatus === 'SUPPORTED').length;
    const followUp = claims.filter((claim: any) => claim.claimType === 'FOLLOW_UP_REQUIREMENT').length;

    return {
      actionable,
      supported,
      followUp,
    };
  }, [claims]);
  const filteredClaims = useMemo(() => {
    if (claimFilter === 'supported') {
      return claims.filter((claim: any) => claim.verificationStatus === 'SUPPORTED');
    }

    if (claimFilter === 'follow-up') {
      return claims.filter((claim: any) => claim.claimType === 'FOLLOW_UP_REQUIREMENT');
    }

    if (claimFilter === 'actionable') {
      return claims.filter(
        (claim: any) =>
          claim.verificationStatus === 'UNREVIEWED' ||
          claim.verificationStatus === 'NEEDS_CORROBORATION' ||
          claim.verificationStatus === 'DISPUTED' ||
          claim.claimType === 'FOLLOW_UP_REQUIREMENT'
      );
    }

    return claims;
  }, [claimFilter, claims]);
  const draftGenerationBlockedReason = !hasSources
    ? 'Draft generation is unavailable until the run has source material.'
    : openBlockers.length > 0
      ? 'Draft generation is unavailable until all open blockers are resolved.'
      : unreviewedCompletedInterviewSessions.length > 0
        ? 'Draft generation is unavailable until completed interview output has been reviewed.'
      : currentRun.status === 'ARCHIVED'
          ? 'This run is archived. Reopen it before generating another draft.'
          : 'Draft generation is unavailable for the current run state.';
  const canDraftNow =
    canGenerateDraft &&
    hasSources &&
    openBlockers.length === 0 &&
    unreviewedCompletedInterviewSessions.length === 0 &&
    currentRun.status !== 'ARCHIVED';
  const readinessTone = isConvertedRun
    ? 'border-sky-200 bg-sky-50 text-sky-900'
    : !hasSources
      ? 'border-amber-200 bg-amber-50 text-amber-900'
      : openBlockers.length > 0
        ? 'border-red-200 bg-red-50 text-red-900'
        : unreviewedCompletedInterviewSessions.length > 0
          ? 'border-amber-200 bg-amber-50 text-amber-900'
        : unresolvedValidationIssues.length > 0
          ? 'border-amber-200 bg-amber-50 text-amber-900'
          : 'border-emerald-200 bg-emerald-50 text-emerald-900';
  const readinessLabel = isConvertedRun
    ? 'Linked article exists'
    : !hasSources
      ? 'Needs source packet'
      : openBlockers.length > 0
        ? 'Blocked'
        : unreviewedCompletedInterviewSessions.length > 0
          ? 'Interview review required'
        : unresolvedValidationIssues.length > 0
          ? 'Validation issues to review'
          : canGenerateDraft
            ? 'Ready for draft'
            : 'Ready for editorial review';
  const readinessDescription = isConvertedRun
    ? canGenerateDraft && hasSources && openBlockers.length === 0
      ? 'This run already has a linked article draft, and you can still generate additional drafts for comparison or revision.'
      : 'This run already has a linked article draft. Continue editing from the article workflow or resolve any remaining blockers before generating another draft.'
    : !hasSources
      ? 'Add at least one source before drafting.'
      : openBlockers.length > 0
        ? `${openBlockers.length} open blocker${openBlockers.length === 1 ? '' : 's'} must be resolved before drafting.`
        : unreviewedCompletedInterviewSessions.length > 0
          ? `${unreviewedCompletedInterviewSessions.length} completed interview session${unreviewedCompletedInterviewSessions.length === 1 ? '' : 's'} still need editorial review.`
        : unresolvedValidationIssues.length > 0
          ? `${unresolvedValidationIssues.length} validation issue${unresolvedValidationIssues.length === 1 ? '' : 's'} remain on the current run.`
          : canGenerateDraft
            ? 'Source packet is assembled and this run can move into draft generation.'
            : 'Source packet looks usable, but this role cannot generate drafts.';

  function updateSearchParams(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());

    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    });

    const queryString = next.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname);
  }

  function handleClaimFilterChange(filter: ClaimFilterKey) {
    setClaimFilter(filter);
    updateSearchParams({
      view: activeTab === 'agent' ? 'agent' : null,
      claimFilter: filter === 'actionable' ? 'actionable' : filter,
    });
  }

  useEffect(() => {
    const nextFilter = parseClaimFilter(searchParams.get('claimFilter'));
    setClaimFilter((current) => (current === nextFilter ? current : nextFilter));
  }, [searchParams]);

  function handleSelectDraft(draftId: string) {
    setSelectedDraftId(draftId);
    setPreviewDialog({ kind: 'draft', id: draftId });
  }

  function handleSelectAnalysis(draftId: string) {
    setSelectedAnalysisId(draftId);
    setPreviewDialog({ kind: 'analysis', id: draftId });
  }

  useEffect(() => {
    if (!previewDialog) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setPreviewDialog(null);
      }
    }

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewDialog]);

  const dialogDraft =
    previewDialog?.kind === 'draft'
      ? articleDrafts.find((draft: any) => draft.id === previewDialog.id) || selectedDraft
      : previewDialog?.kind === 'analysis'
        ? analysisDrafts.find((draft: any) => draft.id === previewDialog.id) || selectedAnalysis
        : null;
  const dialogLabel =
    previewDialog?.kind === 'draft'
      ? getDraftDisplayLabel(articleDrafts, dialogDraft?.id || null)
      : previewDialog?.kind === 'analysis'
        ? getDraftDisplayLabel(analysisDrafts, dialogDraft?.id || null)?.replace('Draft', 'Analysis')
        : null;

  useDialogAccessibility({
    isOpen: Boolean(previewDialog && dialogDraft),
    onClose: () => setPreviewDialog(null),
    containerRef: previewDialogRef,
    initialFocusRef: previewDialogCloseRef,
  });

  async function patchRun(payload: Record<string, unknown>) {
    setSaving(true);
    setError('');
    try {
      const response = await fetch(`/api/reporter/runs/${currentRun.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update reporter run');
      }
      setCurrentRun((prev: any) => ({ ...prev, ...data }));
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Failed to update run');
    } finally {
      setSaving(false);
    }
  }

  function populateSourceForm(source: any) {
    setSourceForm({
      sourceType: source.sourceType || 'STAFF_NOTE',
      title: source.title || '',
      url: source.url || '',
      publisher: source.publisher || '',
      author: source.author || '',
      excerpt: source.excerpt || '',
      note: source.note || '',
      contentText: source.contentText || '',
      reliabilityTier: source.reliabilityTier || 'UNVERIFIED',
    });
    setEditingSourceId(source.id);
  }

  function resetSourceForm() {
    setSourceForm(EMPTY_SOURCE_FORM);
    setEditingSourceId(null);
    setDeletingSourceId(null);
  }

  function populateInterviewForm(interview: any) {
    setInterviewForm({
      status: interview.status || 'DRAFT',
      interviewType: interview.interviewType || 'GENERAL_SOURCE',
      priority: interview.priority || 'NORMAL',
      intervieweeName: interview.intervieweeName || '',
      intervieweeUserId: interview.intervieweeUserId || '',
      inviteEmail: interview.inviteEmail || '',
      relationshipToStory: interview.relationshipToStory || '',
      purpose: interview.purpose || '',
      editorBrief: interview.editorBrief || '',
      mustLearn: interview.mustLearn || '',
      knownContext: interview.knownContext || '',
      sensitivityNotes: interview.sensitivityNotes || '',
      suggestedLanguage: interview.suggestedLanguage || 'ENGLISH',
      nativeLanguage: interview.nativeLanguage || '',
      interviewLanguage: interview.interviewLanguage || '',
      requiresTranslationSupport: Boolean(interview.requiresTranslationSupport),
      scheduledFor: interview.scheduledFor
        ? new Date(interview.scheduledFor).toISOString().slice(0, 16)
        : '',
    });
    setEditingInterviewId(interview.id);
  }

  function resetInterviewForm() {
    setInterviewForm(EMPTY_INTERVIEW_FORM);
    setEditingInterviewId(null);
  }

  async function handleDeleteInterview(interviewId: string) {
    setError('');
    setNotice('');
    setDeletingInterviewId(interviewId);
    try {
      const response = await fetch(`/api/reporter/interviews/${interviewId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete interview request');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        interviewRequests: (prev.interviewRequests || []).filter(
          (interview: any) => interview.id !== interviewId
        ),
      }));
      if (editingInterviewId === interviewId) {
        resetInterviewForm();
      }
      setDeleteInterviewDialog(null);
      setNotice('Interview request deleted.');
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : 'Failed to delete interview request'
      );
    } finally {
      setDeletingInterviewId(null);
    }
  }

  async function handleClaimVerificationStatusChange(
    claimId: string,
    verificationStatus: string
  ) {
    setError('');
    setNotice('');
    setUpdatingClaimId(claimId);

    try {
      const response = await fetch(`/api/reporter/claims/${claimId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ verificationStatus }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || 'Failed to update claim');
      }

      setCurrentRun((prev: any) => ({
        ...prev,
        claims: (prev.claims || []).map((claim: any) =>
          claim.id === claimId ? data : claim
        ),
      }));
      setNotice('Claim verification status updated.');
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Failed to update claim');
    } finally {
      setUpdatingClaimId(null);
    }
  }

  async function handleSaveInterview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSavingInterview(true);
    setNotice('');
    try {
      const payload = {
        ...interviewForm,
        intervieweeUserId: interviewForm.intervieweeUserId || null,
        inviteEmail: interviewForm.inviteEmail || null,
        relationshipToStory: interviewForm.relationshipToStory || null,
        editorBrief: interviewForm.editorBrief || null,
        mustLearn: interviewForm.mustLearn || null,
        knownContext: interviewForm.knownContext || null,
        sensitivityNotes: interviewForm.sensitivityNotes || null,
        nativeLanguage: interviewForm.nativeLanguage || null,
        interviewLanguage: interviewForm.interviewLanguage || null,
        scheduledFor: interviewForm.scheduledFor
          ? new Date(interviewForm.scheduledFor).toISOString()
          : null,
      };
      const isEditing = Boolean(editingInterviewId);
      const response = await fetch(
        isEditing
          ? `/api/reporter/interviews/${editingInterviewId}`
          : `/api/reporter/runs/${currentRun.id}/interviews`,
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error || `Failed to ${isEditing ? 'update' : 'create'} interview request`
        );
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        interviewRequests: isEditing
          ? prev.interviewRequests.map((interview: any) =>
              interview.id === data.id ? data : interview
            )
          : [data, ...(prev.interviewRequests || [])],
      }));
      resetInterviewForm();
      updateSearchParams({ view: 'interviews' });
    } catch (interviewError) {
      setError(
        interviewError instanceof Error
          ? interviewError.message
          : `Failed to ${editingInterviewId ? 'update' : 'create'} interview request`
      );
    } finally {
      setSavingInterview(false);
    }
  }

  async function handleInterviewAction(interviewId: string, action: 'invite' | 'reopen') {
    setError('');
    setNotice('');
    setInterviewActionId(interviewId);
    try {
      const response = await fetch(`/api/reporter/interviews/${interviewId}/${action}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error || `Failed to ${action === 'invite' ? 'send invite' : 'reopen interview'}`
        );
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        interviewRequests: prev.interviewRequests.map((interview: any) =>
          interview.id === data.id ? data : interview
        ),
      }));
      if (data.inviteDeliveryMessage) {
        setNotice(data.inviteDeliveryMessage);
      } else {
        setNotice(
          action === 'invite'
            ? 'Interview invite state updated.'
            : 'Interview request reopened.'
        );
      }
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : `Failed to ${action === 'invite' ? 'send invite' : 'reopen interview'}`
      );
    } finally {
      setInterviewActionId(null);
    }
  }

  async function handleCopyInterviewLink(interviewId: string) {
    setError('');
    setNotice('');
    try {
      const url = `${window.location.origin}/interviews/${interviewId}`;
      await navigator.clipboard.writeText(url);
      setCopiedInterviewId(interviewId);
      setNotice('Interview link copied.');
      window.setTimeout(() => {
        setCopiedInterviewId((current) => (current === interviewId ? null : current));
      }, 2000);
    } catch (copyError) {
      setError(
        copyError instanceof Error
          ? copyError.message
          : 'Failed to copy interview link'
      );
    }
  }

  async function handleReviewInterviewSession(sessionId: string) {
    setError('');
    setNotice('');
    setReviewingSessionId(sessionId);
    try {
      const response = await fetch(`/api/reporter/interview-sessions/${sessionId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to mark interview session reviewed');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        interviewRequests: prev.interviewRequests.map((interview: any) => ({
          ...interview,
          sessions: (interview.sessions || []).map((session: any) =>
            session.id === data.id ? data : session
          ),
        })),
      }));
      setNotice('Interview session marked reviewed.');
    } catch (reviewError) {
      setError(
        reviewError instanceof Error
          ? reviewError.message
          : 'Failed to mark interview session reviewed'
      );
    } finally {
      setReviewingSessionId(null);
    }
  }

  async function handleAddSource(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSavingSource(true);
    try {
      const payload = {
        ...sourceForm,
        url: normalizeOptionalUrl(sourceForm.url),
      };
      const isEditing = Boolean(editingSourceId);
      const response = await fetch(
        isEditing
          ? `/api/reporter/sources/${editingSourceId}`
          : `/api/reporter/runs/${currentRun.id}/sources`,
        {
          method: isEditing ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error || `Failed to ${isEditing ? 'update' : 'add'} source`
        );
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        sources: isEditing
          ? prev.sources.map((source: any) => (source.id === data.id ? data : source))
          : [...prev.sources, data],
      }));
      resetSourceForm();
    } catch (sourceError) {
      setError(
        sourceError instanceof Error
          ? sourceError.message
          : `Failed to ${editingSourceId ? 'update' : 'add'} source`
      );
    } finally {
      setSavingSource(false);
    }
  }

  async function handleDeleteSource(sourceId: string) {
    setError('');
    setDeletingSourceId(sourceId);
    try {
      const response = await fetch(`/api/reporter/sources/${sourceId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to delete source');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        sources: prev.sources.filter((source: any) => source.id !== sourceId),
      }));
      if (editingSourceId === sourceId) {
        resetSourceForm();
      } else {
        setDeletingSourceId(null);
      }
    } catch (sourceError) {
      setError(sourceError instanceof Error ? sourceError.message : 'Failed to delete source');
      setDeletingSourceId(null);
    }
  }

  async function handleResolveBlocker(blockerId: string, isResolved: boolean) {
    setError('');
    try {
      const response = await fetch(`/api/reporter/blockers/${blockerId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isResolved }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update blocker');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        blockers: prev.blockers.map((blocker: any) =>
          blocker.id === blockerId ? data : blocker
        ),
      }));
    } catch (blockerError) {
      setError(blockerError instanceof Error ? blockerError.message : 'Failed to update blocker');
    }
  }

  async function handleAddBlocker(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    try {
      const response = await fetch(`/api/reporter/runs/${currentRun.id}/blockers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(blockerForm),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to add blocker');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        status: 'BLOCKED',
        blockers: [data, ...prev.blockers],
      }));
      setBlockerForm({ code: 'SOURCE_GAP', message: '' });
    } catch (blockerError) {
      setError(blockerError instanceof Error ? blockerError.message : 'Failed to add blocker');
    }
  }

  async function handleGenerateDraft() {
    setError('');
    setIsGeneratingDraft(true);
    try {
      const response = await fetch(`/api/reporter/runs/${currentRun.id}/draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftType: 'ARTICLE_DRAFT' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate draft');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        status: data.validation?.hasCriticalIssues
          ? 'BLOCKED'
          : prev.linkedArticle
            ? 'CONVERTED_TO_ARTICLE'
            : 'DRAFT_CREATED',
        drafts: [data.draft, ...(prev.drafts || [])],
      }));
      setSelectedDraftId(data.draft.id);
    } catch (draftError) {
      setError(draftError instanceof Error ? draftError.message : 'Failed to generate draft');
    } finally {
      setIsGeneratingDraft(false);
    }
  }

  async function handleGenerateAnalysis() {
    setError('');
    setIsGeneratingAnalysis(true);
    try {
      const response = await fetch(`/api/reporter/runs/${currentRun.id}/draft`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftType: 'SOURCE_PACKET_SUMMARY' }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate reporter analysis');
      }
      setCurrentRun((prev: any) => ({
        ...prev,
        status: data.validation?.hasCriticalIssues ? 'BLOCKED' : prev.status,
        drafts: [data.draft, ...(prev.drafts || [])],
      }));
      setSelectedAnalysisId(data.draft.id);
      updateSearchParams({ view: 'analysis' });
    } catch (analysisError) {
      setError(
        analysisError instanceof Error
          ? analysisError.message
          : 'Failed to generate reporter analysis'
      );
    } finally {
      setIsGeneratingAnalysis(false);
    }
  }

  async function handleConvertDraft(draftId: string) {
    setError('');
    setIsConvertingDraft(draftId);
    try {
      const response = await fetch(
        `/api/reporter/runs/${currentRun.id}/convert-to-article`,
        { method: 'POST' }
      );
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to convert draft');
      }
      window.location.href = `/local-life/submit?edit=${data.id}`;
    } catch (convertError) {
      setError(
        convertError instanceof Error ? convertError.message : 'Failed to convert draft'
      );
    } finally {
      setIsConvertingDraft(null);
    }
  }

  async function handleRunTriage() {
    setError('');
    setNotice('');
    setIsRunningTriage(true);
    try {
      const response = await fetch('/api/admin/reporter/triage/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reporterRunId: currentRun.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to run reporter triage');
      }
      if (data.run) {
        setCurrentRun(data.run);
      }
      setNotice('Reporter triage completed.');
      updateSearchParams({ view: 'agent' });
    } catch (triageError) {
      setError(
        triageError instanceof Error ? triageError.message : 'Failed to run reporter triage'
      );
    } finally {
      setIsRunningTriage(false);
    }
  }

  return (
    <div className="space-y-4">
      <AdminViewTabs
        defaultView="details"
        views={TABS.map((tab) => ({
          key: tab.key,
          label: tab.label,
        }))}
      />

      <div className="space-y-4">
        {error ? <div className="admin-list-error">{error}</div> : null}
        {notice ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {notice}
          </div>
        ) : null}

        <section className="grid gap-3 lg:grid-cols-5">
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Status
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">{currentRun.status}</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Assignee
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">
              {currentRun.assignedTo
                ? `${currentRun.assignedTo.firstName} ${currentRun.assignedTo.lastName}`
                : 'Unassigned'}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Interviews
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">
              {interviews.length}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Sources
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">
              {currentRun.sources.length}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Open Blockers
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">
              {openBlockers.length}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Drafts
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">
              {currentRun.drafts.length}
            </div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Agent Tasks
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">{agentTasks.length}</div>
          </div>
          <div className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              Claims
            </div>
            <div className="mt-2 text-sm font-semibold text-slate-900">{claims.length}</div>
          </div>
        </section>

        <section className={`rounded-3xl border px-4 py-4 ${readinessTone}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em]">
                Run Readiness
              </p>
              <h2 className="mt-1 text-base font-semibold">{readinessLabel}</h2>
              <p className="mt-1 text-sm opacity-90">{readinessDescription}</p>
            </div>
            <div className="text-sm font-medium">
              {currentRun.linkedArticle ? 'Linked to article draft' : 'Pre-publication workflow'}
            </div>
          </div>
        </section>

        {activeTab === 'details' ? (
          <div className="grid gap-4 lg:grid-cols-2">
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="space-y-4">
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Topic</span>
                  <input
                    className="admin-list-filter-input"
                    defaultValue={currentRun.topic}
                    onBlur={(event) => {
                      if (event.target.value !== currentRun.topic) {
                        patchRun({ topic: event.target.value });
                      }
                    }}
                  />
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Title</span>
                  <input
                    className="admin-list-filter-input"
                    defaultValue={currentRun.title || ''}
                    onBlur={(event) => patchRun({ title: event.target.value })}
                  />
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Subject</span>
                  <input
                    className="admin-list-filter-input"
                    defaultValue={currentRun.subjectName || ''}
                    onBlur={(event) => patchRun({ subjectName: event.target.value })}
                  />
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Status</span>
                  <select
                    className="admin-list-cell-select"
                    value={currentRun.status}
                    onChange={(event) => patchRun({ status: event.target.value })}
                    disabled={saving || !canEditRun}
                  >
                    {[
                      'NEW',
                      'NEEDS_REVIEW',
                      'SOURCE_PACKET_IN_PROGRESS',
                      'READY_FOR_DRAFT',
                      'BLOCKED',
                      'DRAFT_CREATED',
                      'ARCHIVED',
                    ].map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Assignee</span>
                  <select
                    className="admin-list-cell-select"
                    value={currentRun.assignedToUserId || ''}
                    onChange={(event) =>
                      patchRun({ assignedToUserId: event.target.value || null })
                    }
                    disabled={saving || !canAssignRun}
                  >
                    <option value="">Unassigned</option>
                    {assignees.map((assignee) => (
                      <option key={assignee.id} value={assignee.id}>
                        {assignee.firstName} {assignee.lastName}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section>

            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="space-y-4">
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Request Summary</span>
                  <textarea
                    className="admin-list-filter-input min-h-[140px]"
                    defaultValue={currentRun.requestSummary || ''}
                    onBlur={(event) => patchRun({ requestSummary: event.target.value })}
                  />
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Editor Notes</span>
                  <textarea
                    className="admin-list-filter-input min-h-[140px]"
                    defaultValue={currentRun.editorNotes || ''}
                    onBlur={(event) => patchRun({ editorNotes: event.target.value })}
                  />
                </label>
                {currentRun.linkedArticle ? (
                <div className="text-sm text-slate-600">
                  Linked article:{' '}
                    <Link
                      href={`/local-life/submit?edit=${currentRun.linkedArticle.id}`}
                      className="admin-list-link"
                    >
                      {currentRun.linkedArticle.title}
                    </Link>
                  </div>
                ) : null}
                {!canAssignRun ? (
                  <div className="text-xs text-slate-500">
                    This role can review the assignee, but assignment changes require editor access.
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        ) : null}

        {activeTab === 'interviews' ? (
          <div className="space-y-4">
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Interview Requests</h3>
                  <p className="text-xs text-slate-500">
                    Queue setup-driven interviews against this run before any browser session exists.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    `Invite` moves the request into a shareable state. `Copy Link` gives staff the exact browser-session URL to send once the request is openable.
                  </p>
                </div>
                {!canEditRun ? (
                  <div className="text-xs text-slate-500">
                    This role can review interview setup but cannot change it.
                  </div>
                ) : null}
              </div>
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Interviewee</th>
                      <th className="admin-list-header-cell">Type</th>
                      <th className="admin-list-header-cell">Priority</th>
                      <th className="admin-list-header-cell">Status</th>
                      <th className="admin-list-header-cell">Language</th>
                      <th className="admin-list-header-cell">Schedule</th>
                      <th className="admin-list-header-cell">Session</th>
                      <th className="admin-list-header-cell">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interviews.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={8}>
                          No interview requests yet.
                        </td>
                      </tr>
                    ) : (
                      interviews.map((interview: any) => {
                        const latestSession = interview.sessions?.[0] || null;
                        const interviewAccessState = getReporterInterviewAccessState(interview.status);
                        const hasInviteTarget = Boolean(interview.intervieweeUserId || interview.inviteEmail);
                        return (
                          <tr key={interview.id} className="admin-list-row">
                            <td className="admin-list-cell">
                              <div
                                className="max-w-[220px] truncate text-sm font-medium text-slate-900 md:max-w-[280px]"
                                title={interview.intervieweeName}
                              >
                                {interview.intervieweeName}
                              </div>
                              <div className="text-xs text-slate-500">
                                {interview.relationshipToStory || interview.inviteEmail || 'No relationship note'}
                              </div>
                            </td>
                            <td className="admin-list-cell">{interview.interviewType}</td>
                            <td className="admin-list-cell">{interview.priority}</td>
                            <td className="admin-list-cell">
                              <div>{interview.status}</div>
                              <div className="text-xs text-slate-500">
                                {interviewAccessState.canOpenSession ? 'Openable' : 'Draft only'}
                              </div>
                              <div
                                className="mt-1 max-w-[220px] text-xs leading-5 text-slate-500"
                                title={getInterviewStatusGuidance(interview)}
                              >
                                {getInterviewStatusGuidance(interview)}
                              </div>
                            </td>
                            <td className="admin-list-cell">
                              {interview.interviewLanguage || interview.suggestedLanguage}
                            </td>
                            <td className="admin-list-cell">
                              {interview.scheduledFor
                                ? new Date(interview.scheduledFor).toLocaleString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                  })
                                : 'Unscheduled'}
                            </td>
                            <td className="admin-list-cell">
                              {latestSession ? (
                                <div className="space-y-1">
                                  <div>
                                    {latestSession.status}
                                    {latestSession.language ? ` • ${latestSession.language}` : ''}
                                  </div>
                                  {latestSession.status === 'COMPLETED' ? (
                                    <div className="text-xs text-slate-500">
                                      {(latestSession.turns || []).length} turns • {(latestSession.facts || []).length} facts
                                      {(latestSession.safetyFlags || []).length
                                        ? ` • ${(latestSession.safetyFlags || []).length} safety flag${(latestSession.safetyFlags || []).length === 1 ? '' : 's'}`
                                        : ''}
                                    </div>
                                  ) : null}
                                </div>
                              ) : (
                                'No session'
                              )}
                            </td>
                            <td className="admin-list-cell">
                              {canEditRun ? (
                                <div className="flex min-w-[44px] items-center justify-end gap-2">
                                  {interviewAccessState.canOpenSession ? (
                                    <Link
                                      href={`/interviews/${interview.id}`}
                                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-sky-300 bg-sky-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-sky-700 shadow-sm transition hover:border-sky-600 hover:bg-sky-100 hover:text-sky-800"
                                      title="Open interview session"
                                    >
                                      Open
                                    </Link>
                                  ) : null}
                                  {interviewAccessState.canOpenSession ? (
                                    <button
                                      type="button"
                                      className={`inline-flex h-9 shrink-0 items-center justify-center rounded-full border px-3 text-xs font-semibold uppercase tracking-[0.12em] shadow-sm transition ${
                                        copiedInterviewId === interview.id
                                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                          : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                      }`}
                                      onClick={() => handleCopyInterviewLink(interview.id)}
                                      title="Copy interview session link"
                                    >
                                      {copiedInterviewId === interview.id ? 'Copied' : 'Copy Link'}
                                    </button>
                                  ) : null}
                                  {!interviewAccessState.canOpenSession && hasInviteTarget ? (
                                    <button
                                      type="button"
                                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-emerald-300 bg-emerald-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-emerald-700 shadow-sm transition hover:border-emerald-600 hover:bg-emerald-100 hover:text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
                                      onClick={() => handleInterviewAction(interview.id, 'invite')}
                                      disabled={interviewActionId === interview.id}
                                    >
                                      Invite
                                    </button>
                                  ) : null}
                                  {(interview.status === 'COMPLETED' ||
                                    interview.status === 'BLOCKED' ||
                                    interview.status === 'NO_SHOW' ||
                                    interview.status === 'DECLINED') &&
                                  hasInviteTarget ? (
                                    <button
                                      type="button"
                                      className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-amber-300 bg-amber-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-amber-700 shadow-sm transition hover:border-amber-600 hover:bg-amber-100 hover:text-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
                                      onClick={() => handleInterviewAction(interview.id, 'reopen')}
                                      disabled={interviewActionId === interview.id}
                                    >
                                      Reopen
                                    </button>
                                  ) : null}
                                  <button
                                    type="button"
                                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-700 shadow-sm transition hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                    onClick={() => populateInterviewForm(interview)}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-red-300 bg-red-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-red-700 shadow-sm transition hover:border-red-600 hover:bg-red-100 hover:text-red-800"
                                    onClick={() =>
                                      setDeleteInterviewDialog({
                                        id: interview.id,
                                        intervieweeName: interview.intervieweeName,
                                      })
                                    }
                                  >
                                    Delete
                                  </button>
                                </div>
                              ) : (
                                <span className="text-xs text-slate-500">View only</span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {completedInterviewSessions.length > 0 ? (
              <section className="admin-list rounded-3xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
                <div className="mb-4">
                  <h3 className="text-sm font-semibold text-emerald-950">Completed Interview Output</h3>
                  <p className="text-xs text-emerald-900/80">
                    Completed browser interviews now return transcript-backed source material into this reporter run.
                  </p>
                </div>
                <div className="space-y-4">
                  {completedInterviewSessions.map(({ interview, session }: any) => (
                    <div
                      key={session.id}
                      className="rounded-[24px] border border-emerald-200 bg-white px-4 py-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-semibold text-slate-950">
                            {interview.intervieweeName}
                          </div>
                          <div className="text-xs text-slate-500">
                            {interview.interviewType} • {session.language} • {(session.turns || []).length} turns • {(session.facts || []).length} facts
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            {session.reviewedAt
                              ? `Reviewed by ${session.reviewedBy ? `${session.reviewedBy.firstName} ${session.reviewedBy.lastName}` : 'staff'}`
                              : 'Editorial review still required'}
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <div className="text-xs text-slate-500">
                            {session.completedAt
                              ? new Date(session.completedAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : 'Completed'}
                          </div>
                          {canEditRun ? (
                            <button
                              type="button"
                              className={`inline-flex h-8 shrink-0 items-center justify-center rounded-full border px-3 text-[11px] font-semibold uppercase tracking-[0.12em] shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                session.reviewedAt
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700'
                                  : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900'
                              }`}
                              onClick={() => handleReviewInterviewSession(session.id)}
                              disabled={Boolean(session.reviewedAt) || reviewingSessionId === session.id}
                            >
                              {session.reviewedAt
                                ? 'Reviewed'
                                : reviewingSessionId === session.id
                                  ? 'Reviewing...'
                                  : 'Mark Reviewed'}
                            </button>
                          ) : null}
                        </div>
                      </div>

                      {session.englishSummary ? (
                        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-700">
                          {session.englishSummary}
                        </div>
                      ) : null}

                      {session.facts?.length ? (
                        <div className="mt-4">
                          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                            Facts And Follow-Ups
                          </div>
                          <div className="space-y-2">
                            {session.facts.map((fact: any) => (
                              <div
                                key={fact.id}
                                className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-3"
                              >
                                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                                  {fact.factType}
                                  {fact.sourceLabel ? ` • ${fact.sourceLabel}` : ''}
                                </div>
                                <div className="mt-1 text-sm font-medium text-slate-900">
                                  {fact.summary}
                                </div>
                                {fact.detail ? (
                                  <div className="mt-1 text-sm leading-6 text-slate-600">
                                    {fact.detail}
                                  </div>
                                ) : null}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {session.safetyFlags?.length ? (
                        <div className="mt-4">
                          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-rose-700">
                            Safety Review Flags
                          </div>
                          <div className="space-y-2">
                            {session.safetyFlags.map((flag: any) => (
                              <div
                                key={flag.id}
                                className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-3"
                              >
                                {(() => {
                                  const linkedBlocker = currentRun.blockers.find(
                                    (blocker: any) => blocker.id === flag.blockerId
                                  );

                                  return (
                                    <>
                                <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-700">
                                  {flag.flagType}
                                </div>
                                <div className="mt-1 text-sm font-medium text-rose-950">
                                  {flag.headline}
                                </div>
                                {flag.evidenceSpan ? (
                                  <div className="mt-1 text-sm text-rose-900">
                                    Evidence: &quot;{flag.evidenceSpan}&quot;
                                  </div>
                                ) : null}
                                {flag.detail ? (
                                  <div className="mt-1 text-sm leading-6 text-rose-900/90">
                                    {flag.detail}
                                  </div>
                                ) : null}
                                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                                  <div className="text-xs text-rose-700">
                                    {flag.blockerId
                                      ? linkedBlocker?.isResolved
                                        ? 'Linked blocker resolved'
                                        : 'Linked blocker created on reporter run'
                                      : 'No linked blocker'}
                                  </div>
                                  {flag.blockerId && linkedBlocker && canEditRun ? (
                                    <button
                                      type="button"
                                      className={`inline-flex h-8 shrink-0 items-center justify-center rounded-full border px-3 text-[11px] font-semibold uppercase tracking-[0.12em] shadow-sm transition ${
                                        linkedBlocker.isResolved
                                          ? 'border-amber-300 bg-amber-50 text-amber-700 hover:border-amber-500 hover:bg-amber-100 hover:text-amber-800'
                                          : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-100 hover:text-emerald-800'
                                      }`}
                                      onClick={() =>
                                        handleResolveBlocker(
                                          linkedBlocker.id,
                                          !linkedBlocker.isResolved
                                        )
                                      }
                                    >
                                      {linkedBlocker.isResolved ? 'Reopen blocker' : 'Resolve blocker'}
                                    </button>
                                  ) : null}
                                </div>
                                    </>
                                  );
                                })()}
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : null}

                      {session.transcriptText ? (
                        <details className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                          <summary className="cursor-pointer text-sm font-semibold text-slate-900">
                            Transcript
                          </summary>
                          <div className="mt-3 whitespace-pre-wrap text-sm leading-6 text-slate-700">
                            {session.transcriptText}
                          </div>
                        </details>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {canEditRun ? (
              <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      {editingInterviewId ? 'Edit Interview Request' : 'Add Interview Request'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      Capture who should be interviewed, why they matter, and what the newsroom needs to learn.
                    </p>
                  </div>
                  {editingInterviewId ? (
                    <button
                      type="button"
                      className="admin-list-cell-button"
                      onClick={resetInterviewForm}
                    >
                      Cancel Edit
                    </button>
                  ) : null}
                </div>
                <form className="grid gap-4 md:grid-cols-2" onSubmit={handleSaveInterview}>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Interviewee</span>
                    <input
                      className="admin-list-filter-input"
                      value={interviewForm.intervieweeName}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          intervieweeName: event.target.value,
                        }))
                      }
                      required
                    />
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Invite Email</span>
                    <input
                      className="admin-list-filter-input"
                      type="email"
                      value={interviewForm.inviteEmail}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          inviteEmail: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Interview Type</span>
                    <select
                      className="admin-list-cell-select"
                      value={interviewForm.interviewType}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          interviewType: event.target.value,
                        }))
                      }
                    >
                      {REPORTER_INTERVIEW_TYPE_OPTIONS.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Priority</span>
                    <select
                      className="admin-list-cell-select"
                      value={interviewForm.priority}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          priority: event.target.value,
                        }))
                      }
                    >
                      {REPORTER_INTERVIEW_PRIORITY_OPTIONS.map((priority) => (
                        <option key={priority} value={priority}>
                          {priority}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Status</span>
                    <select
                      className="admin-list-cell-select"
                      value={interviewForm.status}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({ ...prev, status: event.target.value }))
                      }
                    >
                      {REPORTER_INTERVIEW_REQUEST_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Relationship To Story</span>
                    <input
                      className="admin-list-filter-input"
                      value={interviewForm.relationshipToStory}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          relationshipToStory: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Suggested Language</span>
                    <select
                      className="admin-list-cell-select"
                      value={interviewForm.suggestedLanguage}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          suggestedLanguage: event.target.value,
                        }))
                      }
                    >
                      {REPORTER_SUPPORTED_LANGUAGE_OPTIONS.map((language) => (
                        <option key={language} value={language}>
                          {language}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Native Language</span>
                    <select
                      className="admin-list-cell-select"
                      value={interviewForm.nativeLanguage}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          nativeLanguage: event.target.value,
                        }))
                      }
                    >
                      <option value="">Unspecified</option>
                      {REPORTER_SUPPORTED_LANGUAGE_OPTIONS.map((language) => (
                        <option key={language} value={language}>
                          {language}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Interview Language</span>
                    <select
                      className="admin-list-cell-select"
                      value={interviewForm.interviewLanguage}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          interviewLanguage: event.target.value,
                        }))
                      }
                    >
                      <option value="">Confirm in session</option>
                      {REPORTER_SUPPORTED_LANGUAGE_OPTIONS.map((language) => (
                        <option key={language} value={language}>
                          {language}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="admin-list-filter">
                    <span className="admin-list-filter-label">Scheduled For</span>
                    <input
                      className="admin-list-filter-input"
                      type="datetime-local"
                      value={interviewForm.scheduledFor}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          scheduledFor: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter md:col-span-2">
                    <span className="admin-list-filter-label">Purpose</span>
                    <textarea
                      className="admin-list-filter-input min-h-[100px]"
                      value={interviewForm.purpose}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({ ...prev, purpose: event.target.value }))
                      }
                      required
                    />
                  </label>
                  <label className="admin-list-filter md:col-span-2">
                    <span className="admin-list-filter-label">Must Learn</span>
                    <textarea
                      className="admin-list-filter-input min-h-[100px]"
                      value={interviewForm.mustLearn}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({ ...prev, mustLearn: event.target.value }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter md:col-span-2">
                    <span className="admin-list-filter-label">Editor Brief</span>
                    <textarea
                      className="admin-list-filter-input min-h-[100px]"
                      value={interviewForm.editorBrief}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({ ...prev, editorBrief: event.target.value }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter md:col-span-2">
                    <span className="admin-list-filter-label">Known Context</span>
                    <textarea
                      className="admin-list-filter-input min-h-[100px]"
                      value={interviewForm.knownContext}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({ ...prev, knownContext: event.target.value }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter md:col-span-2">
                    <span className="admin-list-filter-label">Sensitivity Notes</span>
                    <textarea
                      className="admin-list-filter-input min-h-[100px]"
                      value={interviewForm.sensitivityNotes}
                      onChange={(event) =>
                        setInterviewForm((prev) => ({
                          ...prev,
                          sensitivityNotes: event.target.value,
                        }))
                      }
                    />
                  </label>
                  <label className="admin-list-filter md:col-span-2">
                    <span className="flex items-center gap-3 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={interviewForm.requiresTranslationSupport}
                        onChange={(event) =>
                          setInterviewForm((prev) => ({
                            ...prev,
                            requiresTranslationSupport: event.target.checked,
                          }))
                        }
                      />
                      Translation support likely needed
                    </span>
                  </label>
                  <div className="md:col-span-2 flex justify-end">
                    <button
                      type="submit"
                      className="page-header-action"
                      disabled={savingInterview}
                    >
                      {savingInterview
                        ? editingInterviewId
                          ? 'Saving...'
                          : 'Adding...'
                        : editingInterviewId
                          ? 'Save Interview Request'
                          : 'Add Interview Request'}
                    </button>
                  </div>
                </form>
              </section>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'sources' ? (
          <div className="space-y-4">
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Type</th>
                      <th className="admin-list-header-cell">Title</th>
                      <th className="admin-list-header-cell">Reliability</th>
                      <th className="admin-list-header-cell">Source</th>
                      <th className="admin-list-header-cell">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentRun.sources.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={5}>
                          No sources yet.
                        </td>
                      </tr>
                    ) : (
                      currentRun.sources.map((source: any) => (
                        <tr key={source.id} className="admin-list-row">
                          <td className="admin-list-cell">{source.sourceType}</td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[280px] truncate text-sm font-medium text-slate-900 md:max-w-[360px] lg:max-w-[440px]"
                              title={
                                source.title || source.note || source.contentText || 'Untitled source'
                              }
                            >
                              {source.title || source.note || source.contentText || 'Untitled source'}
                            </div>
                          </td>
                          <td className="admin-list-cell">{source.reliabilityTier}</td>
                          <td className="admin-list-cell">
                            {source.url ? (
                              <a
                                href={source.url}
                                target="_blank"
                                rel="noreferrer"
                                className="admin-list-link"
                              >
                                Link
                              </a>
                            ) : (
                              'Inline note'
                            )}
                          </td>
                          <td className="admin-list-cell">
                            {canManageSources ? (
                              <div className="flex min-w-[88px] items-center justify-end gap-2">
                                <button
                                  type="button"
                                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-400 bg-slate-100 text-slate-700 shadow-sm transition hover:border-slate-900 hover:bg-slate-200 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-50"
                                  onClick={() => populateSourceForm(source)}
                                  disabled={!canManageSources}
                                  aria-label={`Edit source ${source.title || source.id}`}
                                  title="Edit source"
                                >
                                  <EditIcon />
                                </button>
                                <button
                                  type="button"
                                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-300 bg-rose-50 text-rose-700 shadow-sm transition hover:border-rose-600 hover:bg-rose-100 hover:text-rose-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  onClick={() => handleDeleteSource(source.id)}
                                  disabled={!canManageSources || deletingSourceId === source.id}
                                  aria-label={`Delete source ${source.title || source.id}`}
                                  title="Delete source"
                                >
                                  <DeleteIcon />
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">View only</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {canManageSources ? (
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {editingSourceId ? 'Edit Source' : 'Add Source'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Track the source packet with notes, links, and reliability context.
                  </p>
                </div>
                {editingSourceId ? (
                  <button
                    type="button"
                    className="admin-list-cell-button"
                    onClick={resetSourceForm}
                  >
                    Cancel Edit
                  </button>
                ) : null}
              </div>
              <form className="grid gap-4 md:grid-cols-2" onSubmit={handleAddSource}>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Source Type</span>
                  <select
                    className="admin-list-cell-select"
                    value={sourceForm.sourceType}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, sourceType: event.target.value }))
                    }
                  >
                    {[
                      'STAFF_NOTE',
                      'USER_NOTE',
                      'OFFICIAL_URL',
                      'NEWS_ARTICLE',
                      'DOCUMENT',
                      'TRANSCRIPT_EXCERPT',
                    ].map((sourceType) => (
                      <option key={sourceType} value={sourceType}>
                        {sourceType}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Reliability</span>
                  <select
                    className="admin-list-cell-select"
                    value={sourceForm.reliabilityTier}
                    onChange={(event) =>
                      setSourceForm((prev) => ({
                        ...prev,
                        reliabilityTier: event.target.value,
                      }))
                    }
                  >
                    {['UNVERIFIED', 'LOW', 'MEDIUM', 'HIGH', 'PRIMARY'].map((tier) => (
                      <option key={tier} value={tier}>
                        {tier}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-list-filter md:col-span-2">
                  <span className="admin-list-filter-label">Title</span>
                  <input
                    className="admin-list-filter-input"
                    value={sourceForm.title}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, title: event.target.value }))
                    }
                  />
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Publisher</span>
                  <input
                    className="admin-list-filter-input"
                    value={sourceForm.publisher}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, publisher: event.target.value }))
                    }
                  />
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Author</span>
                  <input
                    className="admin-list-filter-input"
                    value={sourceForm.author}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, author: event.target.value }))
                    }
                  />
                </label>
                <label className="admin-list-filter md:col-span-2">
                  <span className="admin-list-filter-label">URL</span>
                  <input
                    className="admin-list-filter-input"
                    value={sourceForm.url}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, url: event.target.value }))
                    }
                    placeholder="example.com/story or https://example.com/story"
                  />
                </label>
                <label className="admin-list-filter md:col-span-2">
                  <span className="admin-list-filter-label">Excerpt</span>
                  <textarea
                    className="admin-list-filter-input min-h-[100px]"
                    value={sourceForm.excerpt}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, excerpt: event.target.value }))
                    }
                  />
                </label>
                <label className="admin-list-filter md:col-span-2">
                  <span className="admin-list-filter-label">Staff Note</span>
                  <textarea
                    className="admin-list-filter-input min-h-[100px]"
                    value={sourceForm.note}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, note: event.target.value }))
                    }
                  />
                </label>
                <label className="admin-list-filter md:col-span-2">
                  <span className="admin-list-filter-label">Content / Note</span>
                  <textarea
                    className="admin-list-filter-input min-h-[140px]"
                    value={sourceForm.contentText}
                    onChange={(event) =>
                      setSourceForm((prev) => ({ ...prev, contentText: event.target.value }))
                    }
                  />
                </label>
                <div className="md:col-span-2 flex justify-end">
                  <button
                    type="submit"
                    className="page-header-action"
                    disabled={savingSource}
                  >
                    {savingSource
                      ? editingSourceId
                        ? 'Saving...'
                        : 'Adding...'
                      : editingSourceId
                        ? 'Save Source'
                        : 'Add Source'}
                  </button>
                </div>
              </form>
            </section>
            ) : (
              <section className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                This role can view the source packet but cannot change sources.
              </section>
            )}
          </div>
        ) : null}

        {activeTab === 'blockers' ? (
          <div className="space-y-4">
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Code</th>
                      <th className="admin-list-header-cell">Message</th>
                      <th className="admin-list-header-cell">State</th>
                      <th className="admin-list-header-cell">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentRun.blockers.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={4}>
                          No blockers yet.
                        </td>
                      </tr>
                    ) : (
                      currentRun.blockers.map((blocker: any) => (
                        <tr key={blocker.id} className="admin-list-row">
                          <td className="admin-list-cell">{blocker.code}</td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[320px] truncate text-sm text-slate-700 md:max-w-[420px] lg:max-w-[520px]"
                              title={blocker.message}
                            >
                              {blocker.message}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            {blocker.isResolved ? 'Resolved' : 'Open'}
                          </td>
                          <td className="admin-list-cell">
                            {canEditRun ? (
                              <div className="flex min-w-[44px] items-center justify-end">
                                <button
                                  type="button"
                                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                    blocker.isResolved
                                      ? 'border-amber-300 bg-amber-50 text-amber-700 hover:border-amber-500 hover:bg-amber-100 hover:text-amber-800'
                                      : 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-600 hover:bg-emerald-100 hover:text-emerald-800'
                                  }`}
                                  onClick={() =>
                                    handleResolveBlocker(blocker.id, !blocker.isResolved)
                                  }
                                  disabled={!canEditRun}
                                  aria-label={blocker.isResolved ? 'Reopen blocker' : 'Resolve blocker'}
                                  title={blocker.isResolved ? 'Reopen blocker' : 'Resolve blocker'}
                                >
                                  {blocker.isResolved ? <ReopenIcon /> : <ResolveIcon />}
                                </button>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-500">View only</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {canEditRun ? (
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <form className="space-y-4" onSubmit={handleAddBlocker}>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Blocker Code</span>
                  <select
                    className="admin-list-cell-select"
                    value={blockerForm.code}
                    onChange={(event) =>
                      setBlockerForm((prev) => ({ ...prev, code: event.target.value }))
                    }
                  >
                    {BLOCKER_CODE_OPTIONS.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="admin-list-filter">
                  <span className="admin-list-filter-label">Message</span>
                  <textarea
                    className="admin-list-filter-input min-h-[140px]"
                    value={blockerForm.message}
                    onChange={(event) =>
                      setBlockerForm((prev) => ({ ...prev, message: event.target.value }))
                    }
                    placeholder="Describe the specific reporting gap or hold."
                  />
                </label>
                <div className="flex justify-end">
                  <button type="submit" className="page-header-action">
                    Add Blocker
                  </button>
                </div>
              </form>
            </section>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'analysis' ? (
          <div className="space-y-4">
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  className="page-header-action"
                  onClick={handleGenerateAnalysis}
                  disabled={!hasSources || isGeneratingAnalysis}
                >
                  {isGeneratingAnalysis ? 'Analyzing...' : 'Generate Analysis'}
                </button>
              </div>
              {!hasSources ? (
                <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  Add at least one source before generating Reporter Agent analysis.
                </div>
              ) : null}
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Analysis</th>
                      <th className="admin-list-header-cell">Headline</th>
                      <th className="admin-list-header-cell">Model</th>
                      <th className="admin-list-header-cell">Created</th>
                      <th className="admin-list-header-cell">Preview</th>
                      <th className="admin-list-header-cell">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {analysisDrafts.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={6}>
                          No Reporter Agent analysis yet.
                        </td>
                      </tr>
                    ) : (
                      analysisDrafts.map((draft: any, index: number) => (
                        <tr
                          key={draft.id}
                          className={`admin-list-row ${
                            selectedAnalysis?.id === draft.id ? 'bg-sky-50/70' : ''
                          }`}
                        >
                          <td className="admin-list-cell">
                            <span
                              className={`font-semibold ${
                                selectedAnalysis?.id === draft.id ? 'text-sky-900' : 'text-slate-900'
                              }`}
                            >
                              Analysis {analysisDrafts.length - index}
                            </span>
                          </td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[260px] truncate text-sm font-medium text-slate-900 md:max-w-[340px] lg:max-w-[420px]"
                              title={draft.headline || 'Reporter Agent Analysis'}
                            >
                              {draft.headline || 'Reporter Agent Analysis'}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            <div className="max-w-[180px] truncate text-sm text-slate-700">
                              {draft.modelProvider ? (
                                <span title={[draft.modelProvider, draft.modelName].filter(Boolean).join(' • ')}>
                                  {draft.modelProvider}
                                  {draft.modelName ? ` • ${draft.modelName}` : ''}
                                </span>
                              ) : (
                                <span className="text-slate-500">Fallback</span>
                              )}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            {draft.createdAt
                              ? new Date(draft.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : '—'}
                          </td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[260px] truncate text-sm text-slate-700 md:max-w-[340px] lg:max-w-[420px]"
                              title={draft.body}
                            >
                              {draft.body}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            <div className="flex min-w-[44px] items-center justify-end">
                              <button
                                type="button"
                                className={`inline-flex h-9 shrink-0 items-center justify-center rounded-full border px-3 text-xs font-semibold uppercase tracking-[0.12em] shadow-sm transition ${
                                  selectedAnalysis?.id === draft.id
                                    ? 'border-slate-700 bg-slate-900 text-white'
                                    : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`}
                                onClick={() => handleSelectAnalysis(draft.id)}
                                aria-label="View Reporter Agent analysis"
                                title="View Reporter Agent analysis"
                              >
                                View
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

          </div>
        ) : null}

        {activeTab === 'drafts' ? (
          <div className="space-y-4">
            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-4 flex justify-end">
                <button
                  type="button"
                  className="page-header-action"
                  onClick={handleGenerateDraft}
                  disabled={!canDraftNow || isGeneratingDraft}
                >
                  {isGeneratingDraft ? 'Generating...' : 'Generate Draft'}
                </button>
              </div>
              {!canGenerateDraft ? (
                <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                  This role can review drafts but cannot generate them.
                </div>
              ) : null}
              {canGenerateDraft && !canDraftNow ? (
                <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                  {draftGenerationBlockedReason}
                </div>
              ) : null}
              <div className="mb-4 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                `View` opens the selected reporter draft in a dialog. `Article` opens the linked article editor in `/local-life/submit`.
              </div>
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Draft</th>
                      <th className="admin-list-header-cell">Headline</th>
                      <th className="admin-list-header-cell">Type</th>
                      <th className="admin-list-header-cell">Status</th>
                      <th className="admin-list-header-cell">Model</th>
                      <th className="admin-list-header-cell">Created</th>
                      <th className="admin-list-header-cell">Preview</th>
                      <th className="admin-list-header-cell">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {articleDrafts.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={8}>
                          No reporter drafts yet.
                        </td>
                      </tr>
                    ) : (
                      articleDrafts.map((draft: any, index: number) => (
                        <tr
                          key={draft.id}
                          className={`admin-list-row ${
                            selectedDraft?.id === draft.id ? 'bg-sky-50/70' : ''
                          }`}
                        >
                          <td className="admin-list-cell">
                            <span
                              className={`font-semibold ${
                                selectedDraft?.id === draft.id ? 'text-sky-900' : 'text-slate-900'
                              }`}
                            >
                              Draft {articleDrafts.length - index}
                            </span>
                          </td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[260px] truncate text-sm font-medium text-slate-900 md:max-w-[340px] lg:max-w-[420px]"
                              title={draft.headline || 'Untitled draft'}
                            >
                              {draft.headline || 'Untitled draft'}
                            </div>
                          </td>
                          <td className="admin-list-cell">{draft.draftType}</td>
                          <td className="admin-list-cell">{draft.status}</td>
                          <td className="admin-list-cell">
                            <div className="max-w-[180px] truncate text-sm text-slate-700">
                              {draft.modelProvider ? (
                                <span title={[draft.modelProvider, draft.modelName].filter(Boolean).join(' • ')}>
                                  {draft.modelProvider}
                                  {draft.modelName ? ` • ${draft.modelName}` : ''}
                                </span>
                              ) : (
                                <span className="text-slate-500">Fallback</span>
                              )}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            {draft.createdAt
                              ? new Date(draft.createdAt).toLocaleString('en-US', {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                  hour: 'numeric',
                                  minute: '2-digit',
                                })
                              : '—'}
                          </td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[260px] truncate text-sm text-slate-700 md:max-w-[340px] lg:max-w-[420px]"
                              title={draft.body}
                            >
                              {draft.body}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            <div className="flex min-w-[148px] items-center justify-end gap-2">
                              <button
                                type="button"
                                className={`inline-flex h-9 shrink-0 items-center justify-center rounded-full border px-3 text-xs font-semibold uppercase tracking-[0.12em] shadow-sm transition ${
                                  selectedDraft?.id === draft.id
                                    ? 'border-slate-700 bg-slate-900 text-white'
                                    : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900'
                                }`}
                                onClick={() => handleSelectDraft(draft.id)}
                                aria-label="View reporter draft"
                                title="View reporter draft"
                              >
                                View
                              </button>
                              {currentRun.linkedArticle ? (
                                <Link
                                  href={`/local-life/submit?edit=${currentRun.linkedArticle.id}`}
                                  className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-700 shadow-sm transition hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                  aria-label="Open linked article"
                                  title="Open linked article"
                                >
                                  Article
                                </Link>
                              ) : canConvertDraft ? (
                                <button
                                  type="button"
                                  className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-sky-300 bg-sky-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-sky-700 shadow-sm transition hover:border-sky-600 hover:bg-sky-100 hover:text-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                                  onClick={() => handleConvertDraft(draft.id)}
                                  disabled={
                                    !canConvertDraft ||
                                    Boolean(currentRun.linkedArticle) ||
                                    isConvertingDraft === draft.id
                                  }
                                  aria-label="Convert draft to article"
                                  title="Convert to article"
                                >
                                  Convert
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            {currentRun.validationIssues?.length ? (
              <section className="admin-list rounded-3xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
                <div className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
                  Validation Issues
                </div>
                <div className="admin-list-table-wrap">
                  <table className="admin-list-table">
                    <thead className="admin-list-head">
                      <tr>
                        <th className="admin-list-header-cell">Severity</th>
                        <th className="admin-list-header-cell">Code</th>
                        <th className="admin-list-header-cell">Message</th>
                        <th className="admin-list-header-cell">Evidence</th>
                      </tr>
                    </thead>
                    <tbody>
                      {currentRun.validationIssues.map((issue: any) => (
                        <tr key={issue.id} className="admin-list-row">
                          <td className="admin-list-cell">{issue.severity}</td>
                          <td className="admin-list-cell">
                            <span className="font-mono text-xs text-slate-600">{issue.code}</span>
                          </td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[320px] truncate text-sm text-slate-700 md:max-w-[420px] lg:max-w-[520px]"
                              title={issue.message}
                            >
                              {issue.message}
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            {issue.evidenceSpan || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : null}
          </div>
        ) : null}

        {activeTab === 'agent' ? (
          <div className="space-y-4">
            <section className="rounded-3xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Agent Operations</h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Inspect reporter agent tasks, traces, and claims for this run, and run a deterministic internal triage pass.
                  </p>
                </div>
                {canEditRun ? (
                  <button
                    type="button"
                    className="page-header-action"
                    onClick={handleRunTriage}
                    disabled={isRunningTriage}
                  >
                    {isRunningTriage ? 'Running Triage...' : 'Run Triage'}
                  </button>
                ) : (
                  <span className="inline-flex h-9 items-center justify-center rounded-full border border-slate-300 bg-white px-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-500 shadow-sm">
                    View Only
                  </span>
                )}
              </div>
              {latestTriageTask || latestTriageTrace ? (
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-600">
                    <div className="font-semibold text-slate-900">Latest Triage Task</div>
                    <div className="mt-1">
                      {latestTriageTask
                        ? `${latestTriageTask.status} • ${formatDateTime(latestTriageTask.updatedAt)}`
                        : '—'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-600">
                    <div className="font-semibold text-slate-900">Latest Triage Summary</div>
                    <div className="mt-1 whitespace-pre-wrap break-words">
                      {latestTriageTrace?.parsedOutputJson?.summary || '—'}
                    </div>
                  </div>
                </div>
              ) : null}
            </section>

            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Agent Tasks</h3>
                <p className="text-xs text-slate-500">
                  Durable internal work items for this run.
                </p>
              </div>
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Task Type</th>
                      <th className="admin-list-header-cell">Status</th>
                      <th className="admin-list-header-cell">Attempts</th>
                      <th className="admin-list-header-cell">Scheduled</th>
                      <th className="admin-list-header-cell">Lifecycle</th>
                      <th className="admin-list-header-cell">Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agentTasks.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={6}>
                          No agent tasks yet.
                        </td>
                      </tr>
                    ) : (
                      agentTasks.map((task: any) => (
                        <tr
                          key={task.id}
                          className={`admin-list-row ${
                            task.status === 'FAILED'
                              ? 'bg-rose-50/60'
                              : task.status === 'BLOCKED'
                                ? 'bg-amber-50/60'
                                : ''
                          }`}
                        >
                          <td className="admin-list-cell">
                            <div className="text-sm font-medium text-slate-900">{task.taskType}</div>
                            <div className="text-xs text-slate-500">{task.scopeKey || '—'}</div>
                          </td>
                          <td className="admin-list-cell">{task.status}</td>
                          <td className="admin-list-cell">
                            {task.attempts} / {task.maxAttempts}
                          </td>
                          <td className="admin-list-cell">{formatDateTime(task.scheduledFor)}</td>
                          <td className="admin-list-cell">
                            <div className="space-y-1 text-xs text-slate-600">
                              <div>Started: {formatDateTime(task.startedAt)}</div>
                              <div>Completed: {formatDateTime(task.completedAt)}</div>
                              <div>Failed: {formatDateTime(task.failedAt)}</div>
                              <div>Cancelled: {formatDateTime(task.cancelledAt)}</div>
                            </div>
                          </td>
                          <td className="admin-list-cell">
                            <div
                              className="max-w-[260px] truncate text-sm text-slate-700 md:max-w-[340px]"
                              title={task.errorMessage || ''}
                            >
                              {task.errorMessage || '—'}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Agent Traces</h3>
                <p className="text-xs text-slate-500">
                  Model-assisted execution metadata and debug detail for trusted internal review.
                </p>
              </div>
              <div className="space-y-3">
                {agentTraces.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
                    No agent traces yet.
                  </div>
                ) : (
                  agentTraces.map((trace: any) => (
                    <details
                      key={trace.id}
                      className={`rounded-2xl border px-4 py-3 ${
                        trace.wasSuccessful === false
                          ? 'border-rose-200 bg-rose-50'
                          : 'border-slate-200 bg-slate-50'
                      }`}
                    >
                      <summary className="cursor-pointer list-none">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="text-sm font-semibold text-slate-900">
                              {trace.traceType}
                            </div>
                            <div className="mt-1 text-xs text-slate-500">
                              {[
                                trace.provider,
                                trace.modelName,
                                trace.inputSnapshotJson?.routing?.reasoningEffort
                                  ? `${trace.inputSnapshotJson.routing.reasoningEffort} reasoning`
                                  : null,
                                trace.promptKey,
                              ]
                                .filter(Boolean)
                                .join(' • ') || 'Internal trace'}
                            </div>
                          </div>
                          <div className="text-right text-xs text-slate-500">
                            <div>
                              {trace.wasSuccessful === false ? 'Failed' : 'Successful'}
                            </div>
                            <div>{formatDateTime(trace.createdAt)}</div>
                          </div>
                        </div>
                      </summary>
                      <div className="mt-4 grid gap-3 md:grid-cols-2">
                        <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-600">
                          <div>Prompt Version: {trace.promptVersion || '—'}</div>
                          <div>Prompt Hash: {trace.promptHash || '—'}</div>
                          <div>Input Hash: {trace.inputHash || '—'}</div>
                          <div>Latency: {trace.latencyMs ?? '—'} ms</div>
                          <div>Token Estimate: {trace.tokenEstimate ?? '—'}</div>
                          <div>Task Link: {trace.reporterAgentTaskId || '—'}</div>
                          <div>
                            Routing Policy:{' '}
                            {trace.inputSnapshotJson?.routing?.policyVersion || '—'}
                          </div>
                          <div>
                            Routed Task: {trace.inputSnapshotJson?.routing?.task || '—'}
                          </div>
                          <div>
                            Evidence Risk: {trace.inputSnapshotJson?.routing?.riskLevel || '—'}
                          </div>
                        </div>
                        <div className="rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-600">
                          <div className="font-semibold text-slate-900">Routing / Error</div>
                          <div className="mt-1 whitespace-pre-wrap break-words">
                            {trace.inputSnapshotJson?.routing?.reason || 'No model route recorded.'}
                          </div>
                          <div className="mt-1 whitespace-pre-wrap break-words">
                            {trace.errorMessage || '—'}
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 space-y-3">
                        <div>
                          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                            Parsed Output
                          </div>
                          <pre className="overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-700">
                            {formatJsonValue(trace.parsedOutputJson)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                            Validation
                          </div>
                          <pre className="overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-700">
                            {formatJsonValue(trace.validationJson)}
                          </pre>
                        </div>
                        <div>
                          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                            Input Snapshot
                          </div>
                          <pre className="overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-700">
                            {formatJsonValue(trace.inputSnapshotJson)}
                          </pre>
                        </div>
                        {trace.rawOutputText ? (
                          <div>
                            <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                              Raw Output
                            </div>
                            <pre className="overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 py-3 text-xs text-slate-700">
                              {trace.rawOutputText}
                            </pre>
                          </div>
                        ) : null}
                      </div>
                    </details>
                  ))
                )}
              </div>
            </section>

            <section className="admin-list rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3">
                <h3 className="text-sm font-semibold text-slate-900">Claims</h3>
                <p className="text-xs text-slate-500">
                  Run-level editorial claims and verification state.
                </p>
              </div>
              <div className="mb-4 grid gap-3 md:grid-cols-4">
                <button
                  type="button"
                  onClick={() => handleClaimFilterChange('actionable')}
                  className={`rounded-2xl border px-3 py-3 text-left transition ${
                    claimFilter === 'actionable'
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Actionable
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">
                    {claimSummary.actionable}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Needs review, corroboration, or follow-up.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleClaimFilterChange('supported')}
                  className={`rounded-2xl border px-3 py-3 text-left transition ${
                    claimFilter === 'supported'
                      ? 'border-emerald-300 bg-emerald-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Supported
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">
                    {claimSummary.supported}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Stronger source-backed claims.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleClaimFilterChange('follow-up')}
                  className={`rounded-2xl border px-3 py-3 text-left transition ${
                    claimFilter === 'follow-up'
                      ? 'border-sky-300 bg-sky-50'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    Follow-Up
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">
                    {claimSummary.followUp}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    Explicit reporting gaps to resolve.
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleClaimFilterChange('all')}
                  className={`rounded-2xl border px-3 py-3 text-left transition ${
                    claimFilter === 'all'
                      ? 'border-slate-400 bg-slate-100'
                      : 'border-slate-200 bg-slate-50'
                  }`}
                >
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                    All Claims
                  </div>
                  <div className="mt-2 text-sm font-semibold text-slate-900">{claims.length}</div>
                  <div className="mt-1 text-xs text-slate-500">
                    Full claim ledger for this run.
                  </div>
                </button>
              </div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <div>
                  Showing{' '}
                  <span className="font-semibold text-slate-700">{filteredClaims.length}</span>{' '}
                  of <span className="font-semibold text-slate-700">{claims.length}</span> claims.
                </div>
                <div>
                  Filter: <span className="font-semibold text-slate-700">{formatClaimFilterLabel(claimFilter)}</span>
                </div>
              </div>
              <div className="admin-list-table-wrap">
                <table className="admin-list-table">
                  <thead className="admin-list-head">
                    <tr>
                      <th className="admin-list-header-cell">Claim</th>
                      <th className="admin-list-header-cell">Type</th>
                      <th className="admin-list-header-cell">Source</th>
                      <th className="admin-list-header-cell">Confidence</th>
                      <th className="admin-list-header-cell">Verification</th>
                      <th className="admin-list-header-cell">Created By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredClaims.length === 0 ? (
                      <tr className="admin-list-row">
                        <td className="admin-list-empty" colSpan={6}>
                          {claims.length === 0
                            ? 'No claims yet.'
                            : 'No claims match the current filter.'}
                        </td>
                      </tr>
                    ) : (
                      filteredClaims.map((claim: any) => {
                        const attentionTone =
                          claim.verificationStatus === 'SUPPORTED'
                            ? ''
                            : claim.verificationStatus === 'REJECTED' ||
                                claim.verificationStatus === 'DISPUTED'
                              ? 'bg-rose-50/60'
                              : 'bg-amber-50/60';

                        return (
                          <tr key={claim.id} className={`admin-list-row ${attentionTone}`}>
                            <td className="admin-list-cell">
                              <div
                                className="max-w-[280px] truncate text-sm font-medium text-slate-900 md:max-w-[360px] lg:max-w-[460px]"
                                title={claim.claimText}
                              >
                                {claim.claimText}
                              </div>
                              {claim.sourceExcerpt ? (
                                <div
                                  className="mt-1 max-w-[280px] truncate text-xs text-slate-500 md:max-w-[360px] lg:max-w-[460px]"
                                  title={claim.sourceExcerpt}
                                >
                                  {claim.sourceExcerpt}
                                </div>
                              ) : null}
                              {claim.claimType === 'FOLLOW_UP_REQUIREMENT' ? (
                                <div className="mt-2 inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-800">
                                  Follow-up required
                                </div>
                              ) : null}
                            </td>
                            <td className="admin-list-cell">
                              {formatClaimTypeLabel(claim.claimType)}
                            </td>
                            <td className="admin-list-cell">
                              {claim.reporterSource ? (
                                <div className="space-y-1">
                                  <div className="text-sm text-slate-900">
                                    {claim.reporterSource.title || claim.reporterSource.sourceType}
                                  </div>
                                  <div className="text-xs text-slate-500">
                                    {claim.reporterSource.publisher || claim.reporterSource.sourceType}
                                  </div>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="admin-list-cell">{claim.confidence}</td>
                            <td className="admin-list-cell">
                              {canEditRun ? (
                                <label className="flex flex-col gap-1 text-xs text-slate-500">
                                  <span className="sr-only">Verification status</span>
                                  <select
                                    className="rounded-xl border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 shadow-sm"
                                    value={claim.verificationStatus}
                                    onChange={(event) =>
                                      handleClaimVerificationStatusChange(
                                        claim.id,
                                        event.target.value
                                      )
                                    }
                                    disabled={updatingClaimId === claim.id}
                                  >
                                    {CLAIM_VERIFICATION_STATUS_OPTIONS.map((status) => (
                                      <option key={status} value={status}>
                                        {status}
                                      </option>
                                    ))}
                                  </select>
                                  {updatingClaimId === claim.id ? 'Saving…' : 'Internal only'}
                                </label>
                              ) : (
                                formatVerificationStatusLabel(claim.verificationStatus)
                              )}
                            </td>
                            <td className="admin-list-cell">
                              <div>{claim.createdBy}</div>
                              <div className="text-xs text-slate-500">
                                {claim.createdByUser
                                  ? `${claim.createdByUser.firstName} ${claim.createdByUser.lastName}`
                                  : 'System'}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        ) : null}
      </div>

      {previewDialog && dialogDraft ? (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/70 px-4 py-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby={previewDialogTitleId}
          onClick={() => setPreviewDialog(null)}
        >
          <div
            ref={previewDialogRef}
            className="max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
            tabIndex={-1}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  {dialogLabel ? (
                    <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-sky-800">
                      {dialogLabel}
                    </span>
                  ) : null}
                  <h2
                    id={previewDialogTitleId}
                    className="text-base font-semibold text-slate-900"
                  >
                    {dialogDraft.headline ||
                      (previewDialog.kind === 'analysis'
                        ? 'Reporter Agent Analysis'
                        : 'Untitled draft')}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {previewDialog.kind === 'draft'
                    ? `${dialogDraft.draftType} • ${dialogDraft.status}`
                    : 'SOURCE_PACKET_SUMMARY'}
                  {dialogDraft.modelProvider
                    ? ` • ${dialogDraft.modelProvider}${dialogDraft.modelName ? ` • ${dialogDraft.modelName}` : ''}`
                    : ' • Fallback'}
                </p>
              </div>
              <button
                ref={previewDialogCloseRef}
                type="button"
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-50 px-3 text-xs font-semibold uppercase tracking-[0.12em] text-slate-700 shadow-sm transition hover:border-slate-600 hover:bg-slate-100 hover:text-slate-900"
                onClick={() => setPreviewDialog(null)}
              >
                Close
              </button>
            </div>

            <div className="max-h-[calc(90vh-86px)] overflow-y-auto px-5 py-5">
              {dialogDraft.createdAt ? (
                <div className="mb-4 text-xs text-slate-500">
                  {new Date(dialogDraft.createdAt).toLocaleString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </div>
              ) : null}
              {dialogDraft.dek ? (
                <p className="mb-4 text-sm font-medium text-slate-700">{dialogDraft.dek}</p>
              ) : null}
              <div className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-700">
                {dialogDraft.body}
              </div>
              {dialogDraft.generationNotes ? (
                <p className="mt-3 text-xs text-slate-500">{dialogDraft.generationNotes}</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {deleteInterviewDialog ? (
        <ConfirmDialog
          title="Delete interview request"
          description={`Delete the interview request for ${deleteInterviewDialog.intervieweeName}? This also removes any linked browser-session transcript data.`}
          confirmLabel="Delete interview"
          isSubmitting={deletingInterviewId === deleteInterviewDialog.id}
          onCancel={() => {
            if (!deletingInterviewId) {
              setDeleteInterviewDialog(null);
            }
          }}
          onConfirm={() => handleDeleteInterview(deleteInterviewDialog.id)}
        />
      ) : null}
    </div>
  );
}
