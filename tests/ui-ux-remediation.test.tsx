import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { existsSync, readFileSync } from 'node:fs';
import { RouterContext } from 'next/dist/shared/lib/router-context.shared-runtime';
import { demoPlan } from '../src/fixtures';
// @ts-ignore Dashboard modules are plain JavaScript.
import { formatWorkspaceTime } from '../dashboard/lib/time.mjs';
// @ts-ignore Dashboard component is plain JavaScript.
import WorkspaceVideoPlayer from '../dashboard/components/WorkspaceVideoPlayer';
// @ts-ignore Dashboard component is plain JavaScript.
import DeleteDraft from '../dashboard/components/DeleteDraft';
// @ts-ignore Dashboard component is plain JavaScript.
import LifecycleDelete from '../dashboard/components/LifecycleDelete';
// @ts-ignore Dashboard component is plain JavaScript.
import InstagramConnection from '../dashboard/components/InstagramConnection';
// @ts-ignore Dashboard component is plain JavaScript.
import Versions from '../dashboard/components/Versions';
// @ts-ignore Dashboard component is plain JavaScript.
import { ScheduleActions } from '../dashboard/components/PublicationSchedule';
// @ts-ignore Dashboard component is plain JavaScript.
import LandingVideo from '../dashboard/components/LandingVideo';
// @ts-ignore Dashboard page is plain JavaScript.
import Create from '../dashboard/pages/create';
// @ts-ignore Dashboard page is plain JavaScript.
import SignIn from '../dashboard/pages/sign-in';
// @ts-ignore Dashboard page is plain JavaScript.
import Publish from '../dashboard/pages/publish/[id]';
// @ts-ignore Dashboard page is plain JavaScript.
import Preview from '../dashboard/pages/preview';
// @ts-ignore Dashboard page is plain JavaScript.
import Scheduled from '../dashboard/pages/scheduled';
// @ts-ignore Dashboard page is plain JavaScript.
import Deletions from '../dashboard/pages/deletions';
// @ts-ignore Dashboard page is plain JavaScript.
import Storyboard from '../dashboard/pages/storyboards/[id]';

const router: any = {
  pathname: '/test',
  route: '/test',
  query: {},
  asPath: '/test',
  isFallback: false,
  push: async () => true,
  replace: async () => true,
  prefetch: async () => {},
};

