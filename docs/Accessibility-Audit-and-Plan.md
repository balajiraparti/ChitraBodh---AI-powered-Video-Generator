# Chitrabodh accessibility audit and implementation plan

Initial audit: 2 December 2026. Updated: 4 December 2026
Target: WCAG 2.2 Level AA. Status: initial source audit and first remediation pass; not a conformance certification.

## Scope and method

Reviewed the shared Next.js shell, sign-in, settings, homepage and dialog, storyboard preview/editor, narrator selection, idea assistant, generation progress and recent animation changes. Inspected semantic markup, labels, interaction code and CSS. Ran focused render regressions, TypeScript and a production build. This is a bounded engineering audit, not an automated whole-site scan or a screen-reader evaluation. Authenticated workflows, third-party OAuth, all generated media and every responsive state have not been tested with assistive technology. Treat untested findings as verification tasks, not assumed passes.

Inclusive design means users can accomplish the same task with keyboard, touch, voice control, magnification or a screen reader, without needing sound, precise motion or color perception. Include people with disabilities in acceptance testing and compensate participants. Keep essential instructions available throughout animations and asynchronous work.

## Findings and first changes

| ID | Priority / users affected | Evidence and impact | Resolution / remaining acceptance |
|---|---|---|---|
| A01 | High; screen readers | No custom document declared the interface language. Pronunciation may use browser defaults. WCAG 3.1.1. | Added server-rendered html lang=en. Future non-English content needs accurate language tags; this does not claim generated content is English. |
| A02 | High; keyboard and screen readers | SPA shell had a skip link but no explicit route focus handoff; multiple routes shared a generic title. 2.4.2, 2.4.3, 2.4.6. | Added descriptive titles for storyboard, job, publish and preview routes; focus main after completed non-shallow, non-fragment navigation. Next's built-in route announcement remains. Verify actual screen-reader announcements and back navigation. |
| A03 | High; screen readers | Native homepage dialog lacked a programmatic title. 4.1.2. | Connected aria-labelledby to its heading. Native showModal, Escape and close form retained. Verify focus trap/return in supported browsers. |
| A04 | High; nonvisual scene review | Animated frame internals and repeated Play/range labels lacked scene context. 1.1.1, 4.1.2. | Grouped preview as named image, hid animated internals, made controls scene-specific and supplied range value text. Added keyboard-expandable narration/diagram-label text for playable previews. This is a partial alternative: spatial relationships and animation semantics still need reviewed descriptions. |
| A05 | Medium; motor and low vision | Homepage buttons could be 32px; preview slider lacked a large explicit hit area. Fixed bottom nav could obscure focused controls. 2.5.8, 2.4.11. | Minimum 44px height for homepage buttons and preview controls; scroll padding/margins reserve bottom navigation space. Verify widths, spacing, zoom and phone focus behavior. 44px is our product target, not the AA minimum of 24px subject to exceptions. |
| A06 | Medium; low vision | Focus styling existed but needed consistent final overrides and high-contrast treatment. 2.4.7, 1.4.11. | Added shared visible outline (`#005142`, >= 9:1 on white), forced-colors borders, and `--control-border` (`#76837b`, >= 3.7:1 on white/paper) for inputs, checkboxes, radio cards and buttons; darkened low-contrast badge/muted tokens. Full browser state contrast sweep remains required before a conformance claim. |
| A07 | Medium; cognitive and motor | Password length requirement was not described alongside the field. 3.3.2. | Added associated 12–128-character guidance; linked field-level `aria-invalid` and `aria-describedby` error/limit messages on sign-in, create, storyboard narration/feedback and publish description forms. |
| A08 | High; deaf/hard-of-hearing | Captions are optional and burned in; ready video has no selectable caption track in its player. | Implemented `GET/HEAD /api/v1/media-tracks/{id}` serving synchronized WebVTT captions (`<track kind="captions">`) and downloadable `.vtt`/`.txt` transcripts from retained `render.json` (respecting ownership and 2h expiry). Captions default on the track when burned-in captions are off. Live spoken sync review remains required. 1.2.2. |
| A09 | High; blind/low vision | Diagram-only meaning may not be spoken by generated narration. | Implemented deterministic `describeSceneVisuals` across `illustration`, `arrayStory`, `motion` and legacy scenes; exposed `<track kind="descriptions">`, inline `Transcript & visual scene descriptions` on ready videos, and richer visual descriptions in `StoryboardPreview`. Human evaluation of real generated explainers remains required. 1.2.3 and 1.2.5. |
| A10 | High; cognitive/motor | Two-hour media expiry and continuing polling may limit reading/download time. | Added `Pause live updates` / `Refresh status` controls on active job status polling without altering the server expiry rule. Retention-warning/extension product decisions remain open. 2.2.1, 2.2.2. |
| A11 | Medium; vestibular/keyboard | Scroll assembly has reduced-motion handling but layout switches during focus were not fully tested. | CTA now sits outside moving cards; focus there no longer changes the animation layout. Existing reduced-motion CSS preserved. Test OS preference changes, 200/400% zoom and keyboard traversal. 2.1.1; adopt 2.3.3 (AAA) voluntarily. |

