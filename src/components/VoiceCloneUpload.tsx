import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
  X,
} from "lucide-react";
import type { BaseVoiceName, VoiceProfile } from "../types/tts";
import {
  decodeAudioDurationAndPeaks,
  formatTime,
  isMp3FileOrBlob,
  prepareVoiceSampleForAnalysis,
} from "../utils/audio";

interface VoiceCloneUploadProps {
  isOpen: boolean;
  onClose: () => void;
  onClonedVoiceCreated: (voice: VoiceProfile) => Promise<void> | void;
  onSwitchToCustomBuilder?: () => void;
}

const MAX_RECORD_SECONDS = 30;
const CALIBRATION_SCRIPT =
  "Every voice carries its own rhythm, subtle pauses, and natural warmth. Speaking clearly at your everyday pace for up to thirty seconds helps capture your vocal cadence, pitch register, and tonal character.";

export function VoiceCloneUpload({
  isOpen,
  onClose,
  onClonedVoiceCreated,
  onSwitchToCustomBuilder,
}: VoiceCloneUploadProps) {
  const [voiceName, setVoiceName] = useState("");
  const [makePublic, setMakePublic] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [liveLevels, setLiveLevels] = useState<number[]>(() =>
    Array.from({ length: 36 }, () => 0.12)
  );

  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [sampleSource, setSampleSource] = useState<"recording" | "upload" | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sampleDuration, setSampleDuration] = useState(0);
  const [samplePeaks, setSamplePeaks] = useState<number[]>([]);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopRecordingResources = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setIsRecording(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopRecordingResources();
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      setIsPlayingPreview(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      stopRecordingResources();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!isOpen) return null;

  const processCapturedBlob = async (
    blob: Blob,
    source: "recording" | "upload",
    fileName?: string
  ) => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = URL.createObjectURL(blob);
    setRecordedBlob(blob);
    setSampleSource(source);
    setUploadedFileName(fileName || null);
    setPreviewUrl(url);

    const { duration, peaks } = await decodeAudioDurationAndPeaks(blob, 48);
    setSampleDuration(duration || (source === "recording" ? elapsedSeconds : 0));
    setSamplePeaks(peaks);
  };

  const startRecording = async () => {
    setErrorMessage(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErrorMessage(
        "Microphone recording is not supported in this browser. You can upload an audio clip instead."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
          ? "audio/webm"
          : "";

      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = (evt) => {
        if (evt.data && evt.data.size > 0) {
          chunksRef.current.push(evt.data);
        }
      };

      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        stopRecordingResources();
        if (blob.size > 0) {
          await processCapturedBlob(blob, "recording");
        }
      };

      // Live microphone waveform metering
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      source.connect(analyser);
      const dataArray = new Uint8Array(analyser.frequencyBinCount);

      const tickMeter = () => {
        analyser.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / Math.max(1, dataArray.length) / 255;
        const level = Math.max(0.12, Math.min(1, avg * 2.4));
        setLiveLevels((prev) => [...prev.slice(1), level]);
        rafRef.current = requestAnimationFrame(tickMeter);
      };
      rafRef.current = requestAnimationFrame(tickMeter);

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecordedBlob(null);
      setElapsedSeconds(0);
      setIsRecording(true);

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.min(
          MAX_RECORD_SECONDS,
          (Date.now() - startedAt) / 1000
        );
        setElapsedSeconds(secs);
        if (secs >= MAX_RECORD_SECONDS) {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        }
      }, 100);
    } catch (err) {
      stopRecordingResources();
      const msg = err instanceof Error ? err.message : "";
      if (msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("denied")) {
        setErrorMessage(
          "Microphone access was denied. Please allow microphone permissions or upload a short voice recording."
        );
      } else {
        setErrorMessage(
          "Unable to access microphone. Connect a mic or upload an audio clip below."
        );
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    } else {
      stopRecordingResources();
    }
  };

  const isSupportedAudioFile = (file: File): boolean => {
    if (isMp3FileOrBlob(file, file.name)) return true;
    if (file.type && file.type.startsWith("audio/")) return true;
    return /\.(mp3|wav|m4a|ogg|webm|flac|aac|aiff|mp4)$/i.test(file.name);
  };

  const acceptUploadedFile = async (file: File) => {
    setErrorMessage(null);
    if (!isSupportedAudioFile(file)) {
      setErrorMessage(
        "Unsupported file format. Please upload an MP3, WAV, M4A, OGG, FLAC, or WebM audio clip."
      );
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setErrorMessage("Audio file must be under 15 MB.");
      return;
    }
    if (!voiceName.trim()) {
      const cleanedName = file.name
        .replace(/\.[^.]+$/, "")
        .replace(/[_-]+/g, " ")
        .trim();
      if (cleanedName) {
        setVoiceName(cleanedName.slice(0, 60));
      }
    }
    await processCapturedBlob(file, "upload", file.name);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await acceptUploadedFile(file);
    e.target.value = "";
  };

  const handleFileDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    if (isRecording) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await acceptUploadedFile(file);
    }
  };

  const togglePreviewPlay = async () => {
    const audio = previewAudioRef.current;
    if (!audio || !previewUrl) return;
    if (audio.paused) {
      await audio.play();
      setIsPlayingPreview(true);
    } else {
      audio.pause();
      setIsPlayingPreview(false);
    }
  };

  const resetSample = () => {
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }
    setIsPlayingPreview(false);
    setRecordedBlob(null);
    setSampleSource(null);
    setUploadedFileName(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSampleDuration(0);
    setSamplePeaks([]);
    setElapsedSeconds(0);
    setErrorMessage(null);
  };

  const handleCreateClonedProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = voiceName.trim();
    if (!cleanName || !recordedBlob || isAnalyzing) return;

    setIsAnalyzing(true);
    setErrorMessage(null);

    try {
      const { audioBase64, mimeType } = await prepareVoiceSampleForAnalysis(
        recordedBlob,
        uploadedFileName || undefined
      );
      const response = await fetch("/api/voices/analyze-sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType,
          name: cleanName,
          fileName: uploadedFileName || undefined,
        }),
      });

      const rawText = await response.text();
      let payload: {
        baseVoice?: BaseVoiceName;
        gender?: "Female" | "Male";
        register?: string;
        timbre?: string;
        styleDirection?: string;
        auditionText?: string;
        error?: string;
      } = {};
      try {
        payload = rawText ? (JSON.parse(rawText) as typeof payload) : {};
      } catch {
        payload = {};
      }

      if (!response.ok) {
        throw new Error(
          payload.error ||
            (response.status === 413
              ? "Audio file is too large to analyze. Please use a shorter clip under 15 MB."
              : "Unable to analyze voice sample.")
        );
      }

      const clonedProfile: VoiceProfile = {
        id: `cloned_${Date.now()}`,
        baseVoice: payload.baseVoice || "Kore",
        name: cleanName,
        gender: payload.gender || "Female",
        timbre: payload.timbre || "Cloned Studio Voice",
        register: payload.register || "Alto",
        useCase: "Cloned Voice",
        category: "Custom",
        accentTone: "indigo",
        recommendedModel: "gemini-3.8-flash-tts",
        description:
          payload.styleDirection ||
          "Custom cloned vocal profile analyzed from a 30-second voice recording.",
        defaultStyle:
          payload.styleDirection ||
          "Natural, articulate vocal cadence captured from speaker sample",
        auditionText:
          payload.auditionText ||
          "Hello, this is my cloned studio voice profile ready for narration and dialogue.",
        isCustom: true,
        isCloned: true,
        isPublic: makePublic,
        sampleDurationSeconds: Math.max(1, Math.round(sampleDuration)),
      };

      await onClonedVoiceCreated(clonedProfile);
      resetSample();
      setVoiceName("");
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to generate cloned profile."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const progressPct = Math.min(
    100,
    (elapsedSeconds / MAX_RECORD_SECONDS) * 100
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-clone-title"
    >
      <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl w-full max-w-xl p-6 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-[#2A2D35]">
          <div>
            <h2
              id="voice-clone-title"
              className="text-base font-semibold text-[#ECEDF0]"
            >
              Clone Voice from Audio
            </h2>
            <p className="text-xs text-[#717784] mt-0.5">
              Record up to 30 seconds via microphone or upload an MP3/audio file to extract a vocal profile
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              stopRecordingResources();
              onClose();
            }}
            className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E]"
            aria-label="Close voice clone modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleCreateClonedProfile}
          className="mt-5 flex flex-col gap-5"
        >
          <div>
            <label
              htmlFor="cloned-voice-name"
              className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
            >
              Cloned Voice Name
            </label>
            <input
              id="cloned-voice-name"
              type="text"
              required
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              placeholder="e.g., Alex Studio Clone"
              className="w-full px-3 py-2 text-sm border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
            />
          </div>

          {/* Reading Prompt */}
          <div className="rounded-lg border border-[#2A2D35] bg-[#16171B] p-4">
            <p className="text-xs font-semibold text-[#A1A7B3] mb-1.5">
              Sample Reading Prompt
            </p>
            <p className="text-sm text-[#ECEDF0] leading-relaxed">
              "{CALIBRATION_SCRIPT}"
            </p>
          </div>

          {/* Recorder / Captured Preview Box */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!isRecording && !recordedBlob) setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleFileDrop}
            className={`rounded-xl border bg-[#16171B] p-4 flex flex-col gap-4 transition-colors ${
              isDraggingFile
                ? "border-[#E09F3E] bg-[#1E1C18]"
                : "border-[#2A2D35]"
            }`}
          >
            {!recordedBlob ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-[#A1A7B3]">
                    {isRecording
                      ? "Recording microphone..."
                      : isDraggingFile
                        ? "Drop MP3 or audio file here"
                        : "Ready to record or drop an MP3 file"}
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#ECEDF0]">
                    {formatTime(elapsedSeconds)} / 0:30
                  </span>
                </div>

                {/* Live Mic Waveform */}
                <div className="h-14 flex items-center gap-[3px] px-2 bg-[#131417] border border-[#2A2D35] rounded-lg">
                  {liveLevels.map((lvl, i) => (
                    <div
                      key={i}
                      className="flex-1 h-full flex items-center justify-center"
                    >
                      <div
                        className={`w-full rounded-xs transition-all duration-75 ${
                          isRecording ? "bg-[#E09F3E]" : "bg-[#3A3F4B]"
                        }`}
                        style={{ height: `${Math.round(lvl * 100)}%` }}
                      />
                    </div>
                  ))}
                </div>

                {/* 30s Progress Bar */}
                <div className="w-full h-1.5 bg-[#2A2D35] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#E09F3E] transition-all duration-100"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  {isRecording ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg bg-[#DC2626] text-white hover:bg-[#B91C1C] transition-colors whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>Stop Recording</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors whitespace-nowrap"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>Start 30s Recording</span>
                    </button>
                  )}

                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".mp3,audio/mpeg,audio/mp3,.wav,.m4a,.ogg,.webm,.flac,audio/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isRecording}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#1B1D22] text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload MP3 / Audio</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-[#717784]">
                  Supports MP3, WAV, M4A, OGG, FLAC, and WebM files up to 15 MB.
                </p>
              </>
            ) : (
              <>
                {previewUrl && (
                  <audio
                    ref={previewAudioRef}
                    src={previewUrl}
                    onLoadedMetadata={(e) => {
                      const d = e.currentTarget.duration;
                      if (Number.isFinite(d) && d > 0 && sampleDuration === 0) {
                        setSampleDuration(d);
                      }
                    }}
                    onEnded={() => setIsPlayingPreview(false)}
                    onPause={() => setIsPlayingPreview(false)}
                    onPlay={() => setIsPlayingPreview(true)}
                  />
                )}

                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="text-xs font-semibold text-[#ECEDF0] truncate">
                      {uploadedFileName || "Voice Sample Captured"}
                    </span>
                    {recordedBlob && isMp3FileOrBlob(recordedBlob, uploadedFileName || undefined) && (
                      <span className="text-[10px] font-mono font-medium text-[#E09F3E] shrink-0">
                        MP3
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#717784] shrink-0">
                    {formatTime(sampleDuration)}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={togglePreviewPlay}
                    className="w-9 h-9 rounded-full bg-[#E09F3E] text-[#131417] flex items-center justify-center hover:bg-[#EBAC4D] shrink-0"
                    aria-label={isPlayingPreview ? "Pause sample" : "Play sample"}
                  >
                    {isPlayingPreview ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>

                  <div className="flex-1 h-12 flex items-center gap-[2px] px-2 bg-[#131417] border border-[#2A2D35] rounded-lg">
                    {(samplePeaks.length > 0
                      ? samplePeaks
                      : Array.from({ length: 48 }, () => 0.35)
                    ).map((peak, idx) => (
                      <div
                        key={idx}
                        className="flex-1 h-full flex items-center justify-center"
                      >
                        <div
                          className="w-full rounded-xs bg-[#E09F3E]"
                          style={{ height: `${Math.round(peak * 100)}%` }}
                        />
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={resetSample}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#1B1D22] text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{sampleSource === "upload" ? "Change File" : "Re-record"}</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg border border-[#2A2D35] bg-[#16171B] cursor-pointer">
            <input
              type="checkbox"
              checked={makePublic}
              onChange={(e) => setMakePublic(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#3F4451] accent-[#E09F3E]"
            />
            <span className="text-xs leading-relaxed text-[#A1A7B3]">
              <strong className="font-semibold text-[#ECEDF0] block">
                Accessible to anyone
              </strong>
              Publish this cloned voice to the shared studio library so other visitors can audition and use it.
            </span>
          </label>

          {errorMessage && (
            <div
              role="alert"
              className="px-4 py-3 rounded-lg bg-[#2A181B] border border-[#5C262C] text-xs text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          )}

          <div className="pt-4 border-t border-[#2A2D35] flex flex-wrap items-center justify-between gap-3">
            {onSwitchToCustomBuilder ? (
              <button
                type="button"
                onClick={onSwitchToCustomBuilder}
                className="text-xs font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:underline"
              >
                Design by text prompt instead
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  stopRecordingResources();
                  onClose();
                }}
                className="px-4 py-2 text-xs font-medium rounded-lg text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!voiceName.trim() || !recordedBlob || isAnalyzing}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing Voice...</span>
                  </>
                ) : (
                  <span>Generate Cloned Profile</span>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
