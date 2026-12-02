# Chitrabodh animation guidelines

Date: 1 December 2026
Status: Slices A–C and the slice D homepage illustration implemented; remaining browser acceptance, real sample-video playback and slice E remain pending.
Audience: Product designers, frontend engineers and QA.
Scope: Public homepage, creator dashboard, storyboard editor, generation progress and publishing screens. Generated MP4 animation remains governed by the renderer and approved storyboard; the relationship is defined below.

## 1. Recommended direction

Use restrained, purposeful movement throughout the workspace, with a small number of expressive demonstrations on the homepage. The visual idea is **frames becoming an explanation**: a frame appears, its contents become organized, and an insight becomes clear. This connects directly to Chitrabodh's three-frame Moving Chitra mark and its educational purpose.

Preserve Daylight Studio's warm paper background, forest-green controls, readable typography and simple diagrams. Motion should explain a change of state or show a relationship. It should never make a creator wait to read, edit, cancel or download.

The following comparison is a product-design assessment, not a benchmark or a claim that one style is universally best.

| Direction | Character | Best placement | Decision |
|---|---|---|---|
| Calm studio motion | Short fades, small movements, clear selection and state changes | My videos, forms, settings, scheduling | Default |
| Diagram choreography | Shapes assemble in sequence; arrows connect an explanation | Homepage example, scene preview, first-run teaching | Signature accent |
| Expressive physics | Spring movement, bounce, overshoot | Consumer celebrations and playful navigation | Do not use in the editing workspace; unnecessary movement for repeated tasks |
| Cinematic immersion | Camera movement, parallax, large zooms, scroll-driven sequences | Entertainment campaigns | Exclude from this product's UI |

Carbon distinguishes productive motion from occasional expressive moments; that distinction informs this recommendation. Chitrabodh's exact tokens and component behavior below are original product choices. [Carbon motion](https://www.carbondesignsystem.com/building-blocks/foundations/motion/overview)

Material's current motion direction includes physics-based standard and expressive schemes, with different amounts of bounce. We will use predictable CSS timings initially rather than adopting a physics engine for simple controls. [Material motion](https://m3.material.io/styles/motion)

## 2. Brand and existing implementation

Use [Daylight Studio](DESIGN.md), [Moving Chitra](Moving-Chitra-Logo.md) and the existing screen inventory as the visual authority. The exploratory `brand-tokens.json` is marked exploration-not-approved; do not use it to introduce a different palette.

| Element | Treatment |
|---|---|
| Background | Warm paper `#fbf9f3`; stays still |
| Controls and active state | Forest `#005142` and leaf `#126b58` |
| Surface boundaries | Existing `#bec9c4` strokes; avoid animated glowing borders |
| Logo accent | Gold `#F0B51F` stays within approved artwork; not a universal success color |
| Typography | Existing fonts, sizes and weights; no character scrambling, typewriter headlines or bouncing text |
| Navigation logo | Static, consistent with existing logo guidelines |
| Homepage illustration | Small, legible diagram motion inside a bounded canvas |

Current UI uses scattered CSS transitions, including an imported `transition-all` utility. There is no product-wide motion contract. The new compact My videos cards must retain their bounded height; do not animate their height or expand the full topic on hover.

## 3. Motion principles

1. Respond immediately. Visual feedback starts on interaction; animation never delays the request or navigation.
2. Preserve context. Keep selected scenes, scroll position and typed feedback stable during updates.
3. Show true state. A spinner means waiting, not successful generation. Only a server-confirmed result can show Ready, Connected or Published.
4. Keep reading surfaces still. Narration text, captions, form labels and scene instructions do not move while being read or edited.
5. Use one focal event at a time. Do not animate a modal, background cards and a toast simultaneously for decoration.
6. Support interruption. Rapid interactions should settle on the latest valid state without queued animation backlogs.
7. Make the final state useful without animation. JavaScript failure or reduced motion must not leave content invisible.

## 4. Tokens and movement limits

These are starting specifications to validate with users. They are not copied platform requirements.

