-- Tenant row-level security (owner decision 2026-11-30).
--
-- Every table that stores a "communityId" gets a policy that limits reads and writes to the
-- community named by the transaction setting app.current_community_id. The application sets that
-- value for each query (src/lib/tenant-scope.ts).
--
-- When the setting is absent or empty (migrations, scripts, platform super-admin tools) the policy
-- allows every row, so this migration changes no behavior for work that does not name a tenant.
-- FORCE makes the policies apply to the table owner too, which is the role the app connects as.
-- Superuser roles always bypass row-level security.
--
-- Not covered here (decided 2026-11-30): tenant_domains and user_community_memberships, which are
-- read across communities to route requests and build sign-in sessions, and child tables that
-- inherit their tenant through a parent row (comments, images, etc.).

CREATE OR REPLACE FUNCTION app_current_community_id() RETURNS uuid
  LANGUAGE sql STABLE
  AS $$ SELECT NULLIF(current_setting('app.current_community_id', true), '')::uuid $$;

ALTER TABLE "tenant_coverage_areas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "tenant_coverage_areas" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "tenant_coverage_areas"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "organizations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organizations" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "organizations"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "organization_form_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "organization_form_submissions" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "organization_form_submissions"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "articles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "articles" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "articles"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "reporter_runs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reporter_runs" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "reporter_runs"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "reporter_monitored_sources" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reporter_monitored_sources" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "reporter_monitored_sources"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "reporter_story_candidates" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reporter_story_candidates" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "reporter_story_candidates"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "reporter_daily_coverage_goals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "reporter_daily_coverage_goals" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "reporter_daily_coverage_goals"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "recipes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "recipes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "recipes"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "memorial_people" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memorial_people" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memorial_people"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "memorial_pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memorial_pages" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memorial_pages"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "memorial_submissions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memorial_submissions" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memorial_submissions"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "memorial_memories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memorial_memories" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memorial_memories"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "memorial_photos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memorial_photos" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memorial_photos"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "memorial_audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memorial_audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memorial_audit_logs"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "events" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "events"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "event_series" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "event_series" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "event_series"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "locations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "locations" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "locations"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "help_wanted_posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "help_wanted_posts" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "help_wanted_posts"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "roadmap_ideas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "roadmap_ideas" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "roadmap_ideas"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "roadmap_ranking_ballots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "roadmap_ranking_ballots" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "roadmap_ranking_ballots"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "domain_influence_weights" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domain_influence_weights" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "domain_influence_weights"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "stores" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stores" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "stores"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "marketplace_listings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "marketplace_listings" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "marketplace_listings"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "homepage_boxes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "homepage_boxes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "homepage_boxes"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "homepage_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "homepage_sections" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "homepage_sections"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "site_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "site_settings"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "content_metrics_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_metrics_daily" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "content_metrics_daily"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "category_metrics_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "category_metrics_daily" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "category_metrics_daily"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "homepage_slot_metrics_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "homepage_slot_metrics_daily" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "homepage_slot_metrics_daily"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "analytics_traffic_daily" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_traffic_daily" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "analytics_traffic_daily"
  USING (app_current_community_id() IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" = app_current_community_id());

-- Rows with no community are shared across every tenant on these tables.
ALTER TABLE "categories" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "categories" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "categories"
  USING (app_current_community_id() IS NULL OR "communityId" IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "analytics_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "analytics_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "analytics_events"
  USING (app_current_community_id() IS NULL OR "communityId" IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" IS NULL OR "communityId" = app_current_community_id());
ALTER TABLE "content_reactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "content_reactions" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "content_reactions"
  USING (app_current_community_id() IS NULL OR "communityId" IS NULL OR "communityId" = app_current_community_id())
  WITH CHECK (app_current_community_id() IS NULL OR "communityId" IS NULL OR "communityId" = app_current_community_id());