test('C1-C3 & M3: CSS scoping, shared buttons, card safety, and dead prototype removal', () => {
  const shell = readFileSync('dashboard/pages/shell.css', 'utf8');
  const daylight = readFileSync('dashboard/pages/daylight.css', 'utf8');
  const app = readFileSync('dashboard/pages/_app.js', 'utf8');

  assert.doesNotMatch(shell, /section button\{/);
  assert.match(shell, /#daylight>header>nav\{position:fixed;bottom:0/);
  assert.doesNotMatch(shell, /\.demo-dialog|\.poster\{|\.array\{/);
  assert.match(daylight, /#daylight button\{[^}]*min-height:44px/);
  assert.match(daylight, /#daylight button\.btn-danger-solid/);
  assert.match(daylight, /\.eyebrow\{/);
  assert.doesNotMatch(daylight, /\.compact-library h2 a::after/);
  assert.match(daylight, /\.compact-card-actions/);
  assert.match(app, /<meta name="description"/);
  assert.match(app, /nav-label-short/);
  assert.equal(existsSync('dashboard/components/StitchIllustration.jsx'), false);
});

test('CH1-CH4: Instagram copy, password visibility toggle, non-pre-disabled submits, and danger emphasis', () => {
  const ig = renderToStaticMarkup(<InstagramConnection />);
  assert.match(ig, /class="eyebrow">CONNECTED ACCOUNTS/);
  assert.match(ig, /ui-skeleton-block/);
  assert.doesNotMatch(ig, /added in the next features/);

  const signIn = renderToStaticMarkup(
    <RouterContext.Provider value={{ ...router, pathname: '/sign-in' }}>
      <SignIn />
    </RouterContext.Provider>,
  );
  assert.match(signIn, /aria-label="Show password"/);
  assert.match(signIn, /aria-pressed="false"/);

  const createEmpty = renderToStaticMarkup(
    <RouterContext.Provider value={{ ...router, pathname: '/create' }}>
      <Create initial={null} seed={null} voices={[{ id: 'adam', name: 'Will', available: true }]} activeJobId={null} />
    </RouterContext.Provider>,
  );
  assert.match(createEmpty, /<button type="button" class="action">Preview storyboard<\/button>/);
  assert.match(createEmpty, /<button class="action">Save draft<\/button>/);

  const versions = renderToStaticMarkup(
    <RouterContext.Provider value={router}>
      <Versions job={{ jobId: 'j1', projectId: 'p1', versionId: 'v1', projectRevision: 1, mediaAvailable: true, versions: [{ id: 'j1', number: 1, state: 'succeeded' }] }} />
    </RouterContext.Provider>,
  );
  assert.match(versions, /<button class="action">Create revised video<\/button>/);

  const publish = renderToStaticMarkup(
    <Publish job={{ jobId: 'j1', mediaAvailable: true, mediaUrl: '/api/v1/media/a', captions: true, expiresAt: '2026-12-05T02:00:00Z' }} artifactId="a" versionNumber={1} timezone="Asia/Kolkata" />,
  );
  assert.match(publish, /<button type="button" class="action">Post to Instagram<\/button>/);
  assert.match(publish, /ui-skeleton-block/);
  assert.match(publish, /Asia\/Kolkata/);

  const draftDel = renderToStaticMarkup(<DeleteDraft draft={{ id: 'd1', revision: 1 }} disabled={false} onBusy={() => {}} onDeleted={() => {}} />);
  assert.match(draftDel, /btn-danger/);
  assert.match(draftDel, /btn-danger-solid/);

  const lifeDel = renderToStaticMarkup(<LifecycleDelete project={{ id: 'p1', revision: 1, topic: 'Optics' }} onDeleted={() => {}} />);
  assert.match(lifeDel, /btn-danger/);
  assert.match(lifeDel, /btn-danger-solid/);

  const schedAct = renderToStaticMarkup(<ScheduleActions publication={{ id: 'pub1', state: 'scheduled', dueAt: '2026-12-05T10:00:00Z', expiresAt: '2026-12-05T12:00:00Z', timezone: 'UTC', revision: 1, username: 'demo' }} refresh={() => {}} />);
  assert.match(schedAct, /btn-danger[^>]*>Cancel post/);
});

test('H1-H3 & M1-M2: workspace video player, timezone helper, interactive preview, Next links, and dialog replacement', () => {
  const ist = formatWorkspaceTime('2026-12-05T10:30:00Z', 'Asia/Kolkata');
  assert.match(ist, /Asia\/Kolkata/);
  assert.match(formatWorkspaceTime('2026-12-05T10:30:00Z', 'UTC'), /UTC$/);

  const player = renderToStaticMarkup(
    <WorkspaceVideoPlayer
      src="/api/v1/media/sample"
      tracksAvailable
      captionsTrackUrl="/api/v1/media-tracks/sample?kind=captions"
      descriptionsTrackUrl="/api/v1/media-tracks/sample?kind=descriptions"
      defaultCaptions
    />,
  );
  assert.match(player, /cb-workspace-vjs/);
  assert.match(player, /<video[^>]+src="\/api\/v1\/media\/sample"/);
  assert.match(player, /<track kind="captions"/);

  const indexSrc = readFileSync('dashboard/pages/index.js', 'utf8');
  const landingSrc = readFileSync('dashboard/components/LandingVideo.jsx', 'utf8');
  const threadSrc = readFileSync('dashboard/components/UnderstandingThread.jsx', 'utf8');
  assert.doesNotMatch(indexSrc, /<a\b/);
  assert.doesNotMatch(threadSrc, /<a\b/);
  assert.doesNotMatch(landingSrc, /Resume video|Pause video|Watch with sound|Open video/);
  const landingHtml = renderToStaticMarkup(<LandingVideo />);
  assert.doesNotMatch(landingHtml, /Resume video|Open video/);

  const previewHtml = renderToStaticMarkup(<Preview />);
  assert.doesNotMatch(previewHtml, /empty-frames|<i\/>/);
  assert.match(previewHtml, /How your storyboard comes together/);
  assert.match(previewHtml, /sb-preview/);

  const scheduledHtml = renderToStaticMarkup(<Scheduled />);
  assert.match(scheduledHtml, /ui-skeleton-block/);

  const deletionsHtml = renderToStaticMarkup(
    <Deletions items={[{ id: '12345678-1234-1234-1234-1234567890ab', state: 'pending', createdAt: '2026-12-05T00:00:00Z' }]} after={null} timezone="Asia/Kolkata" />,
  );
  assert.match(deletionsHtml, /Ref #12345678/);
  assert.match(deletionsHtml, /Asia\/Kolkata/);
  assert.doesNotMatch(readFileSync('dashboard/pages/deletions.jsx', 'utf8'), /window\.location\.reload/);

  const sbSrc = readFileSync('dashboard/pages/storyboards/[id].jsx', 'utf8');
  assert.doesNotMatch(sbSrc, /window\.confirm/);
  assert.doesNotMatch(sbSrc, /adam:'Will'/);
  const sbHtml = renderToStaticMarkup(
    <RouterContext.Provider value={{ ...router, pathname: '/storyboards/[id]' }}>
      <Storyboard
        id="b1"
        initial={{
          id: 'b1',
          projectId: 'b1',
          revision: 2,
          planHash: 'a'.repeat(64),
          plan: demoPlan,
          settings: { voiceCatalogId: 'adam', captions: true },
          topic: 'Water cycle',
          state: 'editable',
          expiresAt: '2026-12-05T12:00:00Z',
          serverNow: '2026-12-05T10:00:00Z',
          operation: null,
          candidate: null,
          stale: false,
        }}
        initialError={null}
        timezone="Asia/Kolkata"
      />
    </RouterContext.Provider>,
  );
  assert.match(sbHtml, /Asia\/Kolkata/);
  assert.match(sbHtml, /Discard unsaved narration edit\?/);
});