| Token | Value | Purpose |
|---|---|---|
| `--motion-instant` | 0ms | Focus, validation text, expiry and security state |
| `--motion-fast` | 120ms | Hover, press feedback, icon state |
| `--motion-base` | 180ms | Small panels, status color changes, toast entrance |
| `--motion-enter` | 240ms | Dialog or scene preview entrance |
| `--motion-feature` | 360ms | A single meaningful illustration step |
| `--motion-ease-standard` | `cubic-bezier(.2,0,0,1)` | Settle gently into place |
| `--motion-ease-exit` | `cubic-bezier(.4,0,1,1)` | Dismiss a small overlay |
| `--motion-ease-linear` | `linear` | Measured progress or explicit playback |

Use a maximum 2px hover lift, 8px panel entrance and 12px desktop dialog entrance. Mobile dialog travel is at most 8px. Optional button press scale is 0.99; never shrink the entire form or card. No overshoot in workspace controls. Fade out overlays in 120ms; enter in 180–240ms.

Allow up to 40ms stagger between at most four decorative homepage items. Never stagger a full library, delay tab order, or replay entrances when polling refreshes a row. Normal workflow animations should finish within 240ms. Longer diagram sequences need a separate bounded specification.

## 5. Component behavior

| Surface and trigger | Standard motion | Reduced motion | Functional rules |
|---|---|---|---|
| Button hover/press | 120ms color transition; optional 0.99 press scale | Color change only, no scale | Touch has no hover requirement; disabled buttons never pulse |
| Keyboard focus | Immediate visible outline | Same | Never fade focus in or hide it behind movement |
| My videos card hover | Border change, optional 2px lift on fine pointers | Border change only | Card height and title length stay fixed; no auto-playing thumbnail |
| Library pagination | New records appear without moving existing ones | Same | Stable keys; preserve scroll and focus on Load more |
| Route navigation | Keep shell still; optional 120ms content fade | Immediate | Do not delay navigation for an exit animation; move focus to page heading according to navigation semantics |
| Menu/popover | 180ms fade with 4px movement from trigger | Immediate | Correct focus and Escape behavior; closed content is not focusable |
| Dialog | Backdrop fade 180ms, panel 8–12px entrance 240ms | Immediate panel and backdrop | Trap focus, label dialog, restore focus on close; background inert |
| Disclosure | Immediate layout expansion with optional 120ms inner fade | Immediate | Do not collapse focused content without moving focus safely |
| Save draft | Static Saving label, then a small check appears in 120ms | Immediate check and text | Show Saved only after persistence; do not disable unrelated reading |
| Brainstorm ideas | Loading text; show all returned suggestions together with optional 180ms fade | Immediate | No typewriter simulation; response count follows the API |
| Scene selection | Border/selection indicator changes in 120ms; preview crossfades 180ms | Immediate preview swap | Scene titles and edit field remain stable; no automatic playback |
| AI scene edit pending | Keep old scene visible; static Editing label in reserved space | Same | Display candidate only after validation; do not overwrite original before Apply |
| Candidate comparison | 180ms fade between explicitly selected views | Immediate | Side-by-side on desktop where useful; labeled toggle on narrow screens |
| Apply accepted edit | Brief border emphasis, 180ms | Immediate success label | Update from server result; preserve other scenes and undo/recovery contract |
| Render stage change | Check icon and active-row color settle in 180ms | Immediate | Do not animate all six stages on every poll |
| Ready video | One 240ms check reveal; display player and download action immediately | Static check | No confetti, forced audio or automatic modal |
| Instagram connection | Pending label; static Connected state after callback confirmation | Same | The external OAuth page owns its own animations |
| Schedule confirmation | 180ms fade for receipt | Immediate | Show selected account and absolute date/time; only after confirmed save |
| Error, cancellation, expired media | Immediate text and actions | Same | No shake, red flash, celebratory animation or artificial waiting |
| Toast | 180ms fade and 4px entrance; 120ms exit | Immediate | Nonessential success only; important errors remain inline and persistent |

## 6. Signature homepage sequence

Create one bounded illustration showing a topic becoming three scene cards. Do not animate the navigation logo itself.

| Time | Visible action |
|---|---|
| 0–240ms | First outline frame fades in with 8px movement |
| 200–560ms | Two additional frames settle into a tidy sequence |
| 560–920ms | One simple icon appears inside each frame; labels stay readable |
| 920–1280ms | A connector is revealed between frames |
| 1280–1600ms | Final insight accent appears; all elements settle |
| After 1600ms | Static finished illustration with optional Replay control |

