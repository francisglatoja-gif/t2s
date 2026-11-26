import { useRef, useState } from "react";
import { ArrowLeftRight, Loader2, Plus, Trash2, Users } from "lucide-react";
import { CORE_VOICES, DIALOGUE_PRESETS, STYLE_PRESETS } from "../data/voices";
import type {
  BaseVoiceName,
  DialogueSpeakerConfig,
  DialogueTurn,
  VoiceProfile,
} from "../types/tts";
import { VoiceAvatar } from "./VoiceAvatar";

interface DialogueStudioViewProps {
  voices: VoiceProfile[];
  speakers: [DialogueSpeakerConfig, DialogueSpeakerConfig];
  onSpeakersChange: (speakers: [DialogueSpeakerConfig, DialogueSpeakerConfig]) => void;
  turns: DialogueTurn[];
  onTurnsChange: (turns: DialogueTurn[]) => void;
  isGenerating: boolean;
  errorMessage: string | null;
  onGenerateDialogue: () => void;
}

const DIALOGUE_CUES = [
  { tag: "|yeah|", label: "|yeah|" },
  { tag: "|mhm|", label: "|mhm|" },
  { tag: "<breath>", label: "<breath>" },
  { tag: "<laugh>", label: "<laugh>" },
  { tag: "<gasp>", label: "<gasp>" },
];

