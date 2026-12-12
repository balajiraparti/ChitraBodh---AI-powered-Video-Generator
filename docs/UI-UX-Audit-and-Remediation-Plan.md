# UI/UX Audit and Remediation Plan

- **Created**: 12 December 2026
- **Audit baseline**: `/ui-ux-pro-max` codebase review across `dashboard/pages/`, `dashboard/components/`, and `dashboard/pages/*.css` on branch `dev` (`8afc7f1`).

Related historical docs (kept intact as supporting context):
- [Accessibility-Audit-and-Plan.md](Accessibility-Audit-and-Plan.md)
- [Usability-Assessment-and-Plan.md](Usability-Assessment-and-Plan.md)
- [Daylight-Implementation-Audit.md](design/Daylight-Implementation-Audit.md)

## Design Guardrails & Verification Constraints

1. **Preserve intentional Daylight tokens**: Keep ChitraBodh's Daylight editorial palette and typography (`--paper: #fbf9f3`, `--ink: #1b1c18`, `--forest: #005142`, `Instrument` + `Manrope`) instead of adopting generic dark templates.
2. **Test suite dependency caveat**: [tests/usability-improvements.test.tsx](../tests/usability-improvements.test.tsx) (`L30`) verifies the existence/rendering of [StitchIllustration.jsx](../dashboard/components/StitchIllustration.jsx), [StitchComposition.jsx](../dashboard/components/StitchComposition.jsx), [daylight.css](../dashboard/pages/daylight.css), [InstagramConnection.jsx](../dashboard/components/InstagramConnection.jsx), and [index.js](../dashboard/pages/index.js). Update those assertions deliberately alongside any cleanup to [StitchIllustration.jsx](../dashboard/components/StitchIllustration.jsx) (`M3`).
3. **Document first, code in next build**: This file records the baseline findings and implementation slices before modifying application code.

## Summary Matrix

| Severity | Count | IDs | Focus Area |
| --- | --- | --- | --- |
| Critical | 3 | `C1`–`C3` | Touch targets outside `<section>`, global mobile `<nav>` bar & cramped 5-column layout, card overlay tap collision |
| Critical / High | 4 | `CH1`–`CH4` | Missing `.eyebrow` CSS + stale copy, form error semantics/placement + password toggle, pre-disabled submits, destructive button hierarchy |
| High | 3 | `H1`–`H3` | Workspace Video.js & scrub consistency, workspace timezone formatting, `/preview` stub + raw `<a>` links + chrome cleanup |
| Medium | 3 | `M1`–`M3` | Native `window.confirm`/`reload` replacements, layout-shift loading states, CSS token consolidation, hardcoded narrator names, orphaned illustration, meta description |

---

## Critical

