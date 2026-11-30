# Reporter User Manual

> **Catalog status:** reference. **Role:** manual. **Organization review:** 2026-10-11.
> Original implementation/date statements below are retained source history; current deployment and verification evidence lives in [PROJECT-STATUS.md](../../../PROJECT-STATUS.md).

## Purpose

This guide explains the live Highlander Today Reporter system in plain language.

It is written for people using the product, not for developers.

Use this manual if you need to understand:

- how someone submits a story tip
- how staff manage a reporter run
- how the guided interview system works
- how draft generation works
- how the monitored-source system works

## What The Reporter System Is

The Reporter system is Highlander Today’s internal newsroom workflow for turning story ideas, tips, interviews, and source material into reviewable reporting work.

It is not an automatic publishing tool.

Important rule:

- the system can help organize material, summarize material, and draft from supplied material
- a human still reviews the result before anything becomes a published article

## Who This Manual Is For

This system has four main user groups.

### 1. Public tip submitters

People who want to suggest a story, issue, event, or local concern.

Main page:

- `/report-a-story`

### 2. Internal newsroom users

Contributors, staff writers, editors, admins, and super admins who review and manage reporter work.

Main pages:

- `/admin/reporter`
- `/admin/reporter/[id]`

### 3. Interview participants

A person invited by staff to answer guided interview questions in the browser.

Main page:

- `/interviews/[id]`

### 4. Source monitor operators

Internal staff using the source-monitoring tool to track recurring public-interest sources.

Main page:

- `/admin/reporter/sources`

## Quick Start

The simplified interface is deployed as `7597aa0` on 2026-10-12; deployment evidence is in [current status](../../../PROJECT-STATUS.md).

1. In **Candidates**, choose a reporter to save the assignment automatically. You remain on Candidates; the row then offers **View assigned story**. To start your own story, open **Assigned Stories → New Story** and enter its topic, reporter, source notes and links.
2. In **Assigned Stories**, click **Prepare Draft**. If something is missing, the row explains what needs attention. You do not need to move the story through statuses manually.
3. In **Editor Ready**, click **Review & Publish**. Edit the headline and story, choose a category, check original sources and review notes, then click **Publish**. **Save** saves work without publishing. Only an editor can save the editorial article or publish it.

Morning Reporter Desk stays above the four tabs. Interviews holds interview work and completed notes requiring review. Advanced reporting details remain available when a specific issue needs resolution; separate analysis and conversion screens are not required for the ordinary workflow. The system never publishes automatically.

### Removing stories from Editor Ready — deployed 2026-10-12

Choose **Archive** beside **Review & Publish** to remove an unwanted story from Editor Ready. The story’s drafts, sources and saved article are retained; archiving does not publish or delete the article. Only users with Reporter editing permission see this action. If archiving fails, the story stays in the queue and an error appears beside the action. This queue action is deployed in release 6a09751.

Assigned Stories also offers **Archive** beside **Prepare Draft** (deployed release `a8f9f2d`, 2026-10-14). Archived assignments leave the default **All active statuses** view and its story count; select **Archived** in the Status filter to find them and open **View story** to inspect retained reporting material. Editing permission is required. Deployment and verification are tracked in [current status](../../../PROJECT-STATUS.md).

### Article images — release 2026-10-12

In Review & Publish, attach a **Featured image** (JPG, PNG or WebP up to 5MB) and optionally add a caption/photo credit. It appears above the published article and in previews. Remove the image with the preview’s remove button. Use the Story toolbar’s image button for additional images inside the article. Choose Save to retain image changes or Publish to publish them with the story. Re-Run retains the featured image/caption; it replaces Story text, including inline images. Upload failure leaves current attachments/text available. Image release cd3040d is deployed. Exact-release browser and live health/access checks passed.

### Generated editorial hero images

