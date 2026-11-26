import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, type User } from "firebase/auth";
import {
  AudioLines,
  Check,
  History as HistoryIcon,
  Link2,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Mic2,
  Play,
  Plus,
  Users,
  X,
} from "lucide-react";
import { AudioPlayerBar } from "./components/AudioPlayerBar";
import { DialogueStudioView } from "./components/DialogueStudioView";
import { HistoryView } from "./components/HistoryView";
import { SpeechSynthesisView } from "./components/SpeechSynthesisView";
import { VoiceAvatar } from "./components/VoiceAvatar";
import { VoiceLibraryView } from "./components/VoiceLibraryView";
import {
  CORE_VOICES,
  DIALOGUE_PRESETS,
  SAMPLE_SCRIPTS,
  STUDIO_VOICES,
} from "./data/voices";
import type {
  ActiveTrack,
  DialogueSpeakerConfig,
  DialogueTurn,
  GenerationItem,
  StudioView,
  TtsModelId,
  VoiceProfile,
} from "./types/tts";
import {
  base64ToUint8Array,
  concatUint8Arrays,
  decodeAudioDurationAndPeaks,
  pcmToWavBlob,
  StreamingPcmPlayer,
  wavBase64ToBlob,
} from "./utils/audio";
import { auth, signInWithGoogle, signOutUser } from "./firebase";
import {
  deletePublicVoice,
  publishPublicVoice,
  subscribeToPublicVoices,
} from "./utils/publicVoices";
import {
  clearAllHistory,
  decodeSharedVoiceToken,
  deleteHistoryItem,
  loadCustomVoices,
  loadHistoryItems,
  saveCustomVoices,
  saveHistoryItem,
} from "./utils/storage";

const NAV_ITEMS: Array<{ id: StudioView; label: string; icon: typeof AudioLines }> = [
  { id: "tts", label: "Speech Synthesis", icon: AudioLines },
  { id: "dialogue", label: "Dialogue Studio", icon: Users },
  { id: "voices", label: "Voice Library", icon: Mic2 },
  { id: "history", label: "History", icon: HistoryIcon },
];