### C1 — Unstyled Buttons Outside `<section>` Lack `44px` Touch Targets
- **Rule IDs**: `touch-target-size`, `consistency`, `style-match`
- **Locations**:
  - [dashboard/pages/shell.css](../dashboard/pages/shell.css#L14)
  - [dashboard/pages/scheduled.jsx](../dashboard/pages/scheduled.jsx#L38-L44) (`Refresh posts`, `Retry`, `Load more posts`)
  - [dashboard/components/PublicationSchedule.jsx](../dashboard/components/PublicationSchedule.jsx#L20-L23) (`Reschedule`, `Review and resume`, `Cancel post`, `Confirm cancellation`, `Confirm schedule`, `Keep current post` inside `<article className="publication-result schedule-card">`)
  - [dashboard/pages/deletions.jsx](../dashboard/pages/deletions.jsx#L13) (`Refresh status`)
  - [dashboard/pages/dashboard.js](../dashboard/pages/dashboard.js#L128-L135) (`Search`, `Clear filters` inside `<form role="search">`; `Refresh status` inside `.polling-controls`)
- **Problem**: `shell.css` styles `section button` (`min-height:44px; font:inherit; padding:8px 16px; border:1px solid #7c887f; border-radius:10px; margin-right:8px; cursor:pointer`), leaving buttons rendered outside `<section>` unstyled and below `44px` minimum target height.
- **Remediation**:
  - Define shared button base rules and variants (`.btn`, `.btn-primary`, `.btn-secondary`, `.btn-danger`) on button primitives within `#daylight` / workspace shells (not scoped solely to `section button`) with `min-height: 44px` (`min-width: 44px` where compact).
  - Apply shared classes consistently across `scheduled.jsx`, `PublicationSchedule.jsx`, `deletions.jsx`, and `dashboard.js`.
- **Acceptance Criteria**: Every interactive `<button>` across `/dashboard`, `/scheduled`, and `/deletions` renders with consistent Daylight border/padding/typography styling and computes to `>= 44px` height on desktop and `390px` mobile.

### C2 — Global Mobile `nav` Fixed-Bottom Selector & Cramped 5-Column Mobile Bar
- **Rule IDs**: `fixed-positioning`, `nav-label-icon`, `touch-spacing`, `web-target-size`
- **Locations**:
  - [dashboard/pages/shell.css](../dashboard/pages/shell.css#L6)
  - [dashboard/pages/daylight.css](../dashboard/pages/daylight.css#L43) and [daylight.css](../dashboard/pages/daylight.css#L89-L91)
  - [dashboard/pages/_app.js](../dashboard/pages/_app.js) (`destinations` + `.account-link`)
- **Problem**: `shell.css` (`@media(max-width:600px){... nav{position:fixed;bottom:0;left:0;right:0;...}}`) matches *every* `<nav>` element rather than scoping to `#daylight > header > nav`. At `max-width:600px`, `daylight.css` hides `.account-link` (`display:none`) and squeezes 5 wrapped text-only nav links into `grid-template-columns:repeat(5,minmax(0,1fr))` at `font-size:12px` without icons or adequate touch spacing.
- **Remediation**:
  - Scope the mobile fixed-bottom bar rule explicitly to the primary shell nav (`#daylight > header > nav` or explicit `.primary-nav` class) so secondary/in-page `<nav>` elements cannot be pinned to the bottom.
  - Pair each mobile bottom nav destination with a crisp inline icon via [UiIcon.jsx](../dashboard/components/UiIcon.jsx) and short single-line label, keeping accessible `>= 44px` tap targets with comfortable spacing.
  - Preserve access to Account / Settings on mobile instead of hiding `.account-link` via `display:none`, and ensure bottom body padding clears the fixed nav height so content and focus rings are never obscured.
- **Acceptance Criteria**: At `390px` and `320px` viewports, secondary `<nav>` regions remain in document flow, all primary destinations remain reachable (including Account/Settings), icons + concise labels fit without crowding/wrapping collisions, and scrolling to page bottom leaves no obscured interactive element.

### C3 — Full-Card Click Overlay Collides With Inline `Delete project` Trigger
- **Rule IDs**: `no-precision-required`, `touch-spacing`
- **Locations**:
  - [dashboard/pages/dashboard.js](../dashboard/pages/dashboard.js#L146-L151)
  - [dashboard/pages/daylight.css](../dashboard/pages/daylight.css#L79) and [daylight.css](../dashboard/pages/daylight.css#L101)
- **Problem**: `.compact-library h2 a::after { content:''; position:absolute; inset:0; border-radius:16px }` expands the card link overlay beneath `.draft-deletion` (`z-index:1`). Tapping slightly outside the `Delete` button boundary triggers accidental navigation into the project/job instead of staying on `/dashboard`.
- **Remediation**:
  - Replace the pseudo-element full-card overlay pattern with explicit non-overlapping regions inside `.compact-library` cards (clickable title/thumbnail/primary action link paired with a dedicated, clearly spaced footer or trailing action slot for `LifecycleDelete`).
  - Maintain clear separation (`>= 8px` gap) between the open action and the destructive delete control.
- **Acceptance Criteria**: Clicking dead card whitespace or near the boundary of the delete button on `/dashboard` never navigates away accidentally; keyboard focus order clearly separates card open from delete actions.

---

## Critical / High

### CH1 — Missing `.eyebrow` Rule & Stale Settings Copy
- **Locations**:
  - [dashboard/components/InstagramConnection.jsx](../dashboard/components/InstagramConnection.jsx#L20) and [InstagramConnection.jsx](../dashboard/components/InstagramConnection.jsx#L27)
  - [dashboard/pages/storyboard.css](../dashboard/pages/storyboard.css#L1) (`.sb-eyebrow` exists; `.eyebrow` does not)
- **Problem**: `InstagramConnection.jsx` uses `<span className="eyebrow">CONNECTED ACCOUNTS</span>`, which has zero CSS definition in any stylesheet, causing inline layout collision with `<h2 id="instagram-title">`. Line 27 also displays stale placeholder copy (*"Publishing and scheduling will be added in the next features."*) despite `/publish/[id]` and `/scheduled` already shipping.
- **Remediation**:
  - Define shared `.eyebrow` block/typography styling in the design stylesheet (`display: block`, uppercase tracking, muted ink color, bottom margin before heading) aligned with `.sb-eyebrow`.
  - Update the stale helper copy in `InstagramConnection.jsx` to accurately reflect live publishing and scheduling routes (`/publish/[id]` and `/scheduled`).
- **Acceptance Criteria**: `CONNECTED ACCOUNTS` renders cleanly above `<h2 id="instagram-title">` on `/settings` without inline crowding, and copy accurately reflects live scheduling/publishing capabilities.

### CH2 — Form Errors Use `role="status"` Below Buttons Without Focus/Error Summary + Missing Password Toggle
- **Rule IDs**: `error-summary`, `aria-live-errors`, `error-placement`, `focus-management`, `password-toggle`
- **Locations**:
  - [dashboard/pages/create.jsx](../dashboard/pages/create.jsx#L96) and [create.jsx](../dashboard/pages/create.jsx#L110) (`<span id="create-status" role="status">{message}</span>`)
  - [dashboard/pages/settings.js](../dashboard/pages/settings.js#L33) (`<span role="status">{message}</span>`)
  - [dashboard/components/CaptionVariants.jsx](../dashboard/components/CaptionVariants.jsx#L31) (`<p role="status">{error}</p>`)
  - [dashboard/components/Versions.jsx](../dashboard/components/Versions.jsx#L43) (`<span role="status">{error}</span>`)
  - [dashboard/pages/sign-in.jsx](../dashboard/pages/sign-in.jsx#L46) (password input `minLength="12"` `maxLength="128"` without visibility toggle)
- **Problem**: Error messages are announced with passive `role="status"` instead of `role="alert"` and appear below submit buttons without moving keyboard focus or linking to invalid fields. On `/sign-in`, the `12`–`128` character password field has no show/hide toggle, increasing entry friction.
- **Remediation**:
  - Render explicit error feedback with `role="alert"` (reserving `role="status"` strictly for non-error confirmations), display an accessible error summary / inline field message anchored cleanly to the form, and programmatically focus the summary or first invalid input on validation/submission failure.
  - Add an accessible Show/Hide password toggle button (`aria-pressed`, `aria-label`, `>= 44px` hit target) on `sign-in.jsx`.
- **Acceptance Criteria**: Failed submissions on `/create`, `/settings`, `CaptionVariants`, and `Versions` immediately announce via `role="alert"` and direct focus/visual attention to the corrective message/field; `/sign-in` allows toggling password visibility cleanly via keyboard and pointer.

### CH3 — Pre-Disabled Primary Submit Buttons Hide Missing Requirements
- **Rule ID**: `submit-not-pre-disabled`
- **Locations**:
  - [dashboard/pages/create.jsx](../dashboard/pages/create.jsx#L107-L108) (`Preview storyboard`, `Save draft`)
  - [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L50-L51) (`Preview AI changes`, `Preview narration changes`, `Generate video`)
  - [dashboard/pages/publish/[id].jsx](../dashboard/pages/publish/[id].jsx#L52) (`Post to Instagram` / `Schedule Instagram post`)
  - [dashboard/components/Versions.jsx](../dashboard/components/Versions.jsx#L14) and [Versions.jsx](../dashboard/components/Versions.jsx#L42) (`Create revised video`)
- **Problem**: Primary submit actions are disabled before the user attempts to submit, hiding which required input or guard prevented submission.
- **Remediation**:
  - Keep submit buttons enabled while idle; reserve `disabled` / `aria-disabled="true"` for active in-flight submission states (with loading label).
  - On click with incomplete or invalid inputs, prevent the network call, surface a clear `role="alert"` message explaining what is missing, and move focus to the offending field or error summary (`CH2`).
- **Acceptance Criteria**: Clicking any of the four primary submit flows with missing inputs displays actionable inline guidance and focuses the required field instead of showing a silent disabled button; buttons still prevent double-submit once in-flight.

### CH4 — Destructive Confirm Actions Lack Danger Visual Separation
- **Rule ID**: `destructive-emphasis`
- **Locations**:
  - [dashboard/components/DeleteDraft.jsx](../dashboard/components/DeleteDraft.jsx#L24) (`Delete draft`)
  - [dashboard/components/LifecycleDelete.jsx](../dashboard/components/LifecycleDelete.jsx#L36) (`Delete project permanently` / `Delete account permanently`)
  - [dashboard/components/InstagramConnection.jsx](../dashboard/components/InstagramConnection.jsx#L25) (`Confirm disconnect`)
  - [dashboard/components/PublicationSchedule.jsx](../dashboard/components/PublicationSchedule.jsx#L20-L23) (`Cancel post`, `Confirm cancellation`)
  - [dashboard/pages/jobs/[id].jsx](../dashboard/pages/jobs/[id].jsx#L97) (`Stop creation`)
- **Problem**: High-impact destructive actions share neutral/secondary button styling indistinguishable from safe cancel/keep buttons (`Keep draft`, `Keep connected`, `Keep current post`, `Keep creating`).
- **Remediation**:
  - Introduce accessible high-contrast Daylight danger button styling (e.g., `.btn-danger` with AA/AAA foreground-background contrast) and apply it consistently to destructive confirmation buttons while keeping safe abort options styled neutrally/primary-outline.
- **Acceptance Criteria**: Across all five flows, irreversible or destructive buttons are immediately distinguishable from safe cancellation buttons, and meet WCAG text contrast.

---

## High

### H1 — Inconsistent Video Playback Across Authenticated Workspace (`jobs/[id]`, `publish/[id]`, `StoryboardPreview`)
- **Rule IDs**: `consistency`, `continuity`
- **Locations**:
  - [dashboard/pages/jobs/[id].jsx](../dashboard/pages/jobs/[id].jsx#L85-L93)
  - [dashboard/pages/publish/[id].jsx](../dashboard/pages/publish/[id].jsx#L44)
  - [dashboard/components/StoryboardPreview.jsx](../dashboard/components/StoryboardPreview.jsx#L27)
  - [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L50)
  - Reference implementation: [dashboard/components/LandingVideo.jsx](../dashboard/components/LandingVideo.jsx)
- **Problem**: While the landing showcase uses ChitraBodh's custom Video.js v10 (`@videojs/react` `10.9.0`) Daylight theme with segmented scene timeline and hover/click polish, `jobs/[id].jsx` and `publish/[id].jsx` still use bare browser `<video controls>`, `jobs/[id].jsx` keeps `sceneDescriptions` inside an un-synced `<details>` without seek integration, `StoryboardPreview.jsx` uses an unstyled `<input type="range">`, and `storyboards/[id].jsx` renders non-clickable static keyframe cards (`still={[.05,.5,.95][i]}`).
- **Remediation**:
  - Extract a shared Daylight Video.js player wrapper (reusing the `@videojs/react` Daylight theme from `LandingVideo.jsx`) for `jobs/[id].jsx` and `publish/[id].jsx`, optionally wiring `sceneDescriptions` / chapter cues into clickable seekable scene chapters on `jobs/[id].jsx`.
  - Style the scrub control in `StoryboardPreview.jsx` with Daylight tokens, large thumb hit area (`>= 44px` touch zone), and crisp focus ring, and make the `['Start', 'Main action', 'End']` keyframe buttons in `storyboards/[id].jsx` interactively seek/jump preview frames when appropriate.
- **Acceptance Criteria**: Video playback chrome looks cohesive between landing and creator workspace; keyboard and touch scrubbing work smoothly across `StoryboardPreview`, `/jobs/[id]`, and `/publish/[id]`.

### H2 — Workspace `timezone` Preference Ignored on Core Pages
- **Rule ID**: `number-formatting`
- **Locations**:
  - Preference source: [dashboard/pages/settings.js](../dashboard/pages/settings.js#L32) (`3. Timezone & retention display`, `<select id="zone">`)
  - Working consumer: [dashboard/pages/scheduled.jsx](../dashboard/pages/scheduled.jsx#L43), [dashboard/components/PublicationSchedule.jsx](../dashboard/components/PublicationSchedule.jsx#L5) & [PublicationSchedule.jsx](../dashboard/components/PublicationSchedule.jsx#L19)
  - Non-compliant consumers:
    - [dashboard/pages/dashboard.js](../dashboard/pages/dashboard.js#L149) (`.slice(0,16) UTC`)
    - [dashboard/pages/jobs/[id].jsx](../dashboard/pages/jobs/[id].jsx#L89) (`.toISOString().slice(0,16)+' UTC'`)
    - [dashboard/pages/publish/[id].jsx](../dashboard/pages/publish/[id].jsx#L44) (UTC expiry slice)
    - [dashboard/pages/deletions.jsx](../dashboard/pages/deletions.jsx#L14) (UTC timestamp)
    - [dashboard/pages/storyboards/index.jsx](../dashboard/pages/storyboards/index.jsx#L19) (`.toLocaleString()` without user timezone)
    - [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L51) (`.toLocaleString()` without user timezone)
- **Problem**: Creators configure their preferred display timezone in Settings, yet 5+ workspace pages fall back to sliced UTC strings or locale defaults, causing confusion and potential SSR/client hydration mismatches.
- **Remediation**:
  - Introduce a single shared timezone-aware date/time formatting helper backed by the saved workspace timezone preference (falling back gracefully to explicit UTC or deterministic server/client rendering until hydrated).
  - Replace hardcoded `.slice(0, 16) UTC` and unparameterized `.toLocaleString()` calls across all six listed files.
- **Acceptance Criteria**: Changing the timezone preference on `/settings` consistently updates displayed timestamps across `/dashboard`, `/storyboards`, `/storyboards/[id]`, `/jobs/[id]`, `/publish/[id]`, `/scheduled`, and `/deletions` without React hydration warnings.

### H3 — Static `/preview` Placeholder, Raw `<a>` Links & Inconsistent Page Chrome
- **Rule IDs**: `navigation-consistency`, Next.js `Link`
- **Locations**:
  - [dashboard/pages/preview.jsx](../dashboard/pages/preview.jsx#L1-L8) (static `<i/><i/>` empty frames + `"Sample project · Creating narration"`)
  - [dashboard/pages/index.js](../dashboard/pages/index.js#L12-L13) and [dashboard/components/UnderstandingThread.jsx](../dashboard/components/UnderstandingThread.jsx#L63) (raw `<a href="...">` instead of Next.js `<Link>`)
  - [dashboard/pages/dashboard.js](../dashboard/pages/dashboard.js#L133) & [dashboard.js](../dashboard/pages/dashboard.js#L156), [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L44), [dashboard/pages/publish/[id].jsx](../dashboard/pages/publish/[id].jsx#L43)
  - [dashboard/pages/create.jsx](../dashboard/pages/create.jsx#L113) (redundant `<Link href={'/create?draft='+draft.id}>Open saved draft</Link>`)
- **Problem**: Landing hero `"Explore the workspace"` routes visitors to an empty 8-line placeholder page; landing links bypass Next.js `<Link>` client routing; secondary page top links (`Saved storyboards`, `Deletion status`, `← Back to idea`) lack consistent spacing and header placement; `/create` renders an unhelpful self-link to the already-open draft.
- **Remediation**:
  - Replace `preview.jsx`'s empty boxes with an authentic interactive/editorial sample workspace preview (reusing storyboard scene preview components and clear sign-in CTA) or point visitors directly to live sample experience while keeping `/preview` polished.
  - Convert internal `<a>` links in `index.js` and `UnderstandingThread.jsx` to Next.js `<Link>`.
  - Standardize sub-page header/breadcrumb link wrappers across `dashboard.js`, `storyboards/[id].jsx`, and `publish/[id].jsx`, and hide `"Open saved draft"` in `create.jsx` when viewing that same draft ID.
- **Acceptance Criteria**: Zero internal page navigations use raw `<a>` tags, `/preview` presents real sample media/copy with no placeholder `<i/>` boxes, sub-page headers align cleanly, and `/create` never links redundantly to itself.

---

## Medium

### M1 — Blocking `window.confirm()` & `window.location.reload()` Instead of Daylight Patterns
- **Locations**:
  - [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L28) and [storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L49) (`window.confirm('Discard your unsaved narration edit?')` / `'Discard unsaved narration?'`)
  - [dashboard/pages/deletions.jsx](../dashboard/pages/deletions.jsx#L13-L14) (`window.location.reload()`, raw UUID `Request {item.id}`)
- **Problem**: Native browser `confirm()` alerts break Daylight visual continuity and focus management, while `window.location.reload()` performs a jarring full-page reload on `/deletions`, where rows also expose raw internal UUID strings.
- **Remediation**:
  - Replace `window.confirm` calls in `storyboards/[id].jsx` with an accessible inline Daylight confirmation `<dialog>` matching `DeleteDraft` / `LifecycleDelete` patterns.
  - Replace `window.location.reload()` in `deletions.jsx` with a client refetch state, and display a human-friendly deletion target label (e.g., short request ID / project title fallback).
- **Acceptance Criteria**: Discarding unsaved narration edits uses an accessible in-page dialog with focus trap/restore; `/deletions` refreshes in-place without reloading the browser tab.

### M2 — Unreserved Text Loading States Cause Content Jumping
- **Rule IDs**: `content-jumping`, `progressive-loading`
- **Locations**:
  - [dashboard/pages/scheduled.jsx](../dashboard/pages/scheduled.jsx#L41) (`"Loading scheduled posts…"`)
  - [dashboard/components/InstagramConnection.jsx](../dashboard/components/InstagramConnection.jsx#L21) (`"Loading connection…"`)
  - [dashboard/pages/publish/[id].jsx](../dashboard/pages/publish/[id].jsx#L46) (`"Checking account and video…"`)
  - [dashboard/pages/dashboard.js](../dashboard/pages/dashboard.js) and [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx) (missing subtle non-error sync/last-updated indicator)
- **Problem**: Inline text placeholders lack reserved container height, causing layout jumps when cards mount; workspace polling pages lack quiet non-error sync state feedback.
- **Remediation**:
  - Add Daylight skeleton placeholders with matching approximate height/padding (`aria-busy="true"`, reduced-motion-safe shimmer/static blocks) for `/scheduled`, `InstagramConnection`, and `/publish/[id]`.
  - Add a subtle live/last-checked status cue on active polling surfaces without cluttering card headers.
- **Acceptance Criteria**: Asynchronous hydration on `/scheduled`, `/settings`, and `/publish/[id]` completes without vertical layout shifts, respecting `prefers-reduced-motion` and `data-motion="reduce"`.

### M3 — CSS Token Fragmentation, Hardcoded Voice Labels, Orphaned `StitchIllustration.jsx` & Missing Meta Tags
- **Locations**:
  - [dashboard/pages/shell.css](../dashboard/pages/shell.css) (`#f7f5ef`, `#202b27`, `#126b58` + dead prototype rules `.landing`, `.pitch`, `.demo`, `.poster`, `.array`, `.demo-dialog`)
  - [dashboard/pages/daylight.css](../dashboard/pages/daylight.css) (`--paper: #fbf9f3`, `--ink: #1b1c18`, `--forest: #005142`)
  - [dashboard/pages/storyboard.css](../dashboard/pages/storyboard.css) (`--sb-green: #126b58`)
  - [dashboard/pages/storyboards/[id].jsx](../dashboard/pages/storyboards/[id].jsx#L52) (hardcoded `{adam:'Will','monika-sogam':'Matilda'}` narrator lookup)
  - [dashboard/components/StitchIllustration.jsx](../dashboard/components/StitchIllustration.jsx) (unmounted in production pages, `text-[9px]`/`text-[10px]`, tested by [tests/usability-improvements.test.tsx](../tests/usability-improvements.test.tsx#L30))
  - [dashboard/pages/_app.js](../dashboard/pages/_app.js#L29) (missing `<meta name="description">`)
- **Problem**: Multiple hardcoded palette variants diverge across stylesheets alongside obsolete prototype classes; narrator display names are duplicated outside the voice catalog; `StitchIllustration.jsx` is unused in production routes; `_app.js` lacks a description meta tag.
- **Remediation**:
  - Consolidate core colors (`--paper`, `--ink`, `--forest`, danger/surface/border tokens) in Daylight custom properties and audit/remove dead prototype selectors from `shell.css` after verifying no page/test relies on them.
  - Resolve narrator names dynamically from the voice catalog rather than inline object literals in `storyboards/[id].jsx`.
  - Either integrate an accessible responsive upgrade of `StitchIllustration.jsx` (replacing `text-[9px]`/`text-[10px]` micro-text) where valuable or intentionally retire it while updating `tests/usability-improvements.test.tsx`.
  - Add page-appropriate `<meta name="description">` defaults/overrides in `_app.js`.
- **Acceptance Criteria**: Stylesheets share canonical Daylight CSS variables with zero unused legacy rules, narrator names reflect catalog metadata, `<meta name="description">` is rendered on every route, and `npm test` passes cleanly.

---

## Next-Build Remediation Roadmap

### Slice 1 — Critical Mobile, Touch Target & High-Impact CSS Fixes
- [x] **C1**: Extract shared `.btn` / button base styling outside `section button` so `/scheduled`, `/deletions`, `PublicationSchedule`, and `/dashboard` search/polling controls meet `>= 44px` targets cleanly.
- [x] **C2**: Scope `shell.css` mobile fixed-bottom `nav` rule strictly to the primary nav, add icons + readable single-line labels, and keep mobile account/settings reachable.
- [x] **C3**: Remove full-card `::after` overlay collision behind `LifecycleDelete` in `.compact-library`.
- [x] **CH1**: Define `.eyebrow` CSS and update stale Instagram publishing/scheduling helper copy.
- [x] **CH4**: Add accessible Daylight danger button styling across all five destructive confirmation actions.

### Slice 2 — Forms, Error Accessibility, Playback & Timezone Consistency
- [x] **CH2**: Upgrade error announcements (`role="alert"`, error placement, focus movement) across `create.jsx`, `settings.js`, `CaptionVariants.jsx`, `Versions.jsx`, and add password visibility toggle on `sign-in.jsx`.
- [x] **CH3**: Remove pre-disabled state on idle submit buttons (`create.jsx`, `storyboards/[id].jsx`, `publish/[id].jsx`, `Versions.jsx`); validate & focus feedback on submit, keeping in-flight lock.
- [x] **H1**: Unify workspace video player (`jobs/[id].jsx`, `publish/[id].jsx`) with Video.js v10 Daylight skin, sync `sceneDescriptions` seeking, style `StoryboardPreview` scrubber, and wire interactive scene beats on `storyboards/[id].jsx`.
- [x] **H2**: Route all workspace timestamps through a shared timezone-aware formatter respecting Settings preference.

### Slice 3 — Chrome Polish, Dialogs, Skeletons & Hygiene
- [x] **H3**: Replace `/preview` stub content, convert remaining internal `<a>` tags to `<Link>`, unify sub-page header links, and suppress redundant self-links on `/create`.
- [x] **M1**: Replace `window.confirm` in `storyboards/[id].jsx` with Daylight `<dialog>`, and replace `window.location.reload()` + raw UUID labels on `/deletions`.
- [x] **M2**: Add reserved skeleton states (`scheduled.jsx`, `InstagramConnection.jsx`, `publish/[id].jsx`) and quiet live-sync indicators.
- [x] **M3**: Consolidate CSS palette tokens, prune verified dead prototype CSS, derive narrator names from catalog, resolve `StitchIllustration.jsx` + `tests/usability-improvements.test.tsx`, and add `<meta name="description">` in `_app.js`.

## Verification Checklist
- [x] `npm run typecheck`
- [x] `npm test` (`147` passed, `13` opt-in Atlas DB tests skipped, including new [tests/ui-ux-remediation.test.tsx](../tests/ui-ux-remediation.test.tsx))
- [x] `npm run dashboard:build`
- [x] `node tests/landing-video.browser.mjs` (`17` Chrome checks passed)
- [x] `git diff --check`
- [x] Chrome inspection across desktop (`1440px`) and mobile (`390px` / `320px`) on live built routes (`/`, `/preview`, `/sign-in`), plus SSR/DOM regression verification across authenticated routes (`create`, `dashboard`, `storyboards`, `jobs/[id]`, `publish/[id]`, `scheduled`, `settings`, `deletions`)
