import { useEffect, useRef, useState } from "react";
import {
  Download,
  Loader2,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  RotateCw,
  Scissors,
  Square,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { ActiveTrack } from "../types/tts";
import { formatPreciseTime, formatTime, trimWavBlob } from "../utils/audio";

interface AudioPlayerBarProps {
  track: ActiveTrack | null;
  streamLevel: number;
  onStopStream: () => void;
  onClose: () => void;
}

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5];

export function AudioPlayerBar({
  track,
  streamLevel,
  onStopStream,
  onClose,
}: AudioPlayerBarProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const waveformRef = useRef<HTMLDivElement | null>(null);

  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);

  // Trim menu & range state (seconds)
  const [trimMenuOpen, setTrimMenuOpen] = useState(false);
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!track?.blob) {
      setObjectUrl(null);
      setIsPlaying(false);
      setCurrentTime(0);
      const nextDuration = track?.durationSeconds || 0;
      setDuration(nextDuration);
      setTrimStart(0);
      setTrimEnd(nextDuration);
      setTrimMenuOpen(false);
      return;
    }

    const url = URL.createObjectURL(track.blob);
    setObjectUrl(url);
    setCurrentTime(0);
    const nextDuration = track.durationSeconds || 0;
    setDuration(nextDuration);
    setTrimStart(0);
    setTrimEnd(nextDuration);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [track?.blob, track?.id, track?.durationSeconds]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !objectUrl || track?.isStreaming) return;

    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => setIsPlaying(false));
  }, [objectUrl, track?.isStreaming]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = playbackRate;
  }, [playbackRate]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  if (!track) return null;

  const effectiveDuration = duration || track.durationSeconds || 0;
  const safeTrimEnd = trimEnd > 0 ? Math.min(trimEnd, effectiveDuration) : effectiveDuration;
  const safeTrimStart = Math.max(0, Math.min(trimStart, Math.max(0, safeTrimEnd - 0.1)));
  const isTrimmed =
    !track.isStreaming &&
    effectiveDuration > 0.2 &&
    (safeTrimStart > 0.05 || safeTrimEnd < effectiveDuration - 0.05);
  const trimmedDuration = Math.max(0, safeTrimEnd - safeTrimStart);

  const togglePlay = async () => {
    if (track.isStreaming) {
      onStopStream();
      return;
    }
    const audio = audioRef.current;
    if (!audio || !objectUrl) return;
    if (audio.paused) {
      if (isTrimmed && (audio.currentTime < safeTrimStart || audio.currentTime >= safeTrimEnd - 0.03)) {
        audio.currentTime = safeTrimStart;
        setCurrentTime(safeTrimStart);
      }
      await audio.play();
      setIsPlaying(true);
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const previewTrimSelection = async () => {
    const audio = audioRef.current;
    if (!audio || !objectUrl || track.isStreaming) return;
    audio.currentTime = safeTrimStart;
    setCurrentTime(safeTrimStart);
    await audio.play();
    setIsPlaying(true);
  };

  const skipBy = (delta: number) => {
    const audio = audioRef.current;
    if (!audio || track.isStreaming) return;
    const minBound = isTrimmed ? safeTrimStart : 0;
    const maxBound = isTrimmed ? safeTrimEnd : effectiveDuration || audio.duration || 0;
    audio.currentTime = Math.max(minBound, Math.min(maxBound, audio.currentTime + delta));
    setCurrentTime(audio.currentTime);
  };

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    const container = waveformRef.current;
    if (!audio || !container || track.isStreaming) return;
    const maxTime = duration || audio.duration || 0;
    if (maxTime <= 0) return;

    const rect = container.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * maxTime;
    setCurrentTime(audio.currentTime);
  };

  const handleTrimStartChange = (nextVal: number) => {
    const minGap = Math.min(0.2, effectiveDuration * 0.2);
    const clamped = Math.max(0, Math.min(nextVal, safeTrimEnd - minGap));
    setTrimStart(clamped);
    const audio = audioRef.current;
    if (audio && audio.currentTime < clamped) {
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    }
  };

  const handleTrimEndChange = (nextVal: number) => {
    const minGap = Math.min(0.2, effectiveDuration * 0.2);
    const clamped = Math.min(effectiveDuration, Math.max(nextVal, safeTrimStart + minGap));
    setTrimEnd(clamped);
    const audio = audioRef.current;
    if (audio && audio.currentTime > clamped) {
      audio.currentTime = Math.max(safeTrimStart, clamped - 0.05);
      setCurrentTime(audio.currentTime);
    }
  };

  const resetTrim = () => {
    setTrimStart(0);
    setTrimEnd(effectiveDuration);
  };

  const handleDownload = async () => {
    if (!track.blob || isDownloading) return;
    setIsDownloading(true);

    try {
      const outputBlob = isTrimmed
        ? await trimWavBlob(track.blob, safeTrimStart, safeTrimEnd)
        : track.blob;

      const url = URL.createObjectURL(outputBlob);
      const a = document.createElement("a");
      const safeName = track.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
        .slice(0, 36);
      const suffix = isTrimmed ? "-trimmed" : "";
      a.href = url;
      a.download = `${safeName || "cadence-audio"}${suffix}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } finally {
      setIsDownloading(false);
    }
  };

  const progressRatio =
    effectiveDuration > 0 ? Math.min(1, currentTime / effectiveDuration) : 0;

  const startPercent =
    effectiveDuration > 0 ? (safeTrimStart / effectiveDuration) * 100 : 0;
  const endPercent =
    effectiveDuration > 0 ? (safeTrimEnd / effectiveDuration) * 100 : 100;

  const bars =
    track.peaks.length > 0
      ? track.peaks
      : Array.from({ length: 64 }, (_, i) => 0.18 + 0.45 * Math.abs(Math.sin(i * 0.45)));

  const cycleRate = () => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate);
    setPlaybackRate(PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length]);
  };

  return (
    <div
      className="fixed bottom-0 left-0 right-0 lg:left-[248px] z-30 bg-[#181A1F] border-t border-[#2A2D35] px-4 lg:px-8 py-3"
      role="region"
      aria-label="Audio Player"
    >
      {/* Expanded Trim Menu Popover anchored above AudioPlayerBar */}
      {trimMenuOpen && !track.isStreaming && effectiveDuration > 0.2 && (
        <div
          className="absolute bottom-full left-4 right-4 lg:left-8 lg:right-8 mb-3 flex justify-center pointer-events-none"
          role="dialog"
          aria-label="Trim Audio Menu"
        >
          <div className="w-full max-w-[780px] bg-[#1B1D22] border border-[#2A2D35] rounded-xl shadow-2xl p-5 pointer-events-auto">
            {/* Menu Header */}
            <div className="flex items-center justify-between gap-4 pb-3.5 border-b border-[#2A2D35]">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 min-w-0">
                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#ECEDF0]">
                  <Scissors className="w-4 h-4 text-[#E09F3E]" />
                  <span>Trim Audio Clip</span>
                </span>
                <span aria-hidden="true" className="text-[#3F4451]">
                  ·
                </span>
                <span className="text-xs font-mono tabular-nums text-[#717784]">
                  Selected {formatPreciseTime(trimmedDuration)} of{" "}
                  {formatPreciseTime(effectiveDuration)}
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isTrimmed && (
                  <button
                    type="button"
                    onClick={resetTrim}
                    className="px-2.5 py-1 text-xs font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] rounded-md transition-colors whitespace-nowrap"
                  >
                    Reset
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTrimMenuOpen(false)}
                  className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors"
                  aria-label="Close trim menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Large Waveform Preview + Trim Range Overlay */}
            <div className="mt-4 bg-[#131417] border border-[#2A2D35] rounded-lg px-4 pt-4 pb-3">
              <div className="relative h-20 flex items-center gap-[3px] select-none">
                {bars.map((peak, idx) => {
                  const barRatio = idx / bars.length;
                  const barTime = barRatio * effectiveDuration;
                  const inTrimRange =
                    barTime >= safeTrimStart - 0.05 && barTime <= safeTrimEnd + 0.05;
                  const isPlayed =
                    inTrimRange &&
                    barTime <= currentTime &&
                    currentTime >= safeTrimStart;

                  return (
                    <div
                      key={idx}
                      className="flex-1 flex items-center justify-center h-full"
                    >
                      <div
                        className={`w-full rounded-xs transition-colors duration-100 ${
                          !inTrimRange
                            ? "bg-[#2A2D35] opacity-40"
                            : isPlayed
                              ? "bg-[#E09F3E]"
                              : "bg-[#687082]"
                        }`}
                        style={{ height: `${Math.round(peak * 100)}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Large Dual-Handle Slider Track */}
              <div
                className="relative mt-3 h-7 flex items-center"
                aria-label="Trim start and end handles"
              >
                <div className="w-full h-2.5 bg-[#2A2D35] rounded-full relative overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-[#E09F3E]"
                    style={{
                      left: `${startPercent}%`,
                      width: `${Math.max(0, endPercent - startPercent)}%`,
                    }}
                  />
                </div>

                <input
                  type="range"
                  min={0}
                  max={effectiveDuration}
                  step={0.1}
                  value={safeTrimStart}
                  onChange={(e) => handleTrimStartChange(Number(e.target.value))}
                  aria-label="Trim start time"
                  className={`trim-range-input absolute inset-0 w-full h-full m-0 ${
                    safeTrimStart > effectiveDuration * 0.8 ? "z-20" : "z-10"
                  }`}
                />
                <input
                  type="range"
                  min={0}
                  max={effectiveDuration}
                  step={0.1}
                  value={safeTrimEnd}
                  onChange={(e) => handleTrimEndChange(Number(e.target.value))}
                  aria-label="Trim end time"
                  className="trim-range-input absolute inset-0 w-full h-full m-0 z-10"
                />
              </div>
            </div>

            {/* Precision Start / End Fine-Tune Readouts */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#2A2D35] bg-[#16171B]">
                <span className="text-xs font-medium text-[#A1A7B3]">Start Point</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTrimStartChange(safeTrimStart - 0.2)}
                    className="p-1 rounded border border-[#2A2D35] text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                    aria-label="Decrease start time by 0.2 seconds"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-mono tabular-nums font-medium text-[#ECEDF0] w-14 text-center">
                    {formatPreciseTime(safeTrimStart)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTrimStartChange(safeTrimStart + 0.2)}
                    className="p-1 rounded border border-[#2A2D35] text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                    aria-label="Increase start time by 0.2 seconds"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg border border-[#2A2D35] bg-[#16171B]">
                <span className="text-xs font-medium text-[#A1A7B3]">End Point</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTrimEndChange(safeTrimEnd - 0.2)}
                    className="p-1 rounded border border-[#2A2D35] text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                    aria-label="Decrease end time by 0.2 seconds"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-mono tabular-nums font-medium text-[#ECEDF0] w-14 text-center">
                    {formatPreciseTime(safeTrimEnd)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleTrimEndChange(safeTrimEnd + 0.2)}
                    className="p-1 rounded border border-[#2A2D35] text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                    aria-label="Increase end time by 0.2 seconds"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Menu Footer Actions */}
            <div className="mt-4 pt-3.5 border-t border-[#2A2D35] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={previewTrimSelection}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current text-[#E09F3E]" />
                <span>Preview Selection</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTrimMenuOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium rounded-lg text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={!track.blob || isDownloading}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] disabled:opacity-45 transition-colors whitespace-nowrap"
                >
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>{isTrimmed ? "Download Trimmed WAV" : "Download WAV"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {objectUrl && !track.isStreaming && (
        <audio
          ref={audioRef}
          src={objectUrl}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            if (isTrimmed && t >= safeTrimEnd) {
              e.currentTarget.pause();
              e.currentTarget.currentTime = safeTrimStart;
              setCurrentTime(safeTrimStart);
              setIsPlaying(false);
              return;
            }
            setCurrentTime(t);
          }}
          onLoadedMetadata={(e) => {
            if (Number.isFinite(e.currentTarget.duration)) {
              const d = e.currentTarget.duration;
              setDuration(d);
              setTrimEnd((prev) => (prev === 0 || prev > d ? d : prev));
            }
          }}
          onEnded={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          onPlay={() => setIsPlaying(true)}
        />
      )}

      {/* Main Compact Player Bar */}
      <div className="max-w-[1200px] mx-auto flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-6">
        {/* Track Identity */}
        <div className="min-w-0 sm:w-52 shrink-0">
          <p className="text-sm font-medium text-[#ECEDF0] truncate">{track.title}</p>
          <p className="text-xs text-[#717784] truncate">
            {track.isStreaming
              ? "Streaming live audio"
              : isTrimmed
                ? `Trimmed ${formatPreciseTime(safeTrimStart)}–${formatPreciseTime(safeTrimEnd)}`
                : track.subtitle}
          </p>
        </div>

        {/* Transport + Waveform */}
        <div className="flex-1 flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-1 shrink-0">
            {!track.isStreaming && (
              <button
                type="button"
                onClick={() => skipBy(-5)}
                className="p-2 rounded-lg text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors focus-visible:outline-2 focus-visible:outline-[#E09F3E]"
                title="Rewind 5 seconds"
                aria-label="Rewind 5 seconds"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={togglePlay}
              className="w-9 h-9 rounded-full bg-[#E09F3E] text-[#131417] flex items-center justify-center hover:bg-[#EBAC4D] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E]"
              aria-label={
                track.isStreaming ? "Stop stream" : isPlaying ? "Pause" : "Play"
              }
            >
              {track.isStreaming ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            {!track.isStreaming && (
              <button
                type="button"
                onClick={() => skipBy(5)}
                className="p-2 rounded-lg text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors focus-visible:outline-2 focus-visible:outline-[#E09F3E]"
                title="Forward 5 seconds"
                aria-label="Forward 5 seconds"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Timecode Left */}
          <span className="text-xs font-mono tabular-nums text-[#A1A7B3] w-10 text-right shrink-0">
            {track.isStreaming ? "LIVE" : formatTime(currentTime)}
          </span>

          {/* Interactive Waveform Bars */}
          <div
            ref={waveformRef}
            onClick={handleSeekClick}
            role="slider"
            aria-label="Audio playback timeline"
            aria-valuemin={0}
            aria-valuemax={Math.round(effectiveDuration)}
            aria-valuenow={Math.round(currentTime)}
            tabIndex={track.isStreaming ? -1 : 0}
            className={`flex-1 h-9 flex items-center gap-[2px] select-none ${
              track.isStreaming ? "cursor-default" : "cursor-pointer"
            }`}
          >
            {bars.map((peak, idx) => {
              const barRatio = idx / bars.length;
              const barTime = barRatio * effectiveDuration;
              const inTrimRange =
                track.isStreaming ||
                effectiveDuration <= 0 ||
                (barTime >= safeTrimStart - 0.05 && barTime <= safeTrimEnd + 0.05);
              const isPlayed = !track.isStreaming && barRatio <= progressRatio;
              const animatedHeight = track.isStreaming
                ? Math.max(
                    0.16,
                    Math.min(
                      1,
                      0.22 +
                        streamLevel *
                          0.75 *
                          Math.abs(Math.sin(idx * 0.6 + Date.now() * 0.008))
                    )
                  )
                : peak;

              return (
                <div
                  key={idx}
                  className="flex-1 flex items-center justify-center h-full"
                >
                  <div
                    className={`w-full rounded-xs transition-colors duration-100 ${
                      !inTrimRange
                        ? "bg-[#2A2D35] opacity-35"
                        : track.isStreaming
                          ? "bg-[#E09F3E]"
                          : isPlayed
                            ? "bg-[#E09F3E]"
                            : "bg-[#4B5161] hover:bg-[#6E768A]"
                    }`}
                    style={{ height: `${Math.round(animatedHeight * 100)}%` }}
                  />
                </div>
              );
            })}
          </div>

          {/* Timecode Right */}
          <span className="text-xs font-mono tabular-nums text-[#717784] w-10 shrink-0">
            {track.isStreaming ? "--:--" : formatTime(effectiveDuration)}
          </span>
        </div>

        {/* Speed, Volume, Trim Menu Toggle, Download, Close */}
        <div className="flex items-center justify-end gap-2 shrink-0">
          {!track.isStreaming && (
            <button
              type="button"
              onClick={cycleRate}
              className="px-2.5 py-1.5 text-xs font-mono tabular-nums font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] rounded-md transition-colors whitespace-nowrap shrink-0"
              title="Change playback speed"
            >
              {playbackRate}x
            </button>
          )}

          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              className="p-1.5 rounded-md text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors"
              aria-label={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-4 h-4" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={isMuted ? 0 : volume}
              onChange={(e) => {
                setVolume(Number(e.target.value));
                if (isMuted) setIsMuted(false);
              }}
              aria-label="Volume"
              className="w-16 accent-[#E09F3E] cursor-pointer"
            />
          </div>

          {!track.isStreaming && effectiveDuration > 0.2 && (
            <button
              type="button"
              onClick={() => setTrimMenuOpen((o) => !o)}
              aria-expanded={trimMenuOpen}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                trimMenuOpen || isTrimmed
                  ? "bg-[#E09F3E] text-[#131417] border-[#E09F3E] font-semibold"
                  : "border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E]"
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Trim</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            disabled={!track.blob || track.isStreaming || isDownloading}
            title={
              isTrimmed
                ? `Download trimmed clip (${formatPreciseTime(trimmedDuration)})`
                : "Download WAV"
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            {isDownloading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E09F3E]" />
            ) : (
              <Download className="w-3.5 h-3.5 text-[#E09F3E]" />
            )}
            <span>{isTrimmed ? "Download Trim" : "Download"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (track.isStreaming) onStopStream();
              onClose();
            }}
            className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors"
            aria-label="Close player"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
