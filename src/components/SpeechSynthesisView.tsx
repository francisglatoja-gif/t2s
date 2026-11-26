import { useRef, useState } from "react";
import { ChevronDown, Loader2, Play, Search, Sparkles, Volume2 } from "lucide-react";
import { SAMPLE_SCRIPTS, STYLE_PRESETS } from "../data/voices";
import type { TtsModelId, VoiceProfile } from "../types/tts";
import { estimateReadingSeconds, formatTime } from "../utils/audio";
import { VoiceAvatar } from "./VoiceAvatar";

interface SpeechSynthesisViewProps {
  text: string;
  onTextChange: (val: string) => void;
  voices: VoiceProfile[];
  selectedVoiceId: string;
  onSelectVoice: (voice: VoiceProfile) => void;
  model: TtsModelId;
  onModelChange: (model: TtsModelId) => void;
  stylePrompt: string;
  onStylePromptChange: (val: string) => void;
  useStreaming: boolean;
  onUseStreamingChange: (val: boolean) => void;
  isGenerating: boolean;
  auditioningVoiceId: string | null;
  errorMessage: string | null;
  onGenerate: () => void;
  onAuditionVoice: (voice: VoiceProfile) => void;
}

const VOCAL_CUES = [
  { tag: "<breath>", label: "Breath" },
  { tag: "<laugh>", label: "Laugh" },
  { tag: "<gasp>", label: "Gasp" },
];

