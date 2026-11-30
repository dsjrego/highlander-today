-- Fixed, tenant-scoped SELECT inventory. Caller must enforce a read-only transaction.
WITH tenant AS (SELECT id FROM communities WHERE slug='highlander-today'),
sources AS (SELECT s.* FROM reporter_monitored_sources s JOIN tenant t ON t.id=s."communityId"),
runs AS (SELECT r.* FROM reporter_runs r JOIN tenant t ON t.id=r."communityId"),
candidates AS (SELECT c.* FROM reporter_story_candidates c JOIN tenant t ON t.id=c."communityId"),
goals AS (SELECT g.* FROM reporter_daily_coverage_goals g JOIN tenant t ON t.id=g."communityId"),
decisions AS (SELECT d.* FROM reporter_daily_coverage_decisions d JOIN goals g ON g.id=d."reporterDailyCoverageGoalId"),
drafts AS (SELECT d.* FROM reporter_drafts d JOIN runs r ON r.id=d."reporterRunId"),
fetches AS (SELECT f.* FROM reporter_source_fetches f JOIN sources s ON s.id=f."monitoredSourceId"),
items AS (SELECT i.* FROM reporter_source_ingestion_items i JOIN sources s ON s.id=i."monitoredSourceId")
SELECT json_build_object(
'checkedAt',now(),'database',current_database(),'readOnly',current_setting('transaction_read_only'),'tenantCount',(SELECT count(*) FROM tenant),
'sources',(SELECT coalesce(json_agg(x ORDER BY x.label),'[]'::json) FROM (
 SELECT s.id,s."placeId",(SELECT "displayName" FROM places WHERE id=s."placeId") AS "placeName",s.label,s.url,s.publisher,s."sourceType",s."sourceFormat",s."executionLane",s."coverageScope",s.status,s."fetchFrequencyMinutes",s."lastFetchedAt",s."lastSuccessfulAt",s."lastChangedAt",s."lastErrorAt",s."lastErrorMessage",s."lastHttpStatus",s."createdAt",
 (SELECT json_agg(z) FROM (SELECT f.status,f."startedAt",f."httpStatus",f."itemCount",f."newItemCount",f."changedItemCount",f."errorMessage" FROM fetches f WHERE f."monitoredSourceId"=s.id ORDER BY f."startedAt" DESC LIMIT 3) z) AS "latestFetches",
 (SELECT json_build_object('total',count(*),'last30Days',count(*) FILTER(WHERE "startedAt">now()-interval '30 days'),'failures30Days',count(*) FILTER(WHERE "startedAt">now()-interval '30 days' AND status='FAILED'),'newItems30Days',coalesce(sum("newItemCount") FILTER(WHERE "startedAt">now()-interval '30 days'),0)) FROM fetches f WHERE f."monitoredSourceId"=s.id) AS "fetchCounts",
 (SELECT json_build_object('total',count(*),'firstSeen30Days',count(*) FILTER(WHERE "firstSeenAt">now()-interval '30 days'),'published7Days',count(*) FILTER(WHERE "publishedAt">now()-interval '7 days'),'latestPublishedAt',max("publishedAt"),'latestSeenAt',max("lastSeenAt"),'missingDates',count(*) FILTER(WHERE "publishedAt" IS NULL),'shortContent',count(*) FILTER(WHERE length(coalesce("contentText",''))<200)) FROM items i WHERE i."monitoredSourceId"=s.id) AS "ingestionCounts",
 (SELECT json_agg(z) FROM (SELECT i.title,i."canonicalUrl",i."publishedAt",i."lastSeenAt",length(i."contentText") AS "contentLength",left(i.excerpt,350) AS excerpt FROM items i WHERE i."monitoredSourceId"=s.id ORDER BY i."lastSeenAt" DESC LIMIT 2) z) AS "sampleItems"
 FROM sources s) x),
'goals',(SELECT coalesce(json_agg(to_jsonb(g)-'communityId'),'[]'::json) FROM goals g),
'fetchTotals',(SELECT json_build_object('all',count(*),'last30Days',count(*) FILTER(WHERE "startedAt">now()-interval '30 days'),'latest',max("startedAt")) FROM fetches),
'candidateSummary',(SELECT json_agg(x) FROM (SELECT "isActive","signalLevel","candidateType",count(*),max("latestSourceAt") AS "latestSourceAt",count(*) FILTER(WHERE "latestSourceAt">now()-interval '36 hours') AS "fresh36Hours" FROM candidates GROUP BY "isActive","signalLevel","candidateType") x),
'candidateSamples',(SELECT json_agg(x) FROM (SELECT id,"placeId",(SELECT "displayName" FROM places WHERE id=candidates."placeId") AS "placeName",title,summary,"signalLevel","candidateType","coverageScopes",score,reasons,"sourceCount","itemCount","latestSourceAt","linkedReporterRunId" FROM candidates WHERE "isActive" ORDER BY "latestSourceAt" DESC,score DESC LIMIT 12) x),
'decisions',(SELECT json_agg(x) FROM (SELECT "decisionDate","createdAt","updatedAt",outcome,summary,reasons,"selectedScore","selectedReadiness","analysisStatus","analysisSummary","analysisHasCriticalIssues","articleStatus","articleSummary","articleHasCriticalIssues",(SELECT count(*) FROM reporter_daily_coverage_items i WHERE i."reporterDailyCoverageDecisionId"=d.id) AS "itemCount",(SELECT count(*) FROM reporter_daily_coverage_items i WHERE i."reporterDailyCoverageDecisionId"=d.id AND i.status='READY_FOR_EDITOR') AS "readyForEditorCount" FROM decisions d ORDER BY "decisionDate" DESC LIMIT 30) x),
'runSummary',(SELECT json_agg(x) FROM (SELECT status,count(*),max("updatedAt") AS latest,count(*) FILTER(WHERE "linkedArticleId" IS NOT NULL) AS converted FROM runs GROUP BY status) x),
'draftSummary',(SELECT json_agg(x) FROM (SELECT "draftType",status,count(*),max("createdAt") AS latest FROM drafts GROUP BY "draftType",status) x),
'draftSamples',(SELECT json_agg(x) FROM (SELECT d.id,d."reporterRunId",d.headline,d."draftType",d.status,d."createdAt",d."modelProvider",d."modelName",length(d.body) AS "bodyLength",left(d.body,1000) AS "bodyPreview",(SELECT count(*) FROM reporter_validation_issues v WHERE v."reporterDraftId"=d.id AND NOT v."isResolved" AND v.severity='CRITICAL') AS "unresolvedCriticalIssues" FROM drafts d ORDER BY d."createdAt" DESC LIMIT 10) x),
'articleSummary',(SELECT json_agg(x) FROM (SELECT a.status,count(*),max(a."publishedAt") AS "latestPublishedAt",max(a."createdAt") AS "latestCreatedAt",count(*) FILTER(WHERE EXISTS(SELECT 1 FROM runs r WHERE r."linkedArticleId"=a.id)) AS "reporterLinked" FROM articles a JOIN tenant t ON t.id=a."communityId" GROUP BY a.status) x),
'validationSummary',(SELECT json_agg(x) FROM (SELECT v.code,v.severity,v."isResolved",count(*) FROM reporter_validation_issues v JOIN runs r ON r.id=v."reporterRunId" GROUP BY v.code,v.severity,v."isResolved") x)
);
