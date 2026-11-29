# FreeModel storyboard fallback

Gemini remains primary. FreeModel is an independent third-party gateway, not the OpenAI API. Its authenticated catalog on 29 November 2026 listed eight accessible models. Selected `gpt-6.2-astra` after it produced a valid five-scene binary-search storyboard in one call (83.08 seconds estimated). The moderate `gpt-6-luna` candidate timed out during the full storyboard test despite passing the small JSON probe. Model IDs and identity are reported by the gateway, not independently attested.

## Configuration

Set these server-side variables on the dashboard and planning/generation workers:

```dotenv
AI_PROVIDER=gemini
FREEMODEL_API_KEY=<dedicated FreeModel key>
FREEMODEL_MODEL=gpt-6.2-astra
FREEMODEL_FALLBACK_ENABLED=true
```

Use `AI_PROVIDER=freemodel` for an isolated provider test. Set `FREEMODEL_FALLBACK_ENABLED=false` to disable automatic routing. The API key alone enables the fallback by default. No client-side key or OpenAI SDK dependency is needed: the adapter uses Node fetch with OpenAI-compatible chat completion JSON at `https://freemodel.in/v1/chat/completions`.

## Routing and validation

Gemini unavailability (404/429/500/502/503/504), provider timeouts and invalid scene output can trigger FreeModel. Gemini authentication errors do not silently switch providers. At most two Gemini calls are used before reserving the remaining shared four-call budget for fallback. Once fallback starts, subsequent repairs stay on FreeModel. Every call also participates in the existing worker daily quota callback. Cancellation and the operation deadline apply to both providers.

FreeModel uses its dedicated Bearer credential, JSON object mode and the storyboard schema embedded in the prompt. Only a complete `stop` response is accepted. Output passes the same scene, cue, geometry, motion and script validators. No invalid plan is promoted to a preview. Keys are not mixed between providers, and redirects are rejected. Provider quota exhaustion fails without purchasing credits.

The topic and, for repairs/edits, scene plan and feedback are sent to FreeModel. Audio, video, Instagram tokens and user authentication credentials are not part of these requests. Brainstorm suggestions remain on their existing adapter; this change covers storyboard generation and editing plus the shared video planner.

## Deployment

Deploy the dashboard and workers from the same checkpoint. Adding a Vercel environment variable does not deploy code or enable the storyboard daemon. Existing worker hosting gaps remain separate.

## References

- https://freemodel.in/docs/chat-completions
- https://freemodel.in/models

## Verification

Authenticated model listing and a basic JSON chat request passed (HTTP 200). Mock HTTP regressions cover Gemini 503/invalid-output fallback, credential isolation, disabled routing, authentication failures, cancellation, truncated/invalid output, token exhaustion and the shared request cap. Full suite: 93 passed, 11 opt-in skipped. TypeScript and production build passed. See PROJECT_STATUS.md for live storyboard results and deployment status.

Live `gpt-6.2-astra` storyboard checks passed: binary search in one call (five scenes, 83.08s estimate) and illustrated water cycle in two calls (four scenes, 80.38s estimate). These are structured-plan validation results; browser visual QA, narration/rendering and production deployment are separate.