export function DialogueStudioView({
  voices,
  speakers,
  onSpeakersChange,
  turns,
  onTurnsChange,
  isGenerating,
  errorMessage,
  onGenerateDialogue,
}: DialogueStudioViewProps) {
  const [focusedTurnId, setFocusedTurnId] = useState<string | null>(
    turns[0]?.id || null
  );
  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const updateSpeaker = (
    idx: 0 | 1,
    patch: Partial<DialogueSpeakerConfig>
  ) => {
    const next: [DialogueSpeakerConfig, DialogueSpeakerConfig] = [
      { ...speakers[0] },
      { ...speakers[1] },
    ];
    next[idx] = { ...next[idx], ...patch };
    onSpeakersChange(next);
  };

  const addTurn = () => {
    const lastTurn = turns[turns.length - 1];
    const nextSpeakerId: "A" | "B" = lastTurn?.speakerId === "A" ? "B" : "A";
    const newTurn: DialogueTurn = {
      id: `turn_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      speakerId: nextSpeakerId,
      text: "",
    };
    onTurnsChange([...turns, newTurn]);
    setFocusedTurnId(newTurn.id);
    requestAnimationFrame(() => {
      inputRefs.current[newTurn.id]?.focus();
    });
  };

  const updateTurnText = (id: string, text: string) => {
    onTurnsChange(turns.map((t) => (t.id === id ? { ...t, text } : t)));
  };

  const toggleTurnSpeaker = (id: string) => {
    onTurnsChange(
      turns.map((t) =>
        t.id === id ? { ...t, speakerId: t.speakerId === "A" ? "B" : "A" } : t
      )
    );
  };

  const removeTurn = (id: string) => {
    if (turns.length <= 1) return;
    onTurnsChange(turns.filter((t) => t.id !== id));
  };

  const insertCueIntoFocusedTurn = (tag: string) => {
    const targetId = focusedTurnId || turns[0]?.id;
    if (!targetId) return;
    const turn = turns.find((t) => t.id === targetId);
    if (!turn) return;

    const el = inputRefs.current[targetId];
    if (!el) {
      updateTurnText(targetId, turn.text ? `${turn.text} ${tag}` : tag);
      return;
    }

    const start = el.selectionStart ?? turn.text.length;
    const end = el.selectionEnd ?? turn.text.length;
    const before = turn.text.slice(0, start);
    const after = turn.text.slice(end);
    const lead = before.length > 0 && !/\s$/.test(before) ? " " : "";
    const trail = after.length > 0 && !/^\s/.test(after) ? " " : "";
    const insertion = `${lead}${tag}${trail}`;
    updateTurnText(targetId, before + insertion + after);

    requestAnimationFrame(() => {
      el.focus();
      const pos = before.length + insertion.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const loadPreset = (presetIndex: number) => {
    const preset = DIALOGUE_PRESETS[presetIndex];
    if (!preset) return;
    onSpeakersChange([
      { ...preset.speakers[0] },
      { ...preset.speakers[1] },
    ]);
    onTurnsChange(preset.turns.map((t) => ({ ...t })));
    setFocusedTurnId(preset.turns[0]?.id || null);
  };

  const totalChars = turns.reduce((acc, t) => acc + t.text.length, 0);
  const hasValidLines = turns.some((t) => t.text.trim().length > 0);

  return (
    <div className="flex flex-col gap-6">
      {/* Top Speaker Pair Configuration */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {([0, 1] as const).map((idx) => {
          const sp = speakers[idx];
          const matchedVoice =
            CORE_VOICES.find((v) => v.baseVoice === sp.voiceName) || CORE_VOICES[0];

          return (
            <section
              key={sp.id}
              className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl p-4 flex flex-col gap-3.5"
              aria-label={`Speaker ${idx + 1} configuration`}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <VoiceAvatar
                    name={matchedVoice.name}
                    avatarUrl={matchedVoice.avatarUrl}
                    size="sm"
                  />
                  <span className="text-xs font-semibold text-[#717784] whitespace-nowrap">
                    Speaker {idx === 0 ? "1" : "2"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value=""
                    onChange={(e) => {
                      const chosen = voices.find((v) => v.id === e.target.value);
                      if (!chosen) return;
                      updateSpeaker(idx, {
                        speaker: chosen.name,
                        voiceName: chosen.baseVoice,
                        style: chosen.defaultStyle,
                      });
                    }}
                    aria-label={`Apply character preset for Speaker ${idx + 1}`}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] focus:outline-none focus:border-[#E09F3E] max-w-[165px]"
                  >
                    <option value="">Load Character...</option>
                    {voices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name} — {v.timbre}
                      </option>
                    ))}
                  </select>

                  <select
                    value={sp.voiceName}
                    onChange={(e) =>
                      updateSpeaker(idx, {
                        voiceName: e.target.value as BaseVoiceName,
                      })
                    }
                    aria-label={`Select base voice for Speaker ${idx + 1}`}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] focus:outline-none focus:border-[#E09F3E]"
                  >
                    {CORE_VOICES.map((v) => (
                      <option key={v.id} value={v.baseVoice}>
                        {v.name} ({v.register})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[120px_1fr_132px] gap-2.5">
                <input
                  type="text"
                  value={sp.speaker}
                  onChange={(e) => updateSpeaker(idx, { speaker: e.target.value })}
                  placeholder={`Speaker ${idx + 1}`}
                  aria-label={`Speaker ${idx + 1} name`}
                  className="px-3 py-2 text-sm font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
                />
                <input
                  type="text"
                  value={sp.style}
                  onChange={(e) => updateSpeaker(idx, { style: e.target.value })}
                  placeholder="Delivery style (e.g., Warm, curious co-host)"
                  aria-label={`Speaker ${idx + 1} style`}
                  className="px-3 py-2 text-xs rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
                />
                <select
                  value=""
                  onChange={(e) => {
                    const preset = STYLE_PRESETS.find(
                      (p) => p.label === e.target.value
                    );
                    if (!preset) return;
                    updateSpeaker(idx, { style: preset.prompt });
                  }}
                  aria-label={`Select delivery style preset for Speaker ${idx + 1}`}
                  className="px-2.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#A1A7B3] focus:outline-none focus:border-[#E09F3E]"
                >
                  <option value="">Style preset...</option>
                  {STYLE_PRESETS.map((preset) => (
                    <option key={preset.label} value={preset.label}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>
            </section>
          );
        })}
      </div>

      {/* Screenplay Builder Panel */}
      <section
        className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl flex flex-col"
        aria-label="Dialogue Screenplay"
      >
        {/* Toolbar */}
        <div className="px-5 py-3.5 border-b border-[#2A2D35] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto">
            <span className="text-xs font-medium text-[#717784] whitespace-nowrap shrink-0 mr-1">
              Templates
            </span>
            {DIALOGUE_PRESETS.map((preset, idx) => (
              <button
                key={preset.title}
                type="button"
                onClick={() => loadPreset(idx)}
                className="px-2.5 py-1 text-xs font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {preset.title}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs text-[#717784] whitespace-nowrap mr-1">
              Insert cue
            </span>
            {DIALOGUE_CUES.map((cue) => (
              <button
                key={cue.tag}
                type="button"
                onClick={() => insertCueIntoFocusedTurn(cue.tag)}
                className="px-2 py-1 text-xs font-mono text-[#ECEDF0] bg-[#16171B] border border-[#2A2D35] hover:border-[#E09F3E]/60 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {cue.label}
              </button>
            ))}
          </div>
        </div>

        {/* Turn Rows */}
        <div className="divide-y divide-[#2A2D35] bg-[#16171B]">
          {turns.map((turn, index) => {
            const activeSpeaker =
              turn.speakerId === "A" ? speakers[0] : speakers[1];
            const isA = turn.speakerId === "A";

            return (
              <div
                key={turn.id}
                className="px-5 py-4 flex flex-col sm:flex-row sm:items-start gap-3 hover:bg-[#1B1D22]/70 transition-colors"
              >
                <div className="flex items-center justify-between sm:w-44 shrink-0 pt-1">
                  <button
                    type="button"
                    onClick={() => toggleTurnSpeaker(turn.id)}
                    title="Click to switch speaker"
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                      isA
                        ? "bg-[#E09F3E] text-[#131417] border-[#E09F3E]"
                        : "bg-[#24272E] text-[#ECEDF0] border-[#323642] hover:border-[#464C5A]"
                    }`}
                  >
                    <span className="max-w-[96px] truncate">
                      {activeSpeaker.speaker || (isA ? "Speaker 1" : "Speaker 2")}
                    </span>
                    <ArrowLeftRight className="w-3 h-3 opacity-75 shrink-0" />
                  </button>

                  <span className="text-xs font-mono tabular-nums text-[#717784] sm:hidden">
                    #{index + 1}
                  </span>
                </div>

                <textarea
                  ref={(el) => {
                    inputRefs.current[turn.id] = el;
                  }}
                  rows={2}
                  value={turn.text}
                  onFocus={() => setFocusedTurnId(turn.id)}
                  onChange={(e) => updateTurnText(turn.id, e.target.value)}
                  placeholder={`Write ${activeSpeaker.speaker || "speaker"}'s line...`}
                  className="flex-1 bg-transparent text-sm leading-relaxed text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none resize-none"
                />

                <button
                  type="button"
                  onClick={() => removeTurn(turn.id)}
                  disabled={turns.length <= 1}
                  aria-label="Remove dialogue line"
                  className="p-2 rounded-md text-[#717784] hover:text-[#F87171] hover:bg-[#2A181B] disabled:opacity-30 disabled:pointer-events-none transition-colors self-end sm:self-start"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>

        {errorMessage && (
          <div className="px-5 py-3 border-t border-[#2A2D35]">
            <div
              role="alert"
              className="px-4 py-3 rounded-lg bg-[#2A181B] border border-[#5C262C] text-sm text-[#FCA5A5]"
            >
              {errorMessage}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[#2A2D35] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={addTurn}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Turn</span>
            </button>

            <span className="text-xs font-mono tabular-nums text-[#717784]">
              {turns.length} turns · {totalChars.toLocaleString()} chars
            </span>
          </div>

          <button
            type="button"
            onClick={onGenerateDialogue}
            disabled={isGenerating || !hasValidLines}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#E09F3E] text-[#131417] text-sm font-semibold hover:bg-[#EBAC4D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Synthesizing Dialogue...</span>
              </>
            ) : (
              <>
                <Users className="w-4 h-4" />
                <span>Generate Dialogue</span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
}
