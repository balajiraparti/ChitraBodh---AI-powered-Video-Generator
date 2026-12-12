import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Container,
  Controls,
  FullscreenButton,
  MuteButton,
  PlayButton,
  Time,
  TimeSlider,
  chaptersTrack,
  selectControls,
  selectFullscreen,
  selectTime,
  selectVolume,
  useCreateTextTrack,
  usePlayer,
} from '@videojs/react';
import { Video, VideoPlayer } from '@videojs/react/video';
import UiIcon from './UiIcon';

export const WATER_CYCLE_SCENES = [
  { id: 'overview', number: '01', shortLabel: 'Overview', label: "Earth's Water Cycle", startTime: 0, endTime: 16.13 },
  { id: 'evaporation', number: '02', shortLabel: 'Evaporation', label: 'Evaporation: Water to Vapor', startTime: 16.13, endTime: 29.37 },
  { id: 'condensation', number: '03', shortLabel: 'Condensation', label: 'Condensation: Vapor to Clouds', startTime: 29.37, endTime: 42.63 },
  { id: 'precipitation', number: '04', shortLabel: 'Precipitation', label: 'Precipitation: Water Returns', startTime: 42.63, endTime: 55.33 },
  { id: 'collection', number: '05', shortLabel: 'Collection', label: 'Collection: Completing the Cycle', startTime: 55.33, endTime: 69.675 },
];

const CHAPTER_CUES = WATER_CYCLE_SCENES.map((scene) => ({
  startTime: scene.startTime,
  endTime: scene.endTime,
  text: `${scene.number} · ${scene.label}`,
}));

function formatSeconds(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function sceneForTime(time) {
  for (let i = WATER_CYCLE_SCENES.length - 1; i >= 0; i -= 1) {
    if (time >= WATER_CYCLE_SCENES[i].startTime - 0.15) return WATER_CYCLE_SCENES[i];
  }
  return WATER_CYCLE_SCENES[0];
}

function PlayGlyph({ paused, ended }) {
  if (ended) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    );
  }
  if (paused) {
    return (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
        <polygon points="7,5 19,12 7,19" />
      </svg>
    );
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true">
      <rect x="6" y="5" width="4" height="14" rx="1" />
      <rect x="14" y="5" width="4" height="14" rx="1" />
    </svg>
  );
}

function VolumeGlyph({ muted }) {
  if (muted) {
    return <UiIcon name="volume_off" size={16} />;
  }
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}