export default function App() {
  const [activeView, setActiveView] = useState<StudioView>("tts");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Voices state (Core + Community Public Voices + Local Custom Personas)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [publicVoices, setPublicVoices] = useState<VoiceProfile[]>([]);
  const [customVoices, setCustomVoices] = useState<VoiceProfile[]>(() =>
    loadCustomVoices()
  );
  const [publishingVoiceId, setPublishingVoiceId] = useState<string | null>(null);
  const allVoices = useMemo(() => {
    const publicIds = new Set(publicVoices.map((v) => v.id));
    const localOnly = customVoices.filter((v) => !publicIds.has(v.id));
    return [...STUDIO_VOICES, ...publicVoices, ...localOnly];
  }, [publicVoices, customVoices]);

  // Speech Synthesis state
  const [scriptText, setScriptText] = useState<string>(SAMPLE_SCRIPTS[0].text);
  const [selectedVoiceId, setSelectedVoiceId] = useState<string>(CORE_VOICES[0].id);
  const [ttsModel, setTtsModel] = useState<TtsModelId>("gemini-3.8-flash-lite-tts");
  const [stylePrompt, setStylePrompt] = useState<string>(SAMPLE_SCRIPTS[0].style);
  const [useStreaming, setUseStreaming] = useState<boolean>(true);
  const [ttsError, setTtsError] = useState<string | null>(null);
  const [isGeneratingTts, setIsGeneratingTts] = useState<boolean>(false);

  // Dialogue Studio state
  const [dialogueSpeakers, setDialogueSpeakers] = useState<
    [DialogueSpeakerConfig, DialogueSpeakerConfig]
  >(() => [
    { ...DIALOGUE_PRESETS[0].speakers[0] },
    { ...DIALOGUE_PRESETS[0].speakers[1] },
  ]);
  const [dialogueTurns, setDialogueTurns] = useState<DialogueTurn[]>(() =>
    DIALOGUE_PRESETS[0].turns.map((t) => ({ ...t }))
  );
  const [dialogueError, setDialogueError] = useState<string | null>(null);
  const [isGeneratingDialogue, setIsGeneratingDialogue] = useState<boolean>(false);

  // Voice Library modal & audition state
  const [createPersonaModalOpen, setCreatePersonaModalOpen] = useState(false);
  const [auditioningVoiceId, setAuditioningVoiceId] = useState<string | null>(null);
  const [incomingSharedVoice, setIncomingSharedVoice] =
    useState<VoiceProfile | null>(() => {
      const token = new URLSearchParams(window.location.search).get("voice");
      return token ? decodeSharedVoiceToken(token) : null;
    });

  // History & Player state
  const [historyItems, setHistoryItems] = useState<GenerationItem[]>([]);
  const [activeTrack, setActiveTrack] = useState<ActiveTrack | null>(null);
  const [streamLevel, setStreamLevel] = useState<number>(0);

  const streamAbortRef = useRef<AbortController | null>(null);
  const streamPlayerRef = useRef<StreamingPcmPlayer | null>(null);

  useEffect(() => {
    loadHistoryItems().then((items) => setHistoryItems(items));
  }, []);

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
    });
    const unsubscribeVoices = subscribeToPublicVoices(
      (voices) => {
        setPublicVoices(voices);
      },
      (err) => {
        console.error("Failed to sync public voices:", err);
      }
    );
    return () => {
      unsubscribeAuth();
      unsubscribeVoices();
    };
  }, []);

  useEffect(() => {
    saveCustomVoices(customVoices);
  }, [customVoices]);

  const selectedVoice =
    allVoices.find((v) => v.id === selectedVoiceId) || CORE_VOICES[0];

  const stopActiveStream = async () => {
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    if (streamPlayerRef.current) {
      await streamPlayerRef.current.stop();
      streamPlayerRef.current = null;
    }
    setStreamLevel(0);
  };

  const handleSelectVoice = (voice: VoiceProfile) => {
    setSelectedVoiceId(voice.id);
    if (voice.isCharacter || voice.isCustom) {
      if (voice.defaultStyle) {
        setStylePrompt(voice.defaultStyle);
      }
      setTtsModel(voice.recommendedModel || "gemini-3.8-flash-tts");
    } else if (voice.recommendedModel) {
      setTtsModel(voice.recommendedModel);
    }
  };

  const handleUseVoiceFromLibrary = (voice: VoiceProfile) => {
    handleSelectVoice(voice);
    setActiveView("tts");
  };

  const handleCreateCustomVoice = async (voice: VoiceProfile) => {
    if (voice.isPublic !== false) {
      try {
        const published = await publishPublicVoice(voice);
        setPublicVoices((prev) =>
          prev.some((v) => v.id === published.id) ? prev : [published, ...prev]
        );
        setSelectedVoiceId(published.id);
        setStylePrompt(published.defaultStyle);
        setTtsModel("gemini-3.8-flash-tts");
        return;
      } catch (err) {
        console.error("Unable to publish voice publicly, saving locally:", err);
      }
    }

    const localVoice: VoiceProfile = { ...voice, isPublic: false };
    setCustomVoices((prev) => [localVoice, ...prev]);
    setSelectedVoiceId(localVoice.id);
    setStylePrompt(localVoice.defaultStyle);
    setTtsModel("gemini-3.8-flash-tts");
  };

  const handlePublishLocalVoice = async (voice: VoiceProfile) => {
    setPublishingVoiceId(voice.id);
    try {
      const published = await publishPublicVoice(voice);
      setPublicVoices((prev) =>
        prev.some((v) => v.id === published.id) ? prev : [published, ...prev]
      );
      setCustomVoices((prev) => prev.filter((v) => v.id !== voice.id));
      if (selectedVoiceId === voice.id) {
        setSelectedVoiceId(published.id);
      }
    } catch (err) {
      setTtsError(
        err instanceof Error
          ? "Unable to publish custom voice right now."
          : "Unable to publish custom voice."
      );
    } finally {
      setPublishingVoiceId(null);
    }
  };

  const handleDeleteCustomVoice = async (voice: VoiceProfile) => {
    if (voice.isPublic) {
      await deletePublicVoice(voice.id);
      setPublicVoices((prev) => prev.filter((v) => v.id !== voice.id));
    }
    setCustomVoices((prev) => prev.filter((v) => v.id !== voice.id));
    if (selectedVoiceId === voice.id) {
      setSelectedVoiceId(CORE_VOICES[0].id);
    }
  };

  const clearSharedVoiceParam = () => {
    const url = new URL(window.location.href);
    if (url.searchParams.has("voice")) {
      url.searchParams.delete("voice");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const matchingSavedSharedVoice = useMemo(() => {
    if (!incomingSharedVoice) return null;
    return (
      allVoices.find(
        (v) =>
          v.id === incomingSharedVoice.id ||
          (v.isCustom &&
            v.name === incomingSharedVoice.name &&
            v.baseVoice === incomingSharedVoice.baseVoice &&
            v.defaultStyle === incomingSharedVoice.defaultStyle)
      ) || null
    );
  }, [allVoices, incomingSharedVoice]);

  const handleSaveSharedVoice = (useInStudio: boolean) => {
    if (!incomingSharedVoice) return;
    let targetVoice = matchingSavedSharedVoice;
    if (!targetVoice) {
      targetVoice = incomingSharedVoice;
      setCustomVoices((prev) => [targetVoice!, ...prev]);
    }

    clearSharedVoiceParam();
    setIncomingSharedVoice(null);

    if (useInStudio) {
      handleSelectVoice(targetVoice);
      setActiveView("tts");
    } else {
      setActiveView("voices");
    }
  };

  const handleDismissSharedVoice = () => {
    clearSharedVoiceParam();
    setIncomingSharedVoice(null);
  };

  const handleAuditionVoice = async (voice: VoiceProfile, customLine?: string) => {
    setAuditioningVoiceId(voice.id);
    setTtsError(null);
    await stopActiveStream();

    try {
      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: customLine || voice.auditionText,
          voiceName: voice.baseVoice,
          style: voice.defaultStyle,
          model:
            voice.recommendedModel ||
            (voice.isCharacter || voice.isCustom
              ? "gemini-3.8-flash-tts"
              : "gemini-3.8-flash-lite-tts"),
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Unable to audition voice.");
      }

      const blob = wavBase64ToBlob(payload.audioBase64);
      const { duration, peaks } = await decodeAudioDurationAndPeaks(blob);

      setActiveTrack({
        id: `audition_${voice.id}_${Date.now()}`,
        title: `${voice.name} Audition`,
        subtitle: `${voice.register} · ${voice.timbre}`,
        blob,
        durationSeconds: duration,
        peaks,
        isStreaming: false,
      });
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : "Voice audition failed.");
    } finally {
      setAuditioningVoiceId(null);
    }
  };

  const handleGenerateSpeech = async () => {
    const cleanText = scriptText.trim();
    if (!cleanText || isGeneratingTts) return;

    setTtsError(null);
    setIsGeneratingTts(true);
    await stopActiveStream();

    const clipTitle =
      cleanText.slice(0, 48) + (cleanText.length > 48 ? "..." : "");

    try {
      if (useStreaming) {
        const controller = new AbortController();
        streamAbortRef.current = controller;
        const player = new StreamingPcmPlayer(1, (lvl) => setStreamLevel(lvl));
        streamPlayerRef.current = player;

        const trackId = `clip_${Date.now()}`;
        setActiveTrack({
          id: trackId,
          title: clipTitle,
          subtitle: `${selectedVoice.name} · Streaming`,
          blob: null,
          durationSeconds: 0,
          peaks: [],
          isStreaming: true,
        });

        const response = await fetch("/api/tts/stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            voiceName: selectedVoice.baseVoice,
            style: stylePrompt.trim(),
            model: ttsModel,
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          const errJson = await response.json().catch(() => ({}));
          throw new Error(errJson.error || "Streaming synthesis failed.");
        }

        if (!response.body) {
          throw new Error("Streaming response body is unavailable.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        const pcmChunks: Uint8Array[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() || "";

          for (const evt of events) {
            const line = evt
              .split("\n")
              .find((l) => l.startsWith("data: "));
            if (!line) continue;
            const rawJson = line.slice(6);
            let parsed: { chunk?: string; done?: boolean; error?: string };
            try {
              parsed = JSON.parse(rawJson);
            } catch {
              continue;
            }
            if (parsed.error) {
              throw new Error(parsed.error);
            }
            if (parsed.chunk) {
              const bytes = base64ToUint8Array(parsed.chunk);
              pcmChunks.push(bytes);
              player.enqueuePcm(bytes);
            }
          }
        }

        const combinedPcm = concatUint8Arrays(pcmChunks);
        if (combinedPcm.length === 0) {
          throw new Error("No audio chunks were received from the stream.");
        }

        // Wait briefly if live playback still has buffered tail so we don't overlap when switching to WAV deck
        const remainingMs = Math.min(2500, Math.round(player.getRemainingSeconds() * 1000));
        if (remainingMs > 80) {
          await new Promise((r) => setTimeout(r, remainingMs));
        }
        await player.stop();
        streamPlayerRef.current = null;
        streamAbortRef.current = null;
        setStreamLevel(0);

        const wavBlob = pcmToWavBlob(combinedPcm, 24000, 1, 16);
        const { duration, peaks } = await decodeAudioDurationAndPeaks(wavBlob);

        const newItem: GenerationItem = {
          id: trackId,
          createdAt: Date.now(),
          mode: "single",
          title: clipTitle,
          text: cleanText,
          voiceLabel: selectedVoice.name,
          model: ttsModel,
          style: stylePrompt.trim() || undefined,
          durationSeconds: duration,
          charCount: cleanText.length,
          audioBlob: wavBlob,
          peaks,
        };

        await saveHistoryItem(newItem);
        setHistoryItems((prev) => [newItem, ...prev]);

        setActiveTrack({
          id: newItem.id,
          title: newItem.title,
          subtitle: `${selectedVoice.name} · ${ttsModel === "gemini-3.8-flash-tts" ? "Flash Studio" : "Flash Lite"}`,
          blob: wavBlob,
          durationSeconds: duration,
          peaks,
          isStreaming: false,
        });
      } else {
        const response = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: cleanText,
            voiceName: selectedVoice.baseVoice,
            style: stylePrompt.trim(),
            model: ttsModel,
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload.error || "Speech synthesis failed.");
        }

        const wavBlob = wavBase64ToBlob(payload.audioBase64);
        const { duration, peaks } = await decodeAudioDurationAndPeaks(wavBlob);

        const newItem: GenerationItem = {
          id: `clip_${Date.now()}`,
          createdAt: Date.now(),
          mode: "single",
          title: clipTitle,
          text: cleanText,
          voiceLabel: selectedVoice.name,
          model: ttsModel,
          style: stylePrompt.trim() || undefined,
          durationSeconds: duration,
          charCount: cleanText.length,
          audioBlob: wavBlob,
          peaks,
        };

        await saveHistoryItem(newItem);
        setHistoryItems((prev) => [newItem, ...prev]);

        setActiveTrack({
          id: newItem.id,
          title: newItem.title,
          subtitle: `${selectedVoice.name} · ${ttsModel === "gemini-3.8-flash-tts" ? "Flash Studio" : "Flash Lite"}`,
          blob: wavBlob,
          durationSeconds: duration,
          peaks,
          isStreaming: false,
        });
      }
    } catch (err) {
      await stopActiveStream();
      if ((err as Error).name !== "AbortError") {
        setTtsError(err instanceof Error ? err.message : "Speech synthesis failed.");
      }
    } finally {
      setIsGeneratingTts(false);
    }
  };

  const handleGenerateDialogue = async () => {
    const validTurns = dialogueTurns
      .filter((t) => t.text.trim().length > 0)
      .map((t) => {
        const sp = t.speakerId === "A" ? dialogueSpeakers[0] : dialogueSpeakers[1];
        return {
          speaker: sp.speaker.trim() || (t.speakerId === "A" ? "Speaker 1" : "Speaker 2"),
          text: t.text.trim(),
          style: sp.style.trim(),
        };
      });

    if (validTurns.length === 0 || isGeneratingDialogue) return;

    setDialogueError(null);
    setIsGeneratingDialogue(true);
    await stopActiveStream();

    try {
      const spAName = dialogueSpeakers[0].speaker.trim() || "Speaker 1";
      const spBName = dialogueSpeakers[1].speaker.trim() || "Speaker 2";

      const response = await fetch("/api/tts/dialogue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          speakers: [
            {
              speaker: spAName,
              voiceName: dialogueSpeakers[0].voiceName,
              style: dialogueSpeakers[0].style.trim(),
            },
            {
              speaker: spBName,
              voiceName: dialogueSpeakers[1].voiceName,
              style: dialogueSpeakers[1].style.trim(),
            },
          ],
          turns: validTurns,
        }),
      });

      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || "Dialogue synthesis failed.");
      }

      const wavBlob = wavBase64ToBlob(payload.audioBase64);
      const { duration, peaks } = await decodeAudioDurationAndPeaks(wavBlob);

      const combinedScript = validTurns
        .map((t) => `${t.speaker}: ${t.text}`)
        .join("\n");

      const newItem: GenerationItem = {
        id: `dlg_${Date.now()}`,
        createdAt: Date.now(),
        mode: "dialogue",
        title: `${spAName} & ${spBName} Dialogue`,
        text: combinedScript,
        voiceLabel: `${spAName} (${dialogueSpeakers[0].voiceName}) · ${spBName} (${dialogueSpeakers[1].voiceName})`,
        model: "gemini-3.8-flash-tts",
        durationSeconds: duration,
        charCount: combinedScript.length,
        audioBlob: wavBlob,
        peaks,
      };

      await saveHistoryItem(newItem);
      setHistoryItems((prev) => [newItem, ...prev]);

      setActiveTrack({
        id: newItem.id,
        title: newItem.title,
        subtitle: "Dual-Speaker Dialogue · Flash Studio",
        blob: wavBlob,
        durationSeconds: duration,
        peaks,
        isStreaming: false,
      });
    } catch (err) {
      setDialogueError(
        err instanceof Error ? err.message : "Dialogue synthesis failed."
      );
    } finally {
      setIsGeneratingDialogue(false);
    }
  };

  const handlePlayHistoryItem = async (item: GenerationItem) => {
    await stopActiveStream();
    setActiveTrack({
      id: item.id,
      title: item.title,
      subtitle: item.voiceLabel,
      blob: item.audioBlob,
      durationSeconds: item.durationSeconds,
      peaks: item.peaks,
      isStreaming: false,
    });
  };

  const handleLoadIntoEditor = (item: GenerationItem) => {
    if (item.mode === "single") {
      setScriptText(item.text);
      if (item.style) setStylePrompt(item.style);
      setTtsModel(item.model);
      const matched = allVoices.find((v) => v.name === item.voiceLabel);
      if (matched) setSelectedVoiceId(matched.id);
      setActiveView("tts");
    } else {
      setActiveView("dialogue");
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    await deleteHistoryItem(id);
    setHistoryItems((prev) => prev.filter((item) => item.id !== id));
    if (activeTrack?.id === id) {
      setActiveTrack(null);
    }
  };

  const handleClearHistory = async () => {
    await clearAllHistory();
    setHistoryItems([]);
  };

  const totalCharsSynthesized = useMemo(
    () => historyItems.reduce((sum, item) => sum + item.charCount, 0),
    [historyItems]
  );

  const viewBreadcrumb =
    activeView === "tts"
      ? "Speech Synthesis"
      : activeView === "dialogue"
        ? "Dialogue Studio"
        : activeView === "voices"
          ? "Voice Library"
          : "History";

  return (
    <div className="min-h-screen bg-[#131417] text-[#ECEDF0] flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-40 w-[248px] bg-[#1B1D22] border-r border-[#2A2D35] flex flex-col justify-between transition-transform duration-150 lg:translate-x-0 ${
          mobileMenuOpen ? "translate-x-0" : "-translate-x-full"
        }`}
        aria-label="Primary Sidebar"
      >
        <div>
          {/* Single-line Brand Header */}
          <div className="h-14 px-5 border-b border-[#2A2D35] flex items-center justify-between">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                setActiveView("tts");
                setMobileMenuOpen(false);
              }}
              className="inline-flex items-center gap-2.5 text-base font-display font-bold tracking-tight text-[#ECEDF0] whitespace-nowrap shrink-0"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[#E09F3E]"
              >
                <rect x="2" y="9" width="2.5" height="6" rx="1.25" fill="currentColor" />
                <rect x="7" y="5" width="2.5" height="14" rx="1.25" fill="currentColor" />
                <rect x="12" y="2" width="2.5" height="20" rx="1.25" fill="currentColor" />
                <rect x="17" y="6" width="2.5" height="12" rx="1.25" fill="currentColor" />
              </svg>
              <span>Cadence</span>
            </a>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0]"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Navigation Links */}
          <nav className="p-3 flex flex-col gap-1" aria-label="Workspace Views">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-[#24272E] text-[#ECEDF0] border border-[#323642]"
                      : "text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#22252B] border border-transparent"
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-[#E09F3E]" : ""
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.id === "history" && historyItems.length > 0 && (
                    <span
                      className={`text-xs font-mono tabular-nums ${
                        isActive ? "text-[#E09F3E]" : "text-[#717784]"
                      }`}
                    >
                      {historyItems.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Creator Account & Workspace Summary */}
        <div className="border-t border-[#2A2D35]">
          <div className="px-4 py-3 border-b border-[#2A2D35]">
            {authUser ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#ECEDF0] truncate">
                    {authUser.displayName || "Creator Account"}
                  </p>
                  <p className="text-[11px] text-[#717784] truncate">
                    Public voices synced
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    void signOutUser();
                  }}
                  aria-label="Sign out"
                  className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E] shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  void signInWithGoogle().catch(() => undefined);
                }}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5 text-[#E09F3E]" />
                <span>Sign in with Google</span>
              </button>
            )}
          </div>

          <div className="p-4">
            <p className="text-xs font-semibold text-[#ECEDF0]">Workspace Archive</p>
            <div className="mt-2 flex items-center justify-between text-xs text-[#717784]">
              <span>Public voices</span>
              <span className="font-mono tabular-nums text-[#ECEDF0]">
                {publicVoices.length}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-[#717784]">
              <span>Clips stored</span>
              <span className="font-mono tabular-nums text-[#ECEDF0]">
                {historyItems.length}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between text-xs text-[#717784]">
              <span>Characters rendered</span>
              <span className="font-mono tabular-nums text-[#ECEDF0]">
                {totalCharsSynthesized.toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left + 1 primary contextual action on right */}
        <header className="h-14 bg-[#1B1D22] border-b border-[#2A2D35] px-4 lg:px-8 flex items-center justify-between gap-8 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#717784] whitespace-nowrap">Studio</span>
              <span className="text-[#3F4451]" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#ECEDF0] truncate">
                {viewBreadcrumb}
              </h1>
            </div>
          </div>

          <div className="shrink-0">
            {activeView === "tts" && (
              <button
                type="button"
                onClick={() => {
                  setScriptText("");
                  setTtsError(null);
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
              >
                New Script
              </button>
            )}
            {activeView === "dialogue" && (
              <button
                type="button"
                onClick={() => {
                  setDialogueTurns([
                    { id: `turn_${Date.now()}_1`, speakerId: "A", text: "" },
                    { id: `turn_${Date.now()}_2`, speakerId: "B", text: "" },
                  ]);
                  setDialogueError(null);
                }}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
              >
                New Dialogue
              </button>
            )}
            {activeView === "voices" && (
              <button
                type="button"
                onClick={() => setCreatePersonaModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Persona</span>
              </button>
            )}
            {activeView === "history" && historyItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearHistory}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] text-[#A1A7B3] hover:text-[#F87171] hover:border-[#5C262C] transition-colors whitespace-nowrap shrink-0"
              >
                Clear Archive
              </button>
            )}
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main
          className={`flex-1 px-4 lg:px-8 py-6 max-w-[1264px] w-full mx-auto ${
            activeTrack ? "pb-32" : "pb-10"
          }`}
        >
          {activeView === "tts" && (
            <SpeechSynthesisView
              text={scriptText}
              onTextChange={setScriptText}
              voices={allVoices}
              selectedVoiceId={selectedVoice.id}
              onSelectVoice={handleSelectVoice}
              model={ttsModel}
              onModelChange={setTtsModel}
              stylePrompt={stylePrompt}
              onStylePromptChange={setStylePrompt}
              useStreaming={useStreaming}
              onUseStreamingChange={setUseStreaming}
              isGenerating={isGeneratingTts}
              auditioningVoiceId={auditioningVoiceId}
              errorMessage={ttsError}
              onGenerate={handleGenerateSpeech}
              onAuditionVoice={(voice) => handleAuditionVoice(voice)}
            />
          )}

          {activeView === "dialogue" && (
            <DialogueStudioView
              voices={allVoices}
              speakers={dialogueSpeakers}
              onSpeakersChange={setDialogueSpeakers}
              turns={dialogueTurns}
              onTurnsChange={setDialogueTurns}
              isGenerating={isGeneratingDialogue}
              errorMessage={dialogueError}
              onGenerateDialogue={handleGenerateDialogue}
            />
          )}

          {activeView === "voices" && (
            <VoiceLibraryView
              voices={allVoices}
              selectedVoiceId={selectedVoice.id}
              auditioningVoiceId={auditioningVoiceId}
              publishingVoiceId={publishingVoiceId}
              currentUserUid={authUser?.uid || null}
              onUseVoice={handleUseVoiceFromLibrary}
              onAuditionVoice={handleAuditionVoice}
              onCreateCustomVoice={handleCreateCustomVoice}
              onPublishLocalVoice={handlePublishLocalVoice}
              onDeleteCustomVoice={handleDeleteCustomVoice}
              createModalOpen={createPersonaModalOpen}
              onCreateModalOpenChange={setCreatePersonaModalOpen}
            />
          )}

          {activeView === "history" && (
            <HistoryView
              items={historyItems}
              activeTrackId={activeTrack?.id || null}
              onPlayItem={handlePlayHistoryItem}
              onLoadIntoEditor={handleLoadIntoEditor}
              onDeleteItem={handleDeleteHistoryItem}
              onOpenStudio={() => setActiveView("tts")}
            />
          )}
        </main>
      </div>

      {/* Incoming Shared Voice Modal */}
      {incomingSharedVoice && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="incoming-shared-voice-title"
        >
          <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl w-full max-w-lg p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#2A2D35]">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#E09F3E]" />
                <h2
                  id="incoming-shared-voice-title"
                  className="text-base font-semibold text-[#ECEDF0]"
                >
                  Shared Custom Voice
                </h2>
              </div>
              <button
                type="button"
                onClick={handleDismissSharedVoice}
                className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                aria-label="Dismiss shared voice"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-4">
              <div className="flex items-center gap-3.5">
                <VoiceAvatar
                  name={incomingSharedVoice.name}
                  avatarUrl={incomingSharedVoice.avatarUrl}
                  accentTone={incomingSharedVoice.accentTone}
                  size="lg"
                />
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-[#ECEDF0] truncate">
                    {incomingSharedVoice.name}
                  </h3>
                  <p className="text-xs text-[#A1A7B3] truncate">
                    {incomingSharedVoice.register} · {incomingSharedVoice.timbre}
                  </p>
                  <p className="text-xs text-[#717784] mt-0.5 truncate">
                    {incomingSharedVoice.isCloned &&
                    incomingSharedVoice.sampleDurationSeconds
                      ? `Cloned · ${incomingSharedVoice.sampleDurationSeconds}s sample · Base: ${incomingSharedVoice.baseVoice}`
                      : `${incomingSharedVoice.useCase} · Base: ${incomingSharedVoice.baseVoice}`}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-[#16171B] border border-[#2A2D35]">
                <p className="text-xs font-semibold text-[#ECEDF0] mb-1">
                  Vocal Direction
                </p>
                <p className="text-sm text-[#A1A7B3] leading-relaxed">
                  {incomingSharedVoice.description}
                </p>
              </div>

              {matchingSavedSharedVoice && (
                <p className="text-xs text-[#A1A7B3]">
                  This voice persona is already saved in your Voice Library.
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[#2A2D35] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleAuditionVoice(incomingSharedVoice)}
                disabled={auditioningVoiceId === incomingSharedVoice.id}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {auditioningVoiceId === incomingSharedVoice.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E09F3E]" />
                    <span>Synthesizing...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#E09F3E]" />
                    <span>Audition</span>
                  </>
                )}
              </button>

              <div className="flex items-center gap-2">
                {!matchingSavedSharedVoice && (
                  <button
                    type="button"
                    onClick={() => handleSaveSharedVoice(false)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Save to Library</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleSaveSharedVoice(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors whitespace-nowrap shrink-0"
                >
                  <span>
                    {matchingSavedSharedVoice
                      ? "Use in Studio"
                      : "Save & Use in Studio"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom Waveform Audio Player */}
      <AudioPlayerBar
        track={activeTrack}
        streamLevel={streamLevel}
        onStopStream={stopActiveStream}
        onClose={() => setActiveTrack(null)}
      />
    </div>
  );
}
