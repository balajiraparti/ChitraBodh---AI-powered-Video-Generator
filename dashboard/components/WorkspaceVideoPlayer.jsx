import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CaptionsButton,
  Container,
  Controls,
  FullscreenButton,
  MuteButton,
  PlayButton,
  Time,
  TimeSlider,
  chaptersTrack,
  selectFullscreen,
  selectTime,
  useCreateTextTrack,
  usePlayer,
} from '@videojs/react';
import { Video, VideoPlayer } from '@videojs/react/video';
import UiIcon from './UiIcon';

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
  if (muted) return <UiIcon name="volume_off" size={16} />;
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 5 6 9H3v6h3l5 4V5Z" />
      <path d="M15.5 8.5a5 5 0 0 1 0 7" />
      <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
    </svg>
  );
}

function WorkspaceChaptersTrack({ cues }) {
  useCreateTextTrack(chaptersTrack, { cues });
  return null;
}

function WorkspaceHud({ hasChapters, hasCaptions }) {
  const timeState = usePlayer(selectTime);
  const fullscreenState = usePlayer(selectFullscreen);
  const duration = timeState?.duration || 0;
  const isFullscreen = Boolean(fullscreenState?.isFullscreen);

  const renderChapter = useCallback(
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
    <Controls.Root visibility="always">
      <Controls.Content className="cb-vjs-controls" data-mode="watch">
        <div className="cb-vjs-slider-row">
          <TimeSlider.Root
            className="cb-vjs-time-slider"
            label={hasChapters ? 'Scene timeline' : 'Video timeline'}
            thumbAlignment="edge"
            disabled={duration <= 0}
          >
            {hasChapters ? (
              <TimeSlider.Chapters className="cb-vjs-chapters" renderChapter={renderChapter} />
            ) : (
              <TimeSlider.Track className="cb-vjs-track">
                <TimeSlider.Buffer className="cb-vjs-buffer" />
                <TimeSlider.Fill className="cb-vjs-fill" />
              </TimeSlider.Track>
            )}
            <TimeSlider.Thumb className="cb-vjs-thumb" />
            <TimeSlider.Preview className="cb-vjs-slider-preview">
              <div className="cb-vjs-preview-pill">
                <TimeSlider.Value type="pointer" className="cb-vjs-preview-time" />
                {hasChapters && <TimeSlider.ChapterTitle className="cb-vjs-preview-chapter" />}
              </div>
            </TimeSlider.Preview>
          </TimeSlider.Root>
        </div>
        <div className="cb-vjs-bar">
          <div className="cb-vjs-bar-group">
            <PlayButton
              render={(btnProps, btnState) => (
                <button
                  {...btnProps}
                  type="button"
                  className="cb-vjs-btn"
                  aria-label={btnState.paused ? 'Play video' : 'Pause video'}
                >
                  <PlayGlyph paused={btnState.paused} ended={btnState.ended} />
                </button>
              )}
            />
            <MuteButton
              render={(btnProps, btnState) => (
                <button
                  {...btnProps}
                  type="button"
                  className="cb-vjs-btn"
                  aria-label={btnState.muted ? 'Unmute video' : 'Mute video'}
                >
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
          <div className="cb-vjs-bar-group">
            {hasCaptions && (
              <CaptionsButton
                render={(btnProps, btnState) => (
                  <button
                    {...btnProps}
                    type="button"
                    className="cb-vjs-btn cb-vjs-cc-btn"
                    data-active={btnState?.subtitlesShowing ? 'true' : 'false'}
                    aria-label={btnState?.subtitlesShowing ? 'Hide captions' : 'Show captions'}
                  >
                    <UiIcon name="closed_caption" size={16} />
                  </button>
                )}
              />
            )}
            <FullscreenButton
              render={(btnProps) => (
                <button
                  {...btnProps}
                  type="button"
                  className="cb-vjs-btn"
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  <UiIcon name="fullscreen" size={16} />
                </button>
              )}
            />
          </div>
        </div>
      </Controls.Content>
    </Controls.Root>
  );
}

export default function WorkspaceVideoPlayer({
  src,
  label = 'Generated explainer',
  tracksAvailable = false,
  captionsTrackUrl = null,
  descriptionsTrackUrl = null,
  defaultCaptions = false,
  sceneDescriptions = null,
  seekTarget = null,
  onSceneTimes = null,
  onError = null,
  className = '',
}) {
  const videoRef = useRef(null);
  const descTrackRef = useRef(null);
  const pendingSeek = useRef(null);
  const [enhanced, setEnhanced] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [vttSceneTimes, setVttSceneTimes] = useState(null);

  useEffect(() => {
    setEnhanced(true);
  }, []);

  const readDescriptionsTrack = useCallback(() => {
    const trackEl = descTrackRef.current;
    const textTrack = trackEl?.track;
    if (!textTrack) return;
    if (textTrack.mode === 'disabled') textTrack.mode = 'hidden';
    const cues = textTrack.cues ? Array.from(textTrack.cues) : [];
    if (!cues.length) return;
    const times = cues.map((cue, index) => ({
      index,
      startTime: Number.isFinite(cue.startTime) ? cue.startTime : 0,
      endTime: Number.isFinite(cue.endTime) ? cue.endTime : 0,
      label: sceneDescriptions?.[index]?.heading || `Scene ${index + 1}`,
    }));
    setVttSceneTimes(times);
    onSceneTimes?.(times);
  }, [sceneDescriptions, onSceneTimes]);

  useEffect(() => {
    const trackEl = descTrackRef.current;
    if (!trackEl || !tracksAvailable || !descriptionsTrackUrl) return;
    const textTrack = trackEl.track;
    if (textTrack && textTrack.mode === 'disabled') textTrack.mode = 'hidden';
    trackEl.addEventListener('load', readDescriptionsTrack);
    textTrack?.addEventListener?.('cuechange', readDescriptionsTrack);
    readDescriptionsTrack();
    return () => {
      trackEl.removeEventListener('load', readDescriptionsTrack);
      textTrack?.removeEventListener?.('cuechange', readDescriptionsTrack);
    };
  }, [tracksAvailable, descriptionsTrackUrl, readDescriptionsTrack]);

  useEffect(() => {
    if (!seekTarget || !Number.isFinite(seekTarget.time)) return;
    const media = videoRef.current;
    if (!media) return;
    const apply = () => {
      media.currentTime = Math.max(0, seekTarget.time);
      pendingSeek.current = null;
      media.play().catch(() => {});
    };
    if (media.readyState >= 1) apply();
    else {
      pendingSeek.current = seekTarget.time;
      media.play().catch(() => {});
    }
  }, [seekTarget]);

  const fallbackSceneTimes = useMemo(() => {
    if (vttSceneTimes?.length || !sceneDescriptions?.length || !duration) return null;
    const weights = sceneDescriptions.map((scene) =>
      Math.max(20, (scene.narration || scene.heading || '').length),
    );
    const total = weights.reduce((sum, w) => sum + w, 0) || 1;
    let cursor = 0;
    const times = sceneDescriptions.map((scene, index) => {
      const startTime = cursor;
      const span = (weights[index] / total) * duration;
      cursor = index === sceneDescriptions.length - 1 ? duration : cursor + span;
      return {
        index,
        startTime,
        endTime: cursor,
        label: scene.heading || `Scene ${index + 1}`,
      };
    });
    return times;
  }, [vttSceneTimes, sceneDescriptions, duration]);

  useEffect(() => {
    if (!vttSceneTimes?.length && fallbackSceneTimes?.length) {
      onSceneTimes?.(fallbackSceneTimes);
    }
  }, [vttSceneTimes, fallbackSceneTimes, onSceneTimes]);

  const chapterCues = useMemo(() => {
    const source = vttSceneTimes?.length ? vttSceneTimes : fallbackSceneTimes;
    if (!source?.length) return [];
    return source.map((entry, idx) => ({
      startTime: entry.startTime,
      endTime: Math.max(entry.startTime + 0.1, entry.endTime),
      text: `${String(idx + 1).padStart(2, '0')} · ${entry.label}`,
    }));
  }, [vttSceneTimes, fallbackSceneTimes]);

  return (
    <VideoPlayer>
      {enhanced && chapterCues.length > 0 && <WorkspaceChaptersTrack cues={chapterCues} />}
      <Container
        className={`cb-vjs-container cb-workspace-vjs ${className}`.trim()}
        data-playing={playing ? 'true' : 'false'}
        aria-label={label}
      >
        <Video
          ref={videoRef}
          className="cb-vjs-video"
          src={src}
          controls={!enhanced}
          playsInline
          preload="metadata"
          aria-label={label}
          onError={onError}
          onLoadedMetadata={() => {
            const media = videoRef.current;
            if (!media) return;
            if (Number.isFinite(media.duration) && media.duration > 0) setDuration(media.duration);
            if (pendingSeek.current !== null) {
              media.currentTime = Math.max(0, pendingSeek.current);
              pendingSeek.current = null;
            }
            readDescriptionsTrack();
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        >
          {tracksAvailable && (
            <>
              <track
                kind="captions"
                src={captionsTrackUrl}
                srcLang="en"
                label="English captions"
                default={defaultCaptions}
              />
              <track
                ref={descTrackRef}
                kind="descriptions"
                src={descriptionsTrackUrl}
                srcLang="en"
                label="Visual scene descriptions"
              />
            </>
          )}
        </Video>
        {enhanced && (
          <WorkspaceHud
            hasChapters={chapterCues.length > 0}
            hasCaptions={Boolean(tracksAvailable)}
          />
        )}
      </Container>
    </VideoPlayer>
  );
}