function AudioEqualizer({ active }) {
  return (
    <span className="cb-vjs-wave" data-active={active ? 'true' : 'false'} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}

function SceneChaptersTrack() {
  useCreateTextTrack(chaptersTrack, { cues: CHAPTER_CUES });
  return null;
}

function SceneStudyHud({ mode, playing, activeScene, controlsPulse, onPromoteWatch }) {
  const timeState = usePlayer(selectTime);
  const volumeState = usePlayer(selectVolume);
  const fullscreenState = usePlayer(selectFullscreen);
  const controlsState = usePlayer(selectControls);
  const duration = timeState?.duration || 0;
  const muted = volumeState?.muted ?? mode === 'preview';
  const isFullscreen = Boolean(fullscreenState?.isFullscreen);
  const toggleControls = controlsState?.toggleControls;

  useEffect(() => {
    if (mode === 'watch' && controlsPulse > 0) {
      toggleControls?.(true);
    }
  }, [mode, controlsPulse, toggleControls]);

  const renderPreviewChapter = useCallback(
    (chapterProps) => (
      <div {...chapterProps} className="cb-vjs-chapter">
        <div className="cb-vjs-chapter-track">
          <div className="cb-vjs-chapter-buffer" />
          <div className="cb-vjs-chapter-fill" />
        </div>
      </div>
    ),
    [],
  );

  return (
    <>
      <div className="cb-vjs-top" aria-hidden="true">
        {mode === 'preview' ? (
          <span className="scene-study-preview-label cb-vjs-badge" data-tone="preview">
            <UiIcon name="volume_off" size={15} />
            <span>Silent preview</span>
          </span>
        ) : (
          <span className="cb-vjs-badge" data-tone="watch">
            <AudioEqualizer active={playing && !muted} />
            <span>{muted ? 'Muted' : 'Audio on'}</span>
          </span>
        )}
        <span className="cb-vjs-scene-pill">
          {activeScene.number} / 05 · {activeScene.shortLabel}
        </span>
      </div>

      <Controls.Root visibility="always">
        <Controls.Content
          className="cb-vjs-controls"
          data-mode={mode}
          onPointerDownCapture={() => {
            if (mode === 'preview') onPromoteWatch();
          }}
        >
          <div className="cb-vjs-slider-row">
            <TimeSlider.Root
              className="cb-vjs-time-slider"
              label="Scene timeline"
              thumbAlignment="edge"
              disabled={duration <= 0}
            >
              <TimeSlider.Chapters className="cb-vjs-chapters" renderChapter={renderPreviewChapter} />
              <TimeSlider.Thumb className="cb-vjs-thumb" />
              <TimeSlider.Preview className="cb-vjs-slider-preview">
                <div className="cb-vjs-preview-pill">
                  <TimeSlider.Value type="pointer" className="cb-vjs-preview-time" />
                  <TimeSlider.ChapterTitle className="cb-vjs-preview-chapter" />
                </div>
              </TimeSlider.Preview>
            </TimeSlider.Root>
          </div>

          {mode === 'watch' && (
            <div className="cb-vjs-bar">
              <div className="cb-vjs-bar-group">
                <PlayButton
                  render={(btnProps, btnState) => (
                    <button {...btnProps} type="button" className="cb-vjs-btn" aria-label={btnState.paused ? 'Play explainer' : 'Pause explainer'}>
                      <PlayGlyph paused={btnState.paused} ended={btnState.ended} />
                    </button>
                  )}
                />
                <MuteButton
                  render={(btnProps, btnState) => (
                    <button {...btnProps} type="button" className="cb-vjs-btn" aria-label={btnState.muted ? 'Unmute explainer' : 'Mute explainer'}>
                      <VolumeGlyph muted={btnState.muted} />
                    </button>
                  )}
                />
                <Time.Group className="cb-vjs-time">
                  <Time.Value type="current" />
                  <Time.Separator />
                  <Time.Value type="duration" />
                </Time.Group>
              </div>
              <FullscreenButton
                render={(btnProps) => (
                  <button {...btnProps} type="button" className="cb-vjs-btn" aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
                    <UiIcon name="fullscreen" size={16} />
                  </button>
                )}
              />
            </div>
          )}
        </Controls.Content>
      </Controls.Root>
    </>
  );
}

export default function LandingVideo() {
  const root = useRef(null);
  const video = useRef(null);
  const mode = useRef('idle');
  const pending = useRef(0);
  const delay = useRef(null);
  const pendingSeek = useRef(null);
  const restoreFocus = useRef(false);

  const [enhanced, setEnhanced] = useState(false);
  const [canHover, setCanHover] = useState(false);
  const [state, setState] = useState('idle');
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(69.675);
  const [controlsPulse, setControlsPulse] = useState(0);
  const [error, setError] = useState('');

  const clearTimers = () => {
    clearTimeout(delay.current);
  };

  const changeMode = (value) => {
    mode.current = value;
    setState(value);
  };

  const stopPreview = useCallback(() => {
    clearTimers();
    pending.current += 1;
    if (mode.current !== 'preview') return;
    if (root.current?.querySelector('[data-stop-preview]') === document.activeElement) {
      restoreFocus.current = true;
    }
    changeMode('idle');
    if (video.current) {
      video.current.loop = false;
      video.current.pause();
    }
  }, []);

  useEffect(() => {
    if (state === 'idle' && restoreFocus.current) {
      restoreFocus.current = false;
      root.current?.querySelector('[data-watch]')?.focus();
    }
  }, [state]);

  const hoverAllowed = () =>
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    document.documentElement.dataset.motion !== 'reduce' &&
    navigator.maxTouchPoints === 0 &&
    !navigator.connection?.saveData &&
    !document.hidden;

  useEffect(() => {
    setEnhanced(true);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => {
      const allowed = hoverAllowed();
      setCanHover(allowed);
      if (!allowed) stopPreview();
    };
    const suspend = () => {
      stopPreview();
      video.current?.pause();
    };
    const visibility = () => {
      if (document.hidden) suspend();
    };
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting) suspend();
      },
      { threshold: 0 },
    );
    if (root.current) observer.observe(root.current);
    const settings = new MutationObserver(update);
    settings.observe(document.documentElement, { attributes: true, attributeFilter: ['data-motion'] });
    motion.addEventListener('change', update);
    pointer.addEventListener('change', update);
    navigator.connection?.addEventListener?.('change', update);
    document.addEventListener('visibilitychange', visibility);
    update();
    return () => {
      clearTimers();
      pending.current += 1;
      observer.disconnect();
      settings.disconnect();
      motion.removeEventListener('change', update);
      pointer.removeEventListener('change', update);
      navigator.connection?.removeEventListener?.('change', update);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [stopPreview]);

  const preview = (event) => {
    if (event.pointerType === 'touch' || mode.current === 'watch' || !hoverAllowed()) return;
    clearTimers();
    const request = ++pending.current;
    delay.current = setTimeout(async () => {
      if (request !== pending.current || !hoverAllowed() || !video.current) return;
      const media = video.current;
      changeMode('preview');
      media.muted = true;
      media.loop = true;
      if (media.readyState > 0 && media.currentTime >= (media.duration || 69) - 0.5) {
        media.currentTime = 0;
      }
      try {
        await media.play();
        if (request !== pending.current && mode.current !== 'watch') {
          media.pause();
        }
      } catch {
        if (request === pending.current) changeMode('idle');
      }
    }, 240);
  };

  const promoteToWatch = useCallback(async () => {
    clearTimers();
    pending.current += 1;
    const media = video.current;
    if (!media) return;
    changeMode('watch');
    setControlsPulse((c) => c + 1);
    media.loop = false;
    media.muted = false;
    setError('');
    if (media.paused) {
      try {
        await media.play();
      } catch {
        setError('Playback could not start. Try using the player controls or choosing a scene above.');
      }
    }
  }, []);

  const watch = async () => {
    clearTimers();
    pending.current += 1;
    const media = video.current;
    if (!media) return;
    if (mode.current === 'watch' && !media.paused) {
      media.pause();
      return;
    }
    if (mode.current !== 'watch' && media.readyState > 0) media.currentTime = 0;
    changeMode('watch');
    setControlsPulse((c) => c + 1);
    media.loop = false;
    media.muted = false;
    setError('');
    try {
      await media.play();
    } catch {
      setError('Playback could not start. Try using the player controls or choosing a scene above.');
    }
  };

  const jumpToScene = async (scene) => {
    clearTimers();
    pending.current += 1;
    const media = video.current;
    if (!media) return;
    changeMode('watch');
    setControlsPulse((c) => c + 1);
    media.loop = false;
    media.muted = false;
    setError('');
    const targetTime = scene.startTime > 0 ? scene.startTime + 0.45 : 0;
    setCurrentTime(targetTime);
    if (media.readyState >= 1) {
      media.currentTime = targetTime;
      pendingSeek.current = null;
    } else {
      pendingSeek.current = targetTime;
    }
    try {
      await media.play();
      if (pendingSeek.current !== null && media.readyState >= 1) {
        media.currentTime = pendingSeek.current;
        pendingSeek.current = null;
      }
    } catch {
      setError('Playback could not start. Try using the player controls or choosing a scene above.');
    }
  };

  const handleLoadedMetadata = () => {
    const media = video.current;
    if (!media) return;
    if (Number.isFinite(media.duration) && media.duration > 0) {
      setDuration(media.duration);
    }
    if (pendingSeek.current !== null) {
      media.currentTime = pendingSeek.current;
      pendingSeek.current = null;
    }
  };

  const updateProgress = () => {
    const media = video.current;
    if (!media) return;
    setCurrentTime(media.currentTime || 0);
    if (Number.isFinite(media.duration) && media.duration > 0) {
      setDuration(media.duration);
    }
  };

  const activeScene = useMemo(() => sceneForTime(currentTime), [currentTime]);
  const progress = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <figure className="scene-study" ref={root} data-mode={state} data-playing={playing ? 'true' : 'false'} aria-labelledby="sample-title">
      <div className="scene-study-heading">
        <span>Made with Chitrabodh</span>
        <span>01 / Scene study</span>
      </div>
      <div className="scene-study-stage">
        <div className="scene-study-note" aria-hidden="true">
          <span>The question</span>
          <p>
            Why does
            <br />
            it rain?
          </p>
          <svg viewBox="0 0 100 64" fill="none">
            <path d="M2 2v24c0 20 20 20 40 20h48m-8-8 8 8-8 8" />
          </svg>
          <small>
            The explanation
            <br />
            takes shape
          </small>
        </div>

        <div className="scene-study-stack">
          <div className="scene-study-sheet" aria-hidden="true" />
          <div
            className="scene-study-frame"
            onPointerEnter={preview}
            onPointerLeave={() => {
              if (document.activeElement?.hasAttribute('data-stop-preview')) return;
              stopPreview();
            }}
          >
            <VideoPlayer>
              {enhanced && <SceneChaptersTrack />}
              <Container className="cb-vjs-container" aria-label="Water cycle — a Chitrabodh sample explainer">
                <Video
                  ref={video}
                  className="cb-vjs-video"
                  controls={!enhanced}
                  playsInline
                  preload="none"
                  width="1080"
                  height="1920"
                  poster="/media/water-cycle-poster.jpg"
                  aria-label="Water cycle — a Chitrabodh sample explainer"
                  aria-describedby="sample-description"
                  tabIndex={!enhanced ? 0 : -1}
                  onClick={() => {
                    if (mode.current === 'preview') {
                      promoteToWatch();
                    } else if (mode.current === 'idle') {
                      watch();
                    } else if (mode.current === 'watch' && video.current) {
                      if (video.current.paused) watch();
                      else video.current.pause();
                    }
                  }}
                  onLoadedMetadata={handleLoadedMetadata}
                  onPlay={() => setPlaying(true)}
                  onPause={() => setPlaying(false)}
                  onTimeUpdate={updateProgress}
                  onVolumeChange={() => {
                    if (mode.current === 'preview' && video.current && !video.current.muted) {
                      video.current.loop = false;
                      changeMode('watch');
                    }
                  }}
                  onEnded={() => {
                    if (mode.current !== 'preview') setPlaying(false);
                  }}
                  onError={() => {
                    stopPreview();
                    setPlaying(false);
                    setError('The video could not load. Check your connection and try playing again.');
                  }}
                >
                  <source src="/media/water-cycle.mp4" type="video/mp4" />
                  Your browser does not support embedded video.
                </Video>

                {enhanced && state === 'idle' && (
                  <button
                    type="button"
                    data-watch=""
                    className="cb-vjs-idle-play"
                    onClick={watch}
                    aria-label="Play video with sound"
                  >
                    <PlayGlyph paused ended={false} />
                    <span>Play</span>
                  </button>
                )}

                {enhanced && state !== 'idle' && (
                  <SceneStudyHud
                    mode={state}
                    playing={playing}
                    activeScene={activeScene}
                    controlsPulse={controlsPulse}
                    onPromoteWatch={promoteToWatch}
                  />
                )}
              </Container>
            </VideoPlayer>
            <div className="scene-study-progress" aria-hidden="true">
              <span style={{ transform: `scaleX(${progress})` }} />
            </div>
          </div>
        </div>
      </div>

      <figcaption>
        <div className="scene-study-title">
          <h2 id="sample-title">The water cycle</h2>
          <span>
            1:10 <span aria-hidden="true">·</span> 9:16
          </span>
        </div>
        <p id="sample-description">A real explainer, with narration and on-screen captions.</p>

        {enhanced && (
          <div className="scene-study-chapters" role="group" aria-label="Jump to a scene in The water cycle">
            {WATER_CYCLE_SCENES.map((scene) => {
              const isCurrent = state !== 'idle' && activeScene.id === scene.id;
              return (
                <button
                  key={scene.id}
                  type="button"
                  className="scene-study-chapter-btn"
                  aria-pressed={isCurrent}
                  onClick={() => jumpToScene(scene)}
                >
                  <span className="scene-study-chapter-num">{scene.number}</span>
                  <span>{scene.shortLabel}</span>
                  <small>{formatSeconds(scene.startTime)}</small>
                </button>
              );
            })}
          </div>
        )}

        {enhanced && (
          <div className="scene-study-actions">
            {state === 'preview' ? (
              <button type="button" data-stop-preview="" className="scene-study-stop" onClick={stopPreview}>
                Stop preview
              </button>
            ) : (
              <span className="scene-study-hint">
                {canHover && state === 'idle' ? 'Hover for a silent preview · click to play' : 'Choose a scene or scrub the timeline'}
              </span>
            )}
          </div>
        )}
        {error && (
          <p className="scene-study-error" role="status">
            {error}
          </p>
        )}
      </figcaption>
    </figure>
  );
}
