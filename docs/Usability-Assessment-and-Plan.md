# Chitrabodh usability assessment and improvement plan

Date: 2 December 2026. Owner: product lead, with engineering and QA role assignments below.

Chitrabodh should let a new creator understand the output, find a saved idea, review its scenes and obtain a video without learning the implementation. This assessment prioritizes task completion, clear recovery and accessible interaction. Reduced abandonment is an intended outcome, not a measured result of this checkpoint.

## Assessment scope and evidence

Reviewed the homepage, shared navigation, My videos, saved storyboards, scheduling, media controls, CSS breakpoints and static asset sizes. Used the repository tracker, earlier accessibility audit and user feedback about tall draft cards, storyboard conflicts, offline processing and Instagram setup. This is a source-based heuristic assessment, not a completed moderated study, live production walkthrough or Lighthouse benchmark. Current production behavior and provider reliability must be tested separately.

Positive foundations: compact title/status/time cards, preserved drafts, explicit preview approval, native media controls with metadata-only preload, reduced-motion alternatives, clear video expiry notices, pagination and private route protection. Preserve these while improving discoverability.

## Prioritized findings

| Priority | Evidence and pain point | Action and status | Acceptance |
|---|---|---|---|
| P1 | Shared navigation omitted saved storyboards; only library links exposed this central workflow. | Implemented a Storyboards destination and section indication for nested scene, job and publication pages. | Creator can return to saved plans from any workspace page; current section remains apparent. |
| P1 | Homepage topic selector and non-shrinking CTA share one row; cramped layout risk on phones. | Implemented a shrinking selector and wrapping mobile layout with full-width CTA. | At 320/390px and zoom, no clipped label or horizontal page scroll; targets remain operable. Browser verification pending. |
| P1 | Scheduling instructs users to choose a video but previously gave no nearby connection prerequisite. | Added a Settings link and explanation of Instagram connection and scheduling before expiry. | Users can find setup without guessing; follow-up should show real account eligibility rather than imply connection. |
| P1 | Reports of stale storyboard locks and offline render workers block task completion. | Existing reliability work remains tracked separately; not changed by this UI pass. | End-to-end live create/edit/render/download works; failures retain input, give retry or recovery and do not duplicate paid work. |
| P2 | Nested routes lacked persistent section indication; five links may crowd medium widths. | Added section-aware navigation, tablet header wrapping and equal mobile navigation columns. | Keyboard and touch navigation work at 320, 390, 768 and 1280px; full labels remain readable. |
| P2 | Library polls active jobs every four seconds even when the tab is hidden. | Implemented hidden-tab request suppression; polling resumes on the next timer after visibility returns. | Hidden tab makes no new library polling requests (an already-running request may finish); returning updates status. Expiry rules unchanged. |
| P2 | Homepage prompt wording could suggest a generated sample; the actual demo is illustrated. | Clarified topic chooser as an illustrated example. Existing preview label retained. | New users distinguish demonstration from their generated video. Next: add an approved real sample with poster, captions and click-to-play. |
| P2 | Local icon font is 975,480 bytes, versus Manrope 164,700 and serif 71,592 bytes. | Implemented: removed `material-symbols.woff2` (975 KB) and replaced all 17 UI/diagram glyphs with inline SVGs via `dashboard/components/UiIcon.jsx`, retaining accessible names/attributes. | Cold-cache browser transfer/LCP measurement remains pending in production. |
| P2 | Multiple storyboard previews calculate timelines and instantiate renderers, including comparison views. | Implemented: shared memoized timeline prop from `storyboards/[id].jsx` and deferred offscreen scene mounting via `IntersectionObserver` (`sb-placeholder`) while preserving SSR and scene text alternatives. | Mid-range phone scroll/performance profiling remains pending. |
| P2 | Library is paginated but has no search/status filter. | Implemented: owner-scoped MongoDB search (`q`, regex-escaped) and status filter (`all`, `draft`, `active`, `ready`, `expired`, `failed`, `cancelled`) with filter-bound HMAC cursors, URL query persistence for Back navigation, and distinct no-results state. | Live Atlas/browser pagination walkthrough pending. |
| P1 | Accessibility audit has open media, contrast, screen-reader and timing tasks. | Keep the existing accessibility plan as the release checklist. | WCAG 2.2 AA evaluation across complete workflows, not merely automated scan results. |

## Navigation and content organization

Keep five stable workspace destinations: My videos, Create video, Storyboards, Scheduled posts, Settings. Use page titles and headings to identify the specific job or scene; keep Back to My videos and current-storyboard recovery links. Avoid adding a second competing navigation hierarchy.

Homepage sequence: what the product makes, one primary Create action, truthful example, three-step explanation, concise answers about narration/captions, preview editing and retention. Keep marketing claims aligned with actual availability. The existing compact library stays title, state and time; full explanations belong in the detail view. Distinguish seven-day storyboard retention from two-hour finished-media availability wherever users make a commitment.

Proposed next features: searchable saved work; contextual setup status for Instagram; an explicit saved/saving/failed indicator for edits; inline feedback-length explanations; a manual refresh option for asynchronous states. Do not silently retry costly generation or make an error look like an empty library.

## Mobile and accessibility acceptance