Existing positive evidence: labeled auth fields with autocomplete, native radio groups for narrator selection, a skip link and named workspace navigation, text status labels alongside color, explicit silent scene playback controls, native video controls, no forced audio, existing progress live region and reduced-motion rules. These observations do not prove full workflow compliance.

## 4 December follow-up: idea assistant and new deletion dialog

Source review found that closing the idea assistant could leave focus in its hidden panel, and Enter in its multiline input triggered inference instead of inserting a line break. The close control now returns focus to Help me find an idea. Enter retains native textarea behavior; submission uses the explicitly labelled button. Choosing a suggestion continues to focus the topic field.

Added persistent, programmatically associated 1,000-character instructions and an invalid-state/recovery message when the inherited topic is too long. Successful suggestions now have a polite count announcement without reading every card. The empty topic explains why saving and preview are unavailable. These address parts of A07 and keyboard predictability; they do not complete the wider forms audit.

The newly implemented F18-A deletion dialog has an accessible name and description, Keep draft as initial focus, and an alert for errors. It uses native modal behavior and blocks dismissal during deletion. Keyboard focus return, screen-reader output, zoom and failure/retry behavior still require browser verification; source checks are not a substitute.

Verification: associated instructions, invalid state and Unicode length boundaries have render regressions. Actual focus return and live announcements remain manual acceptance tasks. No media, expiry or authentication policy changed. A08–A10 remain open: selectable caption tracks/transcripts, equivalent visual explanations/audio description and retention/timing review.

Timeline update: the 3–4 December assistive-technology milestone is not evidenced as complete. Carry it into the proposed 5–8 December window alongside form and dialog testing. Frontend engineer owns these code changes; QA accessibility lead owns NVDA/keyboard verification; product lead must still assign named people. The later media and disabled-user testing dates remain proposed, not completion claims.

## 5 December follow-up: caption tracks, visual descriptions, contrast and form associations

- **Selectable captions & transcripts (`A08`):** Added `src/accessibility-media.ts`, `dashboard/server/media-tracks.mjs` and `GET/HEAD /api/v1/media-tracks/{id}` to serve owner-scoped, two-hour-expiring WebVTT captions (`kind=captions`), visual scene description tracks (`kind=descriptions`) and plain-text transcripts (`kind=transcript`) from retained `render.json` (including sibling `renderKey` lookup for caption variants). Ready video players on `/jobs/[id]` and `/publish/[id]` attach `<track>` elements and offer `.vtt` and `.txt` downloads.
- **Deterministic visual descriptions (`A09`):** `describeSceneVisuals` generates structured descriptions of `illustration` objects/connectors/actions, `arrayStory` array operations, `motion` water-cycle phases and legacy diagram nodes/edges. Exposed via `<track kind="descriptions">`, an inline `Transcript & visual scene descriptions` disclosure on `/jobs/[id]`, and enhanced scene text in `StoryboardPreview`.
- **Contrast, 44px targets, reflow & error associations (`A05`–`A07`, `A10`):** Replaced `#bec9c4` interactive borders and `#83b5a1` storyboard focus outlines with contrast-verified tokens (`--control-border: #76837b`, >= 3.7:1 on white/paper; `#005142` focus outline, 9.3:1 on white), raised homepage `Create a video` and `<select>` controls to 44px minimum height, fixed 320px/400px reflow constraints, wired `aria-invalid`/`aria-describedby` across auth/create/storyboard/publish forms, and added `Pause live updates` / `Refresh status` on active job polling.
- **Still pending:** Live NVDA/VoiceOver/TalkBack walkthroughs, real-browser 200%/400% zoom and forced-colors checks, live audio/caption sync evaluation on real generated MP4s, and production deployment.

## Images and alternatives policy