Style update (2026-10-16, release `f60522f`, deployed): owner requests photorealistic hero images. Prompt `photorealistic-editorial-v2` requests natural lighting, lifelike textures and photographic detail, using representative objects, still lifes or generic landscapes. It excludes recognizable people, specific locations and reconstructed reported events. Existing saved images/captions remain unchanged; regenerate and select an image to use the new style. Node 22.23.2 verification: 34 hero-image provider/route unit tests, repository typecheck and scoped ESLint pass. Exact release passed375 units, lint/typecheck/build and the isolated PostgreSQL/Chromium image workflow. Production deployment/CI and live health/access/alias checks pass; see [release evidence](../../operations/VERCEL.md#photorealistic-reporter-hero-image-release--2026-10-16). Live inference/image quality and production R2 writes remain untested. Initial standards check flagged the status entrypoint word limit; hero-image entries consolidated without removing release evidence. Initial implementation standards and scoped diff whitespace passed; concurrent unrelated status additions later exceeded the status word cap, tracked in release evidence.

In **Review & Publish → Article image**, editors can choose **Generate hero image**. Generation uses the current edited headline and story to create a photorealistic representative AI image, without reconstructing reported people, places or events. Review its relevance and any misleading details, then choose **Use this image**, **Regenerate hero image**, or **Discard generated image**. Generating a candidate does not replace the selected image. Choosing it copies the fixed disclosure “AI-generated photorealistic image; not a photograph of a reported event.” into the editable **Caption / photo credit** field. **Save** retains it in the ordinary article draft, and **Publish** remains an explicit editor action. A nonempty saved caption appears beneath the article hero image; editors can change or clear it before saving/publishing (confirmed by static inspection of selection, editorial persistence and article rendering on 2026-10-13). Failure preserves current text, selected artwork and any earlier candidate. Re-Run retains the selected image/caption and clears the unselected candidate when the new draft arrives. Uploading a replacement clears the previous credit so an AI caption is not assigned to an uploaded photograph.

Server requirements: existing `OPENAI_API_KEY`; optional `REPORTER_IMAGE_MODEL` (default `gpt-image-2.5-flare`). This separate image API does not change Luna/medium text reporting. One medium-quality landscape image is requested per click, with a 150-second provider timeout, bounded 8MB response and 5MB decoded image limit, no automatic paid retries, and existing WebP processing. Production requires the same configured R2 storage as article uploads before inference; development stores files under `public/uploads/article/reporter/<community>/<run>/`. Generation checks editor permissions, tenant ownership, current draft and unpublished/unarchived state; it permits ten requests per editor/community/hour and one concurrent request per run per server process. Shared/distributed limits remain a broader gap. Generation metadata (model, prompt version/hash, draft, URL, latency) is activity-logged without credentials or image bytes. Generated candidates are uploaded assets; discard/reload does not delete their stored files, consistent with the existing upload lifecycle. No schema migration is required. Release 726e438 is deployed READY at highlander.today; CI/live health/access checks passed. Authenticated production generation and R2 writes remain unverified; see the [release evidence](../../operations/VERCEL.md#reporter-hero-image-release--2026-10-13).

Final local verification (2026-10-13): all 356 unit tests, lint, typecheck, standards, production build and all 11 Reporter browser cases passed. Final browser checks include keyboard focus after selection/discard, real database Save/reload/Publish, mocked generation/failure/regeneration/discard, desktop/mobile screenshots and an axe scan. A Prisma test mock typing mismatch and overlong handoff were corrected. Build verification uses explicit production NODE_ENV after the initial environment-contaminated failure (see [testing runbook](../../operations/testing.md)). API contract: [official OpenAI Images reference](https://developers.openai.com/api/reference/resources/images/methods/generate), fetched on this date. Mock-provider tests verify requests/failure handling, not image-model quality.

Read-only provider availability check (2026-10-13): the existing local OpenAI key received HTTP 200 from the model lookup for `gpt-image-2.5-flare`. This verifies current model access only; it does not establish production configuration or generated-image quality.

Live provider smoke (2026-10-13): one medium-quality landscape generation succeeded through `generateReporterHeroImage` using a general farm-costs explanatory fixture (no real person/event). It completed in 14.3 seconds, normalized to WebP and stored under local `public/uploads/article/reporter/editorial-test/hero-image-smoke/`. Visual inspection confirmed illustrated farm inputs/crops and a balance-scale metaphor, with no people, lettering or recreated reported incident. This verifies one sample and local provider/processing/filesystem integration, not production R2 or publication. Receipt: `/tmp/highlander-hero-smoke.json` (no credentials/image bytes).

Desktop (1280px) and mobile (390px) screenshots were inspected: generated-image review, disclosure and selection controls render without horizontal overflow; existing page/sidebar composition is retained. The browser image is a placeholder fixture; image-model quality evidence is the separate live smoke above. Logs: `/tmp/highlander-hero-build.log` and `/tmp/highlander-hero-browser.log`; disposable verification copy pointer: `/tmp/highlander-hero-verify-path`. Production data and the primary dev build were not used for browser testing.

### Review actions — release 2026-10-12

The action order is **Cancel → Re-Run → Save → Publish**. Cancel returns to Reporter. Re-Run retrieves fresh evidence and runs the current reporting/writing process again, then shows the new draft and sources for review. It replaces unsaved editor text; earlier generated drafts and the saved article are retained. The saved article changes only when you choose Save or Publish. If reporting fails, current editor text remains available. Publication always requires a separate human action. Release 5d51299 is deployed; exact-release browser checks and live health/access checks passed.

### Automatic reporting before drafting — deployed 2026-10-12

**Prepare Draft** now retrieves public story bodies, follows relevant evidence links, searches for primary or independent confirmation, and checks the central claims against the retrieved passages. A headline or RSS teaser is a lead, not a completed source packet. Search receives public document context; private intake, editor and interview notes stay out of public search.

When the evidence supports a useful shorter story, Reporter proposes a supported headline and records omitted assertions in internal review notes. If the main event or essential claim remains unsupported after bounded follow-up, it returns a specific reporting obstacle without creating a placeholder article. Publication rejects copy that describes the reporter’s own incomplete verification; editors can still save and correct unpublished work.

Current limits: eight public documents, one follow-up search, and a 150-second research budget per preparation; recent unchanged evidence checks can be reused for one hour. Direct retrieval supports HTML/plain text. PDFs, interactive-only data, authenticated sources and interviews requiring contact need additional capabilities. GPT-6 Luna/medium remains the OpenAI policy. Research release 31b76de is deployed; consult [current status](../../../PROJECT-STATUS.md) and [trial evidence](../../reviews/2026-10-11-news-source-audit.md#incomplete-reporting-in-unpublished-measles-draft--2026-10-12) for verification and deployment state.

## Part 1: Public Story Tips

### Where story tips are submitted

Public users submit tips through:

- `/report-a-story`

### What the form asks for

The public form asks for:

- `Topic`
- `Who Is Involved`
- `What Happened`
- `Where Did It Happen`
- `When Did It Happen`
- `Why It Matters`
- `Supporting Links`
- `Additional Notes`
- `Your Name`
- `Email`
- `Phone`

### What makes a good submission

Good submissions are concrete.

Helpful details:

- what happened
- who is involved
- where it happened
- when it happened
- why local readers should care
- links or records if available

Less helpful submissions:

- vague complaints with no context
- a headline with no explanation
- rumors presented as fact

### What happens after someone submits

Submitting the form creates a reporter run for internal review.

The person submitting does not publish anything directly.

After submission:

- the newsroom can review the request
- staff can add sources and notes
- staff can assign the run
- staff can decide whether to report further, interview someone, draft, block, or archive the run

## Part 2: The Main Reporter Admin Page

### Where staff start

Internal users begin in:

- `/admin/reporter`

This page is the main newsroom work queue for reporter runs.

### What staff see there

The Morning Reporter Desk remains visible at the top. Below it, tabs are Editor Ready (default), Assigned Stories, Candidates, and Interviews. Candidates are separated from the morning summary; Editor Ready now lists all matching runs. Existing status-filter links open Assigned Stories.

The page includes:

- a list of reporter runs
- filters by status
- assignee filtering
- search
- a create-run form
- an interview queue panel
- Reporter sidebar submenu links to `Source Monitor` and `Public Intake`

### Candidate queue versus reporting jobs — clarified 2026-10-12

The Candidates tab lists active leads derived from collected source material. Choosing a reporter saves immediately and keeps Candidates open; linked assignments have a View assigned story icon. Controls are disabled while saving. If assignment fails, the row shows an error and resets the dropdown so you can choose the same reporter to retry. Expand a one-line summary for its full text. Editors can use Dismiss candidate on each row to remove a lead from the queue. Dismissal survives refresh and retains the candidate, collected sources and any assigned story. Source Monitor retains its separate evidence/readiness view and provides an Archive story icon beside each potential story’s actions. Archiving clears the story from both active candidate views without deleting its record, source items or assigned story; archived leads stay hidden after refresh. A failed archive keeps the story visible with an error so you can retry. Local Source Monitor implementation updated 2026-10-16; verification and deployment state are tracked in [current status](../../../PROJECT-STATUS.md).

**Assigned Stories** holds reporting jobs without an article draft. **Editor Ready** holds drafted stories and saved editorial articles until publication. Existing unassigned jobs require reporter selection; new internal stories and candidate assignments explicitly choose a reporter. Assignment does not imply publication approval. One Status dropdown replaces the inner All Runs/New/Ready/etc. tabs. Rows show readable source/issue counts and a next action. Published stories leave these queues and remain available in Articles.

Typical source-discovery flow: monitored source → collected material → candidate lead → linked reporting run → source/claim review and optional interviews → draft → human editorial review → article draft → human-approved publication. The Morning Reporter Desk summarizes the daily selection/production attempt, rather than introducing a separate required stage. Editor Ready Stories previews runs marked DRAFT_CREATED; that label does not itself certify publication readiness.

### What a reporter run is

A reporter run is one reporting job.

It might represent:

- a story tip
- an article request
- an editor assignment
- an interview-driven reporting effort

Think of a run as the working folder for one story effort.

### Run statuses in plain language

You may see these statuses:

- `NEW`: just entered the system
- `NEEDS_REVIEW`: needs staff review or shaping
- `SOURCE_PACKET_IN_PROGRESS`: reporting material is still being assembled
- `READY_FOR_DRAFT`: enough material may be present to draft
- `BLOCKED`: something important is missing or unresolved
- `DRAFT_CREATED`: at least one reporter draft exists
- `CONVERTED_TO_ARTICLE`: the run has already been turned into an article draft
- `ARCHIVED`: closed and not active

### Creating a run manually

Staff can create a run directly from `/admin/reporter`.

The create form includes:

- mode
- request type
- topic
- title
- subject name
- requested article type
- request summary
- what happened
- editor notes
- requester name
- requester email
- requester phone
- supporting links

Use this when:

- a tip came in by phone or in person
- an editor wants to start a reporting assignment manually
- staff need to standardize a loose idea into a structured run

### The interview queue on the main page

The lower interview queue shows open interview requests still in progress.

It helps staff quickly see:

- who still needs to be interviewed
- which interview type is involved
- priority
- status
- the related reporter run
- any scheduled time

## Part 3: Reporter Run Detail Page

### Where the full work happens

Each run opens in:

- `/admin/reporter/[id]`

This is the main operational page for a single story effort.

### The top summary boxes

At the top of the run page, staff can quickly see:

- run status
- assignee
- interview count
- source count
- open blocker count
- draft count
- agent task count
- claim count

### Run readiness

The page also shows a `Run Readiness` box.

This is a plain status summary of whether the run is:

- missing sources
- blocked
- waiting for interview review
- carrying unresolved validation issues
- ready for draft
- already linked to an article draft

This is the fastest way to understand what the run still needs.

## Part 4: The Tabs Inside A Reporter Run

The run page uses these tabs:

- `Details`
- `Interviews`
- `Sources`
- `Blockers`
- `Analysis`
- `Drafts`
- `Agent`

### Details Tab

Use this tab to manage the basic story frame.

Editable fields include:

- topic
- title
- subject
- status
- assignee
- request summary
- editor notes

Use `Details` when you need to:

- rename the run
- sharpen the topic
- assign responsibility
- move the run forward or backward in status
- record newsroom-only notes

If the run already has a linked article draft, this tab also shows that article link.

### Interviews Tab

Use this tab when the story needs direct answers from a person.

This tab does three jobs:

- shows interview requests
- shows completed sessions and their outputs
- lets staff create or edit interview requests

#### What an interview request contains

An interview request records:

- who is being interviewed
- why they matter to the story
- what the newsroom needs to learn
- what language to use
- schedule and sensitivity context

#### Interview request statuses in plain language

Common interview states include:

- `DRAFT`: internal setup only
- `INVITED`: ready to share
- `READY`: a linked user can open it
- `IN_PROGRESS`: currently underway
- `COMPLETED`: interview finished
- `BLOCKED`: requires review or follow-up
- `DECLINED`: interviewee declined
- `NO_SHOW`: interview did not happen
- `CANCELLED`: request was closed intentionally

#### What staff can do from the interview list

Depending on state, staff can:

- `Open`
- `Copy Link`
- `Invite`
- `Reopen`
- edit the request
- delete the request

#### When to use Invite

Use `Invite` when:

- the interview setup is complete
- the interviewee has an invite email or linked account
- you are ready for them to receive or use the browser session link

#### When to use Copy Link

Use `Copy Link` when:

- the interview is already openable
- you want the exact interview URL
- you plan to send the link manually

#### What happens after an interview is completed

Completed interview sessions can contain:

- an English summary
- extracted facts and follow-ups
- safety review flags
- the saved transcript

Staff should review completed sessions before drafting from them.

There is a `Mark Reviewed` action for completed sessions.

This matters because the draft workflow can be blocked until completed interview output has been reviewed.

#### Safety review flags

Some interview sessions may create safety review flags.

These are warnings for staff, not public output.

They may also be tied to a blocker on the run.

Staff can then:

- inspect the flag
- review the linked blocker
- resolve or reopen the blocker

#### The interview request form

The add/edit form includes:

- interviewee
- invite email
- interview type
- priority
- status
- relationship to story
- suggested language
- native language
- interview language
- scheduled time
- purpose
- must learn
- editor brief
- known context
- sensitivity notes
- translation support likely needed

Use this form carefully. Better setup produces a better interview.

### Sources Tab

Use this tab to assemble the source packet.

This is where staff put the material that supports the run.

#### What counts as a source

Examples:

- a staff note
- a user note
- an official URL
- a news article
- a document
- a transcript excerpt

#### What staff can do here

Staff can:

- view all sources attached to the run
- add a new source
- edit a source
- delete a source

#### What each source can include

A source can include:

- source type
- reliability
- title
- publisher
- author
- URL
- excerpt
- staff note
- content or note body

#### Reliability tiers in plain language

You may see:

- `UNVERIFIED`: not yet trusted
- `LOW`: weak support
- `MEDIUM`: somewhat useful
- `HIGH`: strong support
- `PRIMARY`: direct or highly authoritative material

Use the reliability field honestly. It helps staff judge whether drafting is appropriate.

#### Good source-packet habits

Do:

- add official documents when available
- paste key passages or notes, not just links
- identify where information came from
- distinguish your own note from the original source

Do not:

- treat rumor as verified fact
- overstate weak sources
- leave a run with only vague notes if better material exists

### Blockers Tab

Use blockers when the run cannot move forward safely or responsibly.

Examples:

- missing source material
- unclear timeframe
- unclear subject
- missing corroboration
- awaiting response
- legal review
- editorial review

#### What staff can do here

Staff can:

- review all blockers
- add a blocker
- resolve a blocker
- reopen a blocker

#### Why blockers matter

Open blockers are one of the main things that stop draft generation.

If a run is blocked, the point is to say clearly why.

This helps the newsroom avoid:

- vague “stuck” stories
- accidental drafting from incomplete material
- losing track of what is still missing

### Analysis Tab

Use this tab to generate internal analysis from the current source packet.

This analysis is not the same as a publishable article.

It is a newsroom aid.

#### What Generate Analysis does

`Generate Analysis` creates a `SOURCE_PACKET_SUMMARY` draft artifact from the current source material.

This is useful when staff want:

- a structured internal summary
- help understanding the packet
- a clearer picture of gaps before drafting

#### Important rule

You cannot generate analysis until the run has at least one source.

#### What staff can do in Analysis

Staff can:

- generate analysis
- review past analysis versions
- open an analysis view dialog

Think of this tab as the internal “help me understand what we already have” tool.

### Drafts Tab

Use this tab when the run is ready for article drafting.

#### What Generate Draft does

`Generate Draft` creates an `ARTICLE_DRAFT` from the source packet.

This draft is still internal.

It is not automatically published.

#### What must be true before draft generation

Draft generation is limited when:

- the run has no sources
- there are open blockers
- completed interview sessions have not been reviewed
- the run is archived

#### What staff can do with drafts

Staff can:

- generate a draft
- review draft versions
- open a draft in a preview dialog
- convert a draft into an article draft
- open the linked article editor if conversion already happened

#### What Convert does

`Convert` turns the reporter draft into an article draft in the normal article editor.

After conversion, the article opens in:

- `/local-life/submit?edit=...`

That is where standard article editing continues.

#### Important rule

Conversion is the handoff point into the article workflow.

It is not the same thing as publication.

The newsroom can still edit, review, and moderate the article afterward.

#### Validation issues

The Drafts area may also show validation issues.

These are warnings or problems detected during the drafting process.

They help staff spot:

- risky wording
- weak support
- evidence gaps
- other integrity problems

### Agent Tab

Use this tab for advanced internal review.

This tab is mainly for trusted newsroom and admin users who need to inspect internal system behavior.

It includes:

- agent operations
- agent tasks
- agent traces
- claims

#### Run Triage

The `Run Triage` action performs a deterministic internal triage pass for the run.

In plain language, this means:

- the system looks at the current state of the run
- records an internal triage result
- gives staff another structured review layer

#### Agent Tasks

These are durable internal work records for the run.

They show:

- task type
- status
- attempts
- scheduled time
- lifecycle timestamps
- error messages

This is mostly for internal operational review, not for public or source-facing use.

#### Agent Traces

These are detailed internal records of model-assisted actions.

They can show:

- what kind of action ran
- whether it succeeded
- timing
- parsed output
- validation data
- input snapshot
- raw output in some cases

This tab is for trusted review and debugging, not everyday public-facing workflow.

#### Claims

Claims are run-level statements extracted into a reviewable format.

They help staff separate:

- what the system thinks is being claimed
- what source may support it
- how strong confidence appears to be
- whether staff consider the claim supported, disputed, rejected, or still needing corroboration

Claim verification statuses include:

- `UNREVIEWED`
- `SUPPORTED`
- `NEEDS_CORROBORATION`
- `DISPUTED`
- `REJECTED`

This is one of the most important internal review tools for careful reporting.

## Part 5: Guided Interview Experience For The Interviewee

### Where the interviewee goes

Interview participants open:

- `/interviews/[id]`

### What the interviewee sees

The interview page explains:

- who the interview is for
- why it matters
- what language is suggested
- that answers are saved for newsroom review

### How the interview works

The interview is a browser session that:

- starts only when the participant clicks `Start Interview`
- asks one question at a time
- lets the participant choose or confirm language
- saves each answer
- continues through follow-up questions
- ends with an `Interview complete` state

### What kind of answers are expected

The product explicitly asks the participant to give:

- detailed answers
- names
- dates
- places
- chronology
- what they personally know
- what others told them
- what is still uncertain

Short answers are allowed, but detailed answers are more useful.

### What happens after the participant finishes

The participant’s responses are saved for internal newsroom review.

Staff may then:

- review the summary
- review extracted facts
- review any safety flags
- mark the interview session reviewed
- use the material in later source-packet analysis or draft generation

## Part 6: Monitored Sources

### What the source monitor is for

The monitored-source system helps staff track recurring public-interest sources, such as:

- government pages
- school pages
- public notices
- feeds
- other recurring information sources

Main page:

- `/admin/reporter/sources`

### What the monitored-source page shows

This page provides:

- counts for active sources, attention, fetched items, and recent fetches
- filters and search
- health status
- fetch cadence
- latest fetch summaries
- status controls

### What the main actions mean

#### Run Due Sources

This runs the due-source fetcher for sources that are ready to be checked now.

Use it when:

- you want a manual local test
- you want a manual production check
- you do not want to wait for scheduled execution

#### Fetch now

This fetches one source immediately.

Use it when:

- you just added a source
- you changed a source and want to test it
- one source is failing and you want to inspect it separately

#### Monitored Source

This opens the create form for a new watched source.

### What a monitored source includes

The create form includes:

- label
- URL
- type
- format
- coverage place
- fetch cadence
- publisher
- notes

### What source health means

The page may label a source as:

- healthy
- failing
- stale
- new
- paused
- archived

Use these as operational signals:

- `healthy`: working normally
- `failing`: latest fetches are breaking
- `stale`: not seeing expected updates recently
- `new`: recently added and still being proven
- `paused`: intentionally inactive for now
- `archived`: no longer in active use

### Source status controls

Staff can change a monitored source between statuses such as:

- active
- paused
- archived

Use:

- `active` for normal monitoring
- `paused` when you want to stop checks without deleting the record
- `archived` when it should no longer be part of the working registry

## Part 7: The Recommended Real-World Workflow

Follow the three actions in Quick Start: **Assign Story → Prepare Draft → Review & Publish**. The reporting system retains sources, drafts, validation and article linkage behind these actions. Open the advanced reporting details only when addressing a reported gap, blocker or interview review. The older per-run tabs described above remain an advanced interface; conversion is handled within the editorial save/publish action.

## Part 8: Common Situations

### “We received a tip but it is vague.”

Do this:

- create or open the run
- clean up the topic and request summary
- add a blocker if the story is too unclear
- create an interview request if a direct follow-up is needed

### “We have plenty of links but no clear story angle.”

Do this:

- add the materials in `Sources`
- set honest reliability levels
- use `Generate Analysis`
- review the analysis before drafting

### “The interview is complete but the draft button is not appropriate yet.”

Check:

- whether the interview session was marked reviewed
- whether there are still open blockers
- whether enough source material exists beyond the interview itself

### “We created a draft, but it still needs human shaping.”

That is normal.

Use the reporter draft as a working draft, not a final published result.

Then:

- review the draft
- check validation issues
- convert it to an article draft
- continue editing in the article editor

### “A source monitor entry is failing.”

Do this:

- check the latest error message
- try `Fetch now`
- verify the URL and format
- pause or archive the source if it is no longer a good target

## Part 9: Important Limits

To avoid misunderstandings, remember these limits:

- the reporter system does not publish automatically
- the interview tool is login-gated and staff-created
- the interview tool is not an unrestricted chatbot
- source analysis and draft generation depend on supplied material
- open blockers and unreviewed interview output can stop drafting
- monitored sources help collect inputs, not approve publication

## Part 10: Best Practices

### For public tip submitters

- be specific
- include dates and places
- include links if you have them
- explain why local readers should care

### For newsroom staff

- keep run titles and topics clear
- add source material before drafting
- use blockers honestly
- review interview output before relying on it
- treat claims and validation issues as real editorial checkpoints

### For interview participants

- answer in detail
- separate personal knowledge from secondhand information
- include names, dates, locations, and timeline where possible
- say when you are unsure

### For monitored-source operators

- use clear labels
- choose the right source format
- start with realistic fetch cadence
- test with `Fetch now`
- use `Run Due Sources` for manual checks

## Quick Reference

### Public intake

- Page: `/report-a-story`
- Goal: submit a story request or tip

### Reporter queue

- Page: `/admin/reporter`
- Goal: review and create reporter runs

### Reporter run detail

- Page: `/admin/reporter/[id]`
- Goal: manage one story effort end to end

### Interview session

- Page: `/interviews/[id]`
- Goal: interviewee completes guided browser interview

### Monitored sources

- Page: `/admin/reporter/sources`
- Goal: track recurring public-interest sources and run fetches

## Final Summary

The easiest way to understand the Reporter system is this:

- `Report A Story` brings ideas in
- `Admin Reporter` manages the story work
- `Interviews` gather structured direct-source answers
- `Sources` hold the reporting packet
- `Blockers` explain what is missing
- `Analysis` helps staff understand the material
- `Drafts` help staff produce article drafts from that material
- `Convert` hands the work into the normal article editor
- `Source Monitor` watches recurring public-interest sources over time

The system is designed to help the newsroom work more clearly and consistently, while keeping human editorial judgment in control.

Archive release 6a09751 is deployed READY on highlander.today; exact-release tests, CI and live health/access checks passed (2026-10-12).