Run once when the illustration first enters view. Reserve its full space before loading. A failure to initialize shows the finished static artwork. Reduced motion shows that artwork immediately. Replay is explicit; no infinite float, pulsing glow or perpetual diagram loop. A real sample-video preview is a separate click-to-play control with native playback and captions controls, not this decorative sequence.

## 7. Storyboard preview and exported video

The editor has two distinct layers: interface motion and educational scene motion. Interface tokens above must never alter approved scene timing, narration alignment or the generated MP4.

A scene opens on a representative static frame, not an empty first frame. Offer Play scene and Pause controls; playing a scene is explicit and stops when switching scenes, leaving the page, or hiding the tab. If scrubbing is supported, seeking displays the requested frame immediately without easing the timeline. Preserve stable object identifiers so a revision does not arbitrarily reposition unchanged objects.

Preview geometry, object positions, labels, order and semantic actions must come from the same scene data and renderer as export. Before voice generation, timing is an estimate and must be labeled as such; final word alignment may change timing. The storyboard preview remains silent and without burned-in captions by default, consistent with the requested review workflow. Final video uses the chosen narration and captions settings.

Educational examples: water-cycle arrows follow evaporation and rainfall; array cells highlight the actual inspected index before the search pointer advances. These are scene semantics generated and validated through the existing planning pipeline, not hard-coded decorative UI templates. Avoid moving all diagram objects simply to make a scene look busy.

Reduced UI motion must not silently rewrite the exported video. It changes autoplay and interface behavior. A future accessible-output mode would need its own product specification and explicit creator choice.

## 8. Async truth and recovery

The canonical generation flow remains queued → planning → narration → animating → finishing → uploading → succeeded, with cancellation and failure branches. Animation consumes state; it does not drive state.

- Queued: show a static queue label. If heartbeat is stale, explain that processing is offline and the request is saved. Never show a moving progress bar suggesting work is occurring.
- Planning/narration: use named stages without fabricated percentages or countdowns. Keep Cancel available when the server permits it.
- Animating: show only reported render progress. A bar may interpolate to the latest value over at most 180ms and must stop there. Label it Render progress, not overall completion.
- Checking export/uploading: keep their own status. Render reaching 100% is not Ready.
- Poll failures: retain the last known state with a connection notice. Do not reset progress to zero or celebrate success.
- Duplicate clicks/retries: keep the idempotency key and backend admission rules; do not create a fresh job when an animation restarts.
- Race between cancel and completion: render the server's terminal result, not the last clicked button's optimistic state.
- Expiry: remove media access immediately at the real deadline; no exit animation extends playback or download access.
- Back/forward navigation and hydration: do not replay old success effects or mark a request complete because a transition finished.

## 9. Accessibility contract

Honor `prefers-reduced-motion` from the first render. Essential information must remain available when motion is disabled. WCAG 2.3.3 addresses disabling nonessential interaction-triggered animation at Level AAA; adopt it as a product requirement without claiming full AAA conformance. [W3C animation from interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions)

Automatically moving content lasting more than five seconds alongside other content needs pause, stop or hide unless essential. Automatically updating information has a separate requirement without the same five-second exception. Use static decorative loading indicators and provide a way to pause nonessential list refreshes or refresh manually while retaining correct server-side expiry enforcement. [W3C pause, stop, hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide)

Do not flash content. Never rely on color or movement alone for status. Use text and icons. Announce stage changes through a polite live region, not every percentage or animation frame. Important errors can use an alert without moving focus unexpectedly. Keep touch targets at least 44px as a product standard, even when their visible icon moves.

Proposed future preference: System / Reduce motion in Settings, initially device-local. System is the default; Reduce always reduces motion. A user setting must not force full motion against an OS reduced-motion preference. If local storage fails, fall back to the OS preference. Avoid a first-paint motion flash by making the base styles static and enabling effects only inside `no-preference` rules.

## 10. Frontend implementation approach

Start with CSS transitions/keyframes and existing React state. No new animation dependency is needed for cards, buttons, status changes or simple panels. Use small named classes and a shared `dashboard/pages/motion.css` when implementation begins; import it after the existing utility styles so reduced-motion overrides remain effective. Avoid changing generated Stitch utility files to implement product-wide behavior.