Decorative images adjacent to equivalent text keep empty alt (for example the logo beside Chitrabodh); icon-font decorations remain aria-hidden. Meaningful screenshots and diagrams need purpose-specific descriptions, not filenames. Complex scene diagrams need a short name plus a structured long description describing objects, connections, changes and result. Do not invent descriptions unrelated to the approved storyboard. Validate AI-authored descriptions and let creators review them. Audit all preview, error, empty and mobile states, not only the homepage. Text embedded in illustrations must have a readable alternative and adequate contrast.

## Navigation and assistive-technology acceptance

- Keyboard: complete sign-up/sign-in, draft, brainstorm, scene edit/apply/discard, generate/cancel, playback/download and schedule without a mouse; visible focus never hidden by sticky content. Test Escape and focus return in dialogs, skip link, browser Back and direct route loading.
- NVDA + Chrome on Windows; VoiceOver + Safari on iOS/macOS; TalkBack + Chrome on Android. Check landmarks, page titles, headings, accessible names, errors, announcements and range controls. Add speech-input checks that visible labels match spoken control names.
- Reflow at 320 CSS px, 200% text zoom, 400% page zoom, increased text spacing, landscape and forced colors. Test each compact card and each form error. No two-dimensional scrolling except inherently spatial content.
- Contrast: measure computed foreground/background pairs in normal, selected, hover, disabled and focus states. Aim for 4.5:1 normal text, 3:1 large text and required non-text controls; do not rely on palette inspection alone.
- Audio/media: test muted playback, caption accuracy/timing, sound information, transcripts and visual meaning with the screen hidden. Evaluate actual generated examples including water cycle and algorithms.
- Async: slow connection, validation error, provider failure, cancellation race, expired media and cross-tab conflicts must retain input, explain recovery and avoid repetitive announcements.

## Delivery timeline and accountable roles

Proposed dates are planning targets, not assigned commitments. Team names were not provided: the product lead must assign an actual person to each role at kickoff. No invitation or message has been sent.

| Dates | Owner (role to assign) | Deliverable and exit condition |
|---|---|---|
| 2 Dec 2026 | Frontend engineer / implementation agent; QA reviewer | First remediation above, regression checks and documented gaps. Code review before release. |
| 3–4 Dec | QA accessibility lead + frontend engineer | Keyboard, NVDA and mobile audit of all creator routes; capture reproducible steps, browser/version, affected criterion and severity. Validate first fixes. |
| 5–8 Dec | Product designer + frontend engineer | Contrast/reflow/target-size fixes, field error association, stable dialog/focus behavior and optional motion preference. Verify 320px, zoom and forced colors. |
| 9–11 Dec | Media/backend engineer + content accessibility reviewer | Caption-track/transcript design and implementation; prototype meaningful scene descriptions; review retention/time-limit alternatives with product lead. No premature media compliance claim. |
| 12–15 Dec | QA lead + paid disabled-user participants | Complete representative tasks with assistive technology; retest fixes and prioritize barriers by task impact. |
| 16 Dec | Product lead + QA lead + engineering lead | Release gate: no unresolved task-blocking barriers, evidence for AA criteria within declared scope, documented exceptions and support route. Publish a truthful accessibility statement. |
| Every PR / monthly | Feature owner + QA lead | Semantic tests and accessibility scan in CI; manual keyboard review for changed interactions; monthly real-device smoke test and feedback triage. |

## Release and measurement

Add axe-core/Playwright or equivalent automated checks to authenticated test fixtures in the next QA slice; this checkpoint does not add or run that tooling. Automated scans cannot replace human checks of alternatives, focus order, captions or usability. Track blocking tasks, serious issues by route, regression rate, task completion and user feedback. Ship accessibility fixes with feature changes instead of relying on a final cleanup. Keep a maintained support channel and publish known limitations with target dates.

Do not claim WCAG conformance until a full evaluation of the declared scope is complete. WCAG is the engineering target; applicable legal obligations depend on markets and contracts and require separate assessment.

## Standards references

- WCAG 2.2 normative standard: https://www.w3.org/TR/WCAG22/
- W3C Understanding index: https://www.w3.org/WAI/WCAG22/Understanding/
- Focus not obscured: https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum
- Target size: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum
- Captions: https://www.w3.org/WAI/WCAG22/Understanding/captions-prerecorded.html

## Verification record

Source findings above were collected before changes. Automated results and remaining browser checks are recorded in PROJECT_STATUS.md with the implementation checkpoint. No live production deployment, full assistive-technology evaluation or formal conformance report is implied.