export function SpeechSynthesisView({
  text,
  onTextChange,
  voices,
  selectedVoiceId,
  onSelectVoice,
  model,
  onModelChange,
  stylePrompt,
  onStylePromptChange,
  useStreaming,
  onUseStreamingChange,
  isGenerating,
  auditioningVoiceId,
  errorMessage,
  onGenerate,
  onAuditionVoice,
}: SpeechSynthesisViewProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [voiceMenuOpen, setVoiceMenuOpen] = useState(false);
  const [voiceSearch, setVoiceSearch] = useState("");

  const selectedVoice =
    voices.find((v) => v.id === selectedVoiceId) || voices[0];

  const filteredPickerVoices = voices.filter((v) => {
    if (!voiceSearch.trim()) return true;
    const q = voiceSearch.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.timbre.toLowerCase().includes(q) ||
      v.useCase.toLowerCase().includes(q) ||
      (v.category || "").toLowerCase().includes(q)
    );
  });

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const estSeconds = estimateReadingSeconds(text);
  const charCount = text.length;
  const isOverLimit = charCount > 6000;

  const insertCueAtCursor = (cue: string) => {
    const el = textareaRef.current;
    if (!el) {
      onTextChange(text ? `${text} ${cue}` : cue);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const needsLeadingSpace = before.length > 0 && !/\s$/.test(before);
    const needsTrailingSpace = after.length > 0 && !/^\s/.test(after);
    const insertion = `${needsLeadingSpace ? " " : ""}${cue}${needsTrailingSpace ? " " : ""}`;
    const nextValue = before + insertion + after;
    onTextChange(nextValue);

    requestAnimationFrame(() => {
      el.focus();
      const cursorPos = before.length + insertion.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const applySampleScript = (sample: (typeof SAMPLE_SCRIPTS)[number]) => {
    onTextChange(sample.text);
    onStylePromptChange(sample.style);
    if (sample.text.includes("<")) {
      onModelChange("gemini-3.8-flash-tts");
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
      {/* Left: Script Editor Canvas */}
      <section
        className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl flex flex-col min-h-[540px]"
        aria-label="Speech Script Editor"
      >
        {/* Editor Top Utility Row */}
        <div className="px-5 py-3.5 border-b border-[#2A2D35] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-medium text-[#717784] whitespace-nowrap shrink-0 mr-1">
              Samples
            </span>
            {SAMPLE_SCRIPTS.map((sample) => (
              <button
                key={sample.title}
                type="button"
                onClick={() => applySampleScript(sample)}
                className="px-2.5 py-1 text-xs font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {sample.title}
              </button>
            ))}
          </div>

          {text.length > 0 && (
            <button
              type="button"
              onClick={() => onTextChange("")}
              className="text-xs font-medium text-[#717784] hover:text-[#ECEDF0] transition-colors whitespace-nowrap shrink-0"
            >
              Clear
            </button>
          )}
        </div>

        {/* Expressive Cue Toolbar when Flash Studio is active */}
        {model === "gemini-3.8-flash-tts" && (
          <div className="px-5 py-2.5 bg-[#16171B] border-b border-[#2A2D35] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-[#717784] whitespace-nowrap shrink-0 mr-1">
                Insert vocal cue
              </span>
              {VOCAL_CUES.map((cue) => (
                <button
                  key={cue.tag}
                  type="button"
                  onClick={() => insertCueAtCursor(cue.tag)}
                  className="px-2.5 py-1 text-xs font-mono text-[#ECEDF0] bg-[#1B1D22] border border-[#2A2D35] hover:border-[#E09F3E]/60 rounded-md transition-colors whitespace-nowrap shrink-0"
                >
                  + {cue.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-[#717784] whitespace-nowrap">
              Expressive tags active in Flash Studio
            </span>
          </div>
        )}

        {/* Main Script Textarea */}
        <div className="flex-1 flex flex-col p-5 bg-[#16171B]">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Start typing or paste any script here. Choose a voice and style direction on the right, then click Generate Speech."
            aria-label="Text to synthesize"
            className="w-full flex-1 min-h-[340px] resize-none bg-transparent text-[16px] leading-[1.65] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none"
          />

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 px-4 py-3 rounded-lg bg-[#2A181B] border border-[#5C262C] text-sm text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          )}
        </div>

        {/* Bottom Generation Footer */}
        <div className="px-5 py-4 border-t border-[#2A2D35] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-[#717784] font-mono tabular-nums">
            <span className={isOverLimit ? "text-[#F87171] font-medium" : ""}>
              {charCount.toLocaleString()} / 6,000 chars
            </span>
            <span aria-hidden="true">·</span>
            <span>{wordCount.toLocaleString()} words</span>
            <span aria-hidden="true">·</span>
            <span>Est. {formatTime(estSeconds)}</span>
          </div>

          <div className="flex items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A7B3] cursor-pointer select-none whitespace-nowrap shrink-0">
              <input
                type="checkbox"
                checked={useStreaming}
                onChange={(e) => onUseStreamingChange(e.target.checked)}
                className="w-4 h-4 rounded accent-[#E09F3E] cursor-pointer"
              />
              <span>Stream audio live</span>
            </label>

            <button
              type="button"
              onClick={onGenerate}
              disabled={isGenerating || !text.trim() || isOverLimit}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#E09F3E] text-[#131417] text-sm font-semibold hover:bg-[#EBAC4D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E09F3E]"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{useStreaming ? "Streaming..." : "Generating..."}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4" />
                  <span>Generate Speech</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Right: Voice & Delivery Inspector */}
      <aside
        className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl p-5 flex flex-col gap-6"
        aria-label="Voice Settings"
      >
        {/* Voice Selector */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <label className="text-xs font-semibold text-[#ECEDF0] tracking-tight">
              Voice
            </label>
            <button
              type="button"
              onClick={() => onAuditionVoice(selectedVoice)}
              disabled={auditioningVoiceId === selectedVoice.id}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A7B3] hover:text-[#E09F3E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {auditioningVoiceId === selectedVoice.id ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E09F3E]" />
              ) : (
                <Play className="w-3.5 h-3.5 text-[#E09F3E]" />
              )}
              <span>Audition</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setVoiceMenuOpen((o) => !o)}
            aria-expanded={voiceMenuOpen}
            className="w-full flex items-center justify-between gap-3 p-3 rounded-lg border border-[#2A2D35] hover:border-[#3F4451] bg-[#16171B] transition-colors text-left focus-visible:outline-2 focus-visible:outline-[#E09F3E]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <VoiceAvatar
                name={selectedVoice.name}
                avatarUrl={selectedVoice.avatarUrl}
                accentTone={selectedVoice.accentTone}
                size="md"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#ECEDF0] truncate">
                  {selectedVoice.name}
                </p>
                <p className="text-xs text-[#717784] truncate">
                  {selectedVoice.useCase} · {selectedVoice.timbre}
                </p>
              </div>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-[#717784] shrink-0 transition-transform duration-150 ${
                voiceMenuOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {voiceMenuOpen && (
            <div className="mt-2 border border-[#2A2D35] rounded-lg bg-[#16171B] overflow-hidden">
              <div className="p-2 border-b border-[#2A2D35] bg-[#1B1D22]">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#717784] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={voiceSearch}
                    onChange={(e) => setVoiceSearch(e.target.value)}
                    placeholder={`Search ${voices.length} voices & characters...`}
                    aria-label="Filter voice list"
                    className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-[#16171B] border border-[#2A2D35] rounded-md text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
                  />
                </div>
              </div>

              <div className="divide-y divide-[#2A2D35] max-h-72 overflow-y-auto">
                {filteredPickerVoices.length === 0 ? (
                  <div className="px-3 py-5 text-center text-xs text-[#717784]">
                    No voices match "{voiceSearch}".
                  </div>
                ) : (
                  filteredPickerVoices.map((voice) => {
                    const isSelected = voice.id === selectedVoice.id;
                    return (
                      <div
                        key={voice.id}
                        className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                          isSelected ? "bg-[#24272E]" : "hover:bg-[#1E2127]"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectVoice(voice);
                            setVoiceMenuOpen(false);
                          }}
                          className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
                        >
                          <VoiceAvatar
                            name={voice.name}
                            avatarUrl={voice.avatarUrl}
                            accentTone={voice.accentTone}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-[#ECEDF0] truncate">
                              {voice.name}
                            </p>
                            <p className="text-xs text-[#717784] truncate">
                              {voice.useCase} · {voice.timbre}
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onAuditionVoice(voice)}
                          disabled={auditioningVoiceId === voice.id}
                          className="p-1.5 rounded-md text-[#717784] hover:text-[#E09F3E] hover:bg-[#1B1D22] transition-colors shrink-0"
                          title={`Audition ${voice.name}`}
                          aria-label={`Audition ${voice.name}`}
                        >
                          {auditioningVoiceId === voice.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E09F3E]" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-[#2A2D35]" />

        {/* Model Selector */}
        <div>
          <label className="block text-xs font-semibold text-[#ECEDF0] tracking-tight mb-2.5">
            Synthesis Model
          </label>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#16171B] border border-[#2A2D35] rounded-lg">
            <button
              type="button"
              onClick={() => onModelChange("gemini-3.8-flash-lite-tts")}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                model === "gemini-3.8-flash-lite-tts"
                  ? "bg-[#24272E] text-[#ECEDF0]"
                  : "text-[#A1A7B3] hover:text-[#ECEDF0]"
              }`}
            >
              Flash Lite
            </button>
            <button
              type="button"
              onClick={() => onModelChange("gemini-3.8-flash-tts")}
              className={`px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                model === "gemini-3.8-flash-tts"
                  ? "bg-[#24272E] text-[#ECEDF0]"
                  : "text-[#A1A7B3] hover:text-[#ECEDF0]"
              }`}
            >
              Flash Studio
            </button>
          </div>
          <p className="mt-2 text-xs text-[#717784] leading-relaxed">
            {model === "gemini-3.8-flash-lite-tts"
              ? "Low-latency synthesis optimized for articles, narration, and long-form reading."
              : "Expressive studio model supporting vocal design directions and cues like <breath> and <laugh>."}
          </p>
        </div>

        <div className="border-t border-[#2A2D35]" />

        {/* Delivery Style & Direction */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <label
              htmlFor="style-direction"
              className="text-xs font-semibold text-[#ECEDF0] tracking-tight"
            >
              Delivery Style
            </label>
            {stylePrompt && (
              <button
                type="button"
                onClick={() => onStylePromptChange("")}
                className="text-xs text-[#717784] hover:text-[#ECEDF0] transition-colors whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5 mb-3">
            {STYLE_PRESETS.map((preset) => {
              const isActive = stylePrompt === preset.prompt;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    onStylePromptChange(
                      isActive && preset.prompt !== "" ? "" : preset.prompt
                    )
                  }
                  className={`px-2.5 py-1 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? "bg-[#E09F3E] text-[#131417] border-[#E09F3E] font-semibold"
                      : "bg-[#16171B] text-[#A1A7B3] font-medium border-[#2A2D35] hover:border-[#3F4451] hover:text-[#ECEDF0]"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <textarea
            id="style-direction"
            rows={3}
            value={stylePrompt}
            onChange={(e) => onStylePromptChange(e.target.value)}
            placeholder="Describe pacing, warmth, accent, or mood (e.g., Measured, calm midnight radio host)."
            className="w-full rounded-lg border border-[#2A2D35] bg-[#16171B] px-3 py-2.5 text-xs leading-relaxed text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E] resize-none"
          />
        </div>

        <div className="border-t border-[#2A2D35] pt-4 flex items-start gap-2.5 text-xs text-[#717784]">
          <Sparkles className="w-4 h-4 text-[#E09F3E] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Output audio renders at 24kHz 16-bit WAV with instant waveform scrubbing and export.
          </p>
        </div>
      </aside>
    </div>
  );
}