Use SVG for the one-off homepage diagram, with a static accessible description and decorative child shapes hidden from assistive technology. Add a third-party animation library only when a specific component needs complex interruptible layout or presence handling. Motion for React provides reduced-motion configuration and hooks if that need arises; its global setting does not replace per-component media and accessibility decisions. [Motion accessibility](https://motion.dev/docs/react-accessibility)

Illustrative CSS contract, not a shipped implementation:

```css
:root {
  --motion-fast: 120ms;
  --motion-base: 180ms;
  --motion-enter: 240ms;
  --motion-ease-standard: cubic-bezier(.2,0,0,1);
}

/* The unenhanced state is visible and usable. */
.motion-panel { opacity: 1; transform: none; }

@media (prefers-reduced-motion: no-preference) {
  html:not([data-motion="reduce"]) .motion-panel[data-entering="true"] {
    animation: panel-in var(--motion-enter) var(--motion-ease-standard);
  }
  @keyframes panel-in {
    from { opacity: 0; transform: translateY(8px); }
    to { opacity: 1; transform: none; }
  }
}

@media (prefers-reduced-motion: reduce) {
  .motion-panel { animation: none; transition: none; transform: none; }
}
html[data-motion="reduce"] .motion-panel {
  animation: none; transition: none; transform: none;
}
```

Do not use `transition: all`. Name the properties. Avoid business logic attached to `animationend`, because reduced motion or interruption can prevent that event. Semantic dialog state, focus, network requests and cleanup must work independently. Stop listeners, timers and animation frames on unmount; respond to OS preference changes during the session.

## 11. Performance and responsive behavior

Prefer opacity and transforms for animated geometry; changing layout or paint-heavy properties can cost more work. Profile the real component rather than assuming that CSS automatically makes an effect cheap. Do not apply `will-change` to every card permanently. [web.dev animation performance](https://web.dev/articles/animations-guide)

Chitrabodh targets: no animation-induced layout shift; no deliberate delay on input handling; smooth interaction on a representative mid-range phone; no continuous decorative animation when the page is idle. Aim for 60fps during short transitions, and record dropped frames in browser traces rather than claiming a guarantee. Proposed first-slice budget: zero added JavaScript animation-library bytes and no new raster animation assets.

Keep card dimensions reserved. Use `object-fit: contain` for video previews where cropping could hide diagram content. No hover-only actions; provide the same controls by touch and keyboard. Pause offscreen educational previews and when `document.hidden` becomes true. Do not animate long lists on refetch or run every thumbnail at once. Support 320px-wide screens, portrait/landscape changes and 200% zoom without clipping focus or controls.

## 12. Delivery slices and acceptance gates

| Slice | Scope | Finish condition |
|---|---|---|
| A | Shared tokens, reduced-motion policy, buttons and compact My videos cards | No layout shift, keyboard focus visible, OS preference respected, no new dependencies |
| B | Storyboard scene selection, pending edits and candidate apply | Old scene retained while pending, approved data unchanged by UI motion, interrupted edits recover |
| C | Generation stages, Ready and failure feedback | Progress matches server; offline and expiry states remain truthful; no repeated announcements |
| D | Homepage signature illustration and explicit sample playback | One bounded sequence, replay/pause behavior verified, static fallback available |
| E | Scheduling, connection and optional motion setting | Server-confirmed receipts, reconnection guidance, preference persists without hydration flash |

Do not combine all slices into a large visual rewrite. Start with A, review desktop and phone recordings, then proceed to B/C. Keep publishing and rendering functionality intact. Track implementation separately from approval of this guideline in PROJECT_STATUS.md.

## 13. QA checklist

| Scenario | Expected result |
|---|---|
| OS reduced motion before page load and changed while open | Nonessential movement absent/stops; no hidden content or lost focus |
| Optional Reduce setting and unavailable local storage | Reduce wins; storage failure falls back safely |
| Keyboard-only navigation and Escape | Same actions as pointer; focus never waits for animation |
| Rapid clicks, repeated scene selection, double submit | Latest valid UI state wins; one backend operation under existing admission rules |
| 20+ library items and pagination | Existing cards stay still; no full-list entrance replay; scroll preserved |
| Slow provider, 503, invalid plan, worker offline | Accurate inline status; no fake progress or disappearance of saved input |
| Cancel during narration/render; navigate away and return | Server outcome restored; no orphaned visual busy state |
| Render 100%, then upload fails | No Ready/download claim until artifact commit succeeds |
| Expiry while previewing | Access closes on schedule and a clear recovery action appears |
| Storyboard edit apply/discard and concurrent revision conflict | No silent overwrite; unchanged scenes remain unchanged |
| OAuth redirect/reconnect and scheduling errors | No Connected/Published animation before confirmation |
| 320/390/768/1280px layouts, 200% zoom | No horizontal overflow, clipped titles/actions or moving touch targets |
| Hidden tab and route unmount | Decorative work stops; server work continues independently |
| Chrome/Brave, Firefox, Safari and a real phone | Functional static fallback; timing and playback controls checked |
| JavaScript delayed/disabled where supported | Server-rendered content readable; no permanent opacity-zero surfaces |

Capture before/after desktop and mobile recordings, a reduced-motion recording, accessibility observations and a browser performance trace for the busiest interaction. Record browser/device, commit, data fixtures and outcomes. Automated checks should cover functional state and preference behavior; reserve visual timing judgment for human review. This document does not assert that these future implementation checks have passed.

## 14. Design handoff template

Each animated component specification must name: user intent; trigger; start/end states; duration/easing tokens; maximum displacement; reduced-motion replacement; focus behavior; loading/error/cancel states; mobile behavior; data source of truth; interruption handling; and acceptance evidence. Include an annotated still plus a short normal/reduced-motion recording. Avoid descriptions such as “make it smooth” without measurable behavior.

For Stitch prompts: “Use Chitrabodh Daylight Studio, warm paper and forest green, compact stable cards, restrained 120–240ms interactions, no bounce or glow. Show default, hover/focus, pending, success and error states. Keep layout usable with motion disabled. Show static storyboard scenes with explicit playback controls.” Static design screens are references for these states; they do not prove runtime animation behavior.

## 15. Implementation checkpoint — slice A

`dashboard/pages/_app.js` imports `motion.css` after existing styles. The pipeline is CSS tokens → explicitly scoped component transitions → OS preference gate → immediate static fallback. No animation library, event handlers, frame loop or backend change is introduced.

- Buttons, action links, account links and navigation transition only background, border and text colors in 120ms. Disabled controls have no transition.
- Compact library cards transition their border and translate vertically by at most 2px on fine-pointer hover. Card dimensions, content and focus outlines do not animate. Pagination and polling have no entrance animation to replay.
- Reduced motion is respected before hydration and when the OS preference changes. The future `html[data-motion="reduce"]` hook also disables these transitions, but this checkpoint does not add a Settings preference.
- Scope excludes `.sb-canvas` and generated scene contents. Exported video timing remains independent. No queue progress or completion is synthesized.

Before release, verify mouse hover, touch, keyboard focus, live reduced-motion changes, 320/390/1280px layouts and pagination in a browser. Slices B–E retain their separate finish conditions above; do not report the entire motion specification as delivered by this foundation.

## 16. Implementation checkpoint — slice B

Selected scene artwork fades from 65% to full opacity over 180ms when the scene ID or saved revision changes. The canvas keeps its reserved dimensions; its text fields and playback controls do not animate or remount. Proposed comparisons use the same bounded reveal keyed to the candidate ID. These are entrances, not overlapping crossfades. Reduced motion and the reduce attribute show the final state immediately.

Polling identical plan content no longer resets playback. Changing the selected scene or plan still pauses and resets the preview; hiding the browser tab pauses it, and unmounting cancels its animation frame. Playback remains explicit and silent. Pending edits keep saved scenes visible with a compact static notice and Cancel action instead of a large skeleton. Initial planning retains its static skeleton. Apply/discard feedback follows a successful server response; animation events never apply edits.

Acceptance still requires a browser walkthrough: play through multiple polls; switch scenes rapidly; hide/show the tab; test reduced motion; apply/discard/cancel with slow or failed requests; confirm fields and keyboard focus remain stable. The existing backend candidate isolation and approved-plan validation remain unchanged.

## 17. Implementation checkpoint — slice C

Generation stage rows and markers transition only their colors over 180ms. Stable stage keys prevent polling from replaying entrances. A labeled Render progress bar accepts only server-reported integer percentages between 0 and 100 while actively animating; its scale settles to each value over 180ms. Queue, planning, narration, checking and uploading do not display fabricated percentages. The bar explicitly states that export checks and upload follow rendering.

A decorative checkmark fades in over 240ms when a job that was active at page entry becomes succeeded with available media. Opening an already-ready job shows a static check. Playback and download remain immediately available; errors, cancellation and expiry have no exit delay. The status live region announces stage or terminal text, not every percentage. Reduced motion uses immediate final states. No polling schedule, worker behavior, media expiry or cancellation API changes.

Automated coverage verifies valid/invalid percentages, no bar outside active rendering, no premature Ready at 100%, static check on an initially ready page, offline queue messaging and expired media removal. Browser checks for completion during polling, reconnects, reduced motion and mobile layout remain required before visual sign-off.

## 18. Implementation checkpoint — homepage illustration

IdeaSequence renders a bounded water-cycle storyboard illustration beneath the homepage topic prompt. Three frames, sunlight/cloud/rain diagrams, connectors and a final check settle over 1.6 seconds. It starts once on entering view; Replay explicitly restarts it and Stop immediately shows the finished artwork. Leaving the viewport or hiding the tab stops the sequence without replaying on return. Timers, observer and listeners clean up on unmount. The SVG has an accessible description and always-readable scene labels.

The server-rendered fallback is the complete static image. OS reduced motion disables playback and CSS effects; preference changes stop active motion. Missing IntersectionObserver leaves a static illustration with explicit Replay available after initialization. No external assets, animation library, audio or provider calls were added. Existing illustrated topic previews remain separate. Real generated sample-video playback is still pending and is not claimed by this illustration.

Verified in local Brave: rendered desktop composition, Replay, Stop, and data-playing=false with the completed still. Production build, TypeScript, six dashboard checks and one static-fallback test passed. Phone layouts, live OS-preference changes, hidden-tab/offscreen behavior and performance recordings remain to be verified in a browser.

## 19. Thread of Understanding — scroll direction

The homepage now uses UnderstandingThread instead of the timed IdeaSequence in the hero. A normal-flow section connects Idea, Storyboard and Explainer with a forest-green SVG stroke over a muted track. Labels and diagrams stay readable at every scroll position. The section uses its own viewport-relative progress, clamps it to 0–1 and maps it directly to a normalized SVG dash offset; reverse scrolling retracts it. Numbered nodes emphasize milestones and gold marks the illustrated final output. This is a product illustration, not job progress or a generated export.

The responsive layout stacks text and illustrations on phones, retaining a narrow vertical connector. There are no sticky stages, scroll capture, loops, external dependencies or provider calls. One requestAnimationFrame is scheduled per batch of scroll/resize events; resize and preference observers keep geometry current and clean up on unmount. OS reduced motion or the device preference hook shows the complete line. Static HTML/CSS also shows the finished composition before enhancement. Desktop/mobile visual and reduced-motion walkthroughs are required before release.

## 20. Fluid assembly direction (supersedes the vertical journey)

The homepage now consolidates the journey and old three-step cards into a single Stack → Story → Screen section. On desktop windows at least 900px wide and 700px tall, a 240svh section contains a sticky stage. Cards separate horizontally from a shallow rotated stack in offset scroll intervals, using smoothstep easing. Curved SVG connections stretch with the spread; a green point advances along each path and borders highlight as milestones are reached. Later, decorative Topic/Scenes/Voice tiles travel on curved arcs into the measured position of the output mockup and a gold check appears. This is an illustrated process, not a rendered sample video.

Delays are offsets in scroll progress, not timer queues or physical time guarantees. Reverse scrolling reverses the same geometry. Only transforms and SVG attributes change; no new dependency or background animation loop is added. Text remains in the cards rather than flying into the output. Keyboard focus inside the section switches to the static expanded layout so the CTA is accessible. Narrow/short windows and reduced motion use expanded static cards with no pinned scrolling. Phones stack cards vertically; horizontal connector graphics are omitted there. The former timed illustration remains unused and the duplicate static three-step block is removed.

Acceptance: desktop stack/expanded states observed in local Brave; three unit/render checks cover fallback, bounded progress and stagger/reverse phase calculations. Phone, live reduced-motion, keyboard layout switching and motion performance recordings remain pending.
# Accessibility checkpoint — 2 December 2026

Keep the Create your explainer CTA beneath the card assembly, outside moving cards. Keyboard focus on this CTA must not switch the assembly layout. Preserve reduced-motion alternatives and visible focus; validate zoom and assistive-technology behavior against the [accessibility plan](../Accessibility-Audit-and-Plan.md).