Test portrait and landscape at 320, 390, 768 and 1280 CSS pixels, 200% text enlargement and 400% page zoom. Verify navigation above safe-area insets, virtual-keyboard behavior, long titles, error messages, dialogs, scene sliders and sticky controls. Preserve content rather than hiding essential instructions to make a layout fit. Use 44px product target sizes, visible focus, native controls, clear labels and non-color status cues.

Complete the same tasks with keyboard, NVDA/Chrome, VoiceOver/Safari and TalkBack/Chrome. Retain reduced-motion settings and text alternatives; add captions/transcripts and review audio descriptions under the [accessibility plan](Accessibility-Audit-and-Plan.md). Reflow should avoid two-dimensional scrolling for ordinary content at 320 CSS pixels, consistent with [W3C reflow guidance](https://www.w3.org/WAI/WCAG22/Understanding/reflow). No WCAG conformance claim is made by this source review.

## Load time and responsiveness plan

Measure production cold/warm loads for home, sign-in, library and a representative storyboard using a fixed mobile device/network profile and three repeat runs. Save environment, route, build and medians. Capture transferred bytes, main-thread work, LCP, CLS and interaction traces; distinguish slow API response from rendering overhead. Do not benchmark the development server as production.

Prioritize the oversized icon font, offscreen scene rendering and route-specific bundles. Keep the main hero visible without waiting for client hydration; lazy-load only nonessential media. Use explicit image dimensions, cached versioned static assets and click-to-play samples; preserve private no-store responses for account data. Measure before adding font preloads or bundling changes.

Field targets at the 75th percentile, split by mobile/desktop: LCP at most 2.5 seconds, INP at most 200ms and CLS at most 0.1, following [Web Vitals guidance](https://web.dev/articles/vitals). These are targets, not current measurements. Hidden-tab polling suppression reduces background requests; it does not demonstrate a faster initial load.

## Timeline and responsibility

Dates are proposed targets. Product lead assigns actual team members; role names are not confirmed staffing commitments. Coordinate with the existing accessibility schedule.

| Dates | Responsible role | Deliverable and exit condition |
|---|---|---|
| 2 Dec | Frontend engineer | Navigation, mobile controls, prerequisite guidance and polling fixes; checks, tracker and Git checkpoint. |
| 3–4 Dec | QA lead + product designer | Baseline task sessions and real-browser mobile/keyboard checks; record severity, reproduction and completion metrics. |
| 5–8 Dec | Frontend engineer + performance engineer | Icon/font and scene-preview profiling; implement measured improvements; preserve visual design and compare production builds. |
| 9–11 Dec | Product designer + backend/frontend engineers | Search/filter contract and contextual setup/recovery design; implement highest-impact item after baseline review. Include ownership and pagination regressions. |
| 12–15 Dec | QA lead + accessibility reviewer + recruited users | Repeat full creator journeys, screen-reader and mobile tests; include users with disabilities and compensate participants. |
| 16 Dec | Product lead + engineering lead | Review evidence, unresolved risks and release candidate; deploy only after acceptance. |
| Weekly for first month, then monthly | Product + QA | Feedback triage and task success review; reprioritize by user impact. |

## Ongoing usability testing and measurement

Recruit 5–8 representative creators/educators for each formative round, including new users and assistive-technology users. This is qualitative research, not a statistically representative conversion estimate. Ask them to explain the product, find an older draft, edit one scene, generate/download a video and locate Instagram setup. Avoid coaching. Capture completion, errors, recovery, time on task and a 1–5 ease rating plus one open question. Obtain consent for recordings; do not record passwords, private media or API keys.

Log issues with task, device, expected/observed behavior, severity, owner and retest evidence. Every changed interaction gets keyboard and responsive checks; CI should grow to cover route navigation, authenticated empty/error states and accessibility scans. Run controlled slow-network, expired-media and provider-failure scenarios as well as happy paths. Revisit suggestions with users rather than equating more features with better usability.

Do not add user tracking silently: earlier product scope excluded it. Start with voluntary research and existing nonpersonal operational aggregates. If product analytics is approved later, define a privacy-conscious measurement plan before instrumentation: homepage-to-create progression, draft-to-preview completion, preview-to-render success, download success and error recovery. Exclude prompts, email addresses and media from analytics. Segment marketing exits from legitimate application exits while rendering continues.

Establish a baseline before setting a bounce-rate reduction target. Document the exact bounce/engagement definition and compare equivalent traffic sources, devices and periods. For small traffic, report counts and uncertainty; do not claim a win from a few sessions. Optimize successful, confident task completion rather than trapping users on a page. Release one meaningful hypothesis at a time; roll back if task failures or accessibility regressions rise.

## Checkpoint boundaries

5 December 2026 update: implemented inline SVG icon replacement (removing `material-symbols.woff2`), server-side owner-scoped library search/status filtering with URL query persistence, shared storyboard timeline caching + `IntersectionObserver` offscreen preview deferral, contextual Instagram setup status on `/scheduled`, explicit saved/unsaved/saving/failed edit status badges on `/create` and `/storyboards/[id]`, inline disabled-action explanations, and manual refresh controls across async screens. Real sample MP4s, cold-cache browser Web Vitals benchmarks, and moderated/assistive-technology user testing remain pending. Verification results are recorded in PROJECT_STATUS.md.
