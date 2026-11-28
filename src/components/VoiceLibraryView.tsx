import { useState } from "react";
import {
  Check,
  Globe,
  Link2,
  Loader2,
  Mic,
  Play,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import { CORE_VOICES } from "../data/voices";
import type { BaseVoiceName, VoiceCategory, VoiceProfile } from "../types/tts";
import { buildVoiceShareUrl, copyTextToClipboard } from "../utils/storage";
import { VoiceAvatar } from "./VoiceAvatar";
import { VoiceCloneUpload } from "./VoiceCloneUpload";

interface VoiceLibraryViewProps {
  voices: VoiceProfile[];
  selectedVoiceId: string;
  auditioningVoiceId: string | null;
  publishingVoiceId: string | null;
  currentUserUid: string | null;
  onUseVoice: (voice: VoiceProfile) => void;
  onAuditionVoice: (voice: VoiceProfile, customText?: string) => void;
  onCreateCustomVoice: (voice: VoiceProfile) => Promise<void> | void;
  onPublishLocalVoice: (voice: VoiceProfile) => Promise<void> | void;
  onDeleteCustomVoice: (voice: VoiceProfile) => Promise<void> | void;
  createModalOpen: boolean;
  onCreateModalOpenChange: (open: boolean) => void;
}

type CategoryFilter = "all" | VoiceCategory;
type GenderFilter = "all" | "Female" | "Male";

export function VoiceLibraryView({
  voices,
  selectedVoiceId,
  auditioningVoiceId,
  publishingVoiceId,
  currentUserUid,
  onUseVoice,
  onAuditionVoice,
  onCreateCustomVoice,
  onPublishLocalVoice,
  onDeleteCustomVoice,
  createModalOpen,
  onCreateModalOpenChange,
}: VoiceLibraryViewProps) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>("all");
  const [genderFilter, setGenderFilter] = useState<GenderFilter>("all");
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [copiedVoiceId, setCopiedVoiceId] = useState<string | null>(null);
  const [shareModalData, setShareModalData] = useState<{
    voice: VoiceProfile;
    url: string;
    copied: boolean;
  } | null>(null);

  // Custom voice builder form state
  const [personaName, setPersonaName] = useState("");
  const [baseVoice, setBaseVoice] = useState<BaseVoiceName>("Kore");
  const [timbre, setTimbre] = useState("Measured & Warm");
  const [styleDirection, setStyleDirection] = useState(
    "Warm, deliberate late-night radio host with crisp diction"
  );
  const [auditionLine, setAuditionLine] = useState(
    "Good evening. You are listening to the midnight studio session."
  );
  const [makePublic, setMakePublic] = useState(true);
  const [isSavingPersona, setIsSavingPersona] = useState(false);

  const handleShareVoice = async (voice: VoiceProfile) => {
    const url = buildVoiceShareUrl(voice);
    const copied = await copyTextToClipboard(url);
    if (copied) {
      setCopiedVoiceId(voice.id);
      window.setTimeout(() => {
        setCopiedVoiceId((curr) => (curr === voice.id ? null : curr));
      }, 2200);
    }
    setShareModalData({ voice, url, copied });
  };

  const filteredVoices = voices.filter((v) => {
    if (categoryFilter === "Custom" && !v.isCustom) return false;
    if (
      categoryFilter !== "all" &&
      categoryFilter !== "Custom" &&
      v.category !== categoryFilter
    ) {
      return false;
    }
    if (genderFilter !== "all" && v.gender !== genderFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      v.name.toLowerCase().includes(q) ||
      v.timbre.toLowerCase().includes(q) ||
      v.useCase.toLowerCase().includes(q) ||
      (v.category || "").toLowerCase().includes(q) ||
      v.description.toLowerCase().includes(q)
    );
  });

  const handleSavePersona = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = personaName.trim();
    if (!cleanName || isSavingPersona) return;

    const baseProfile =
      CORE_VOICES.find((v) => v.baseVoice === baseVoice) || CORE_VOICES[0];

    const newVoice: VoiceProfile = {
      id: `custom_${Date.now()}`,
      baseVoice,
      name: cleanName,
      gender: baseProfile.gender,
      timbre: timbre.trim() || baseProfile.timbre,
      register: baseProfile.register,
      useCase: "Custom Persona",
      category: "Custom",
      accentTone: "slate",
      recommendedModel: "gemini-3.8-flash-tts",
      description: styleDirection.trim() || baseProfile.description,
      defaultStyle: styleDirection.trim(),
      auditionText:
        auditionLine.trim() || baseProfile.auditionText,
      avatarUrl: baseProfile.avatarUrl,
      isCustom: true,
      isPublic: makePublic,
    };

    setIsSavingPersona(true);
    try {
      await onCreateCustomVoice(newVoice);
      setPersonaName("");
      onCreateModalOpenChange(false);
    } finally {
      setIsSavingPersona(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#1B1D22] border border-[#2A2D35] rounded-lg overflow-x-auto max-w-full">
            {(
              [
                { id: "all", label: `All (${voices.length})` },
                { id: "Characters", label: "Characters" },
                { id: "Narration", label: "Narration" },
                { id: "Broadcast", label: "Broadcast" },
                { id: "Conversational", label: "Conversational" },
                { id: "Wellness", label: "Wellness" },
                { id: "Core", label: "Core" },
                { id: "Custom", label: "Custom" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  categoryFilter === tab.id
                    ? "bg-[#24272E] text-[#ECEDF0]"
                    : "text-[#A1A7B3] hover:text-[#ECEDF0]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex items-center gap-1 p-1 bg-[#1B1D22] border border-[#2A2D35] rounded-lg shrink-0">
              {(
                [
                  { id: "all", label: "Any" },
                  { id: "Female", label: "Female" },
                  { id: "Male", label: "Male" },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGenderFilter(g.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    genderFilter === g.id
                      ? "bg-[#24272E] text-[#ECEDF0]"
                      : "text-[#A1A7B3] hover:text-[#ECEDF0]"
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-[#717784] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search characters..."
                aria-label="Search voices"
                className="w-full pl-9 pr-3 py-2 text-sm bg-[#16171B] border border-[#2A2D35] rounded-lg text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
              />
            </div>

            <button
              type="button"
              onClick={() => setCloneModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Clone Voice</span>
            </button>

            <button
              type="button"
              onClick={() => onCreateModalOpenChange(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Persona</span>
            </button>
          </div>
        </div>
      </div>

      {/* Voices Grid */}
      {filteredVoices.length === 0 ? (
        <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl p-12 text-center">
          <p className="text-sm font-medium text-[#ECEDF0]">
            {categoryFilter === "Custom"
              ? "No custom voice personas yet"
              : "No voices match your search"}
          </p>
          <p className="mt-1 text-xs text-[#717784]">
            {categoryFilter === "Custom"
              ? "Design a custom voice persona by pairing a studio voice with tailored pacing and tone directions."
              : "Try clearing your search or switching voice filters."}
          </p>
          {categoryFilter === "Custom" && (
            <button
              type="button"
              onClick={() => onCreateModalOpenChange(true)}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Persona</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredVoices.map((voice) => {
            const isSelected = voice.id === selectedVoiceId;
            const isAuditioning = auditioningVoiceId === voice.id;

            return (
              <article
                key={voice.id}
                className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <VoiceAvatar
                        name={voice.name}
                        avatarUrl={voice.avatarUrl}
                        accentTone={voice.accentTone}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <h3 className="text-base font-semibold text-[#ECEDF0] truncate">
                          {voice.name}
                        </h3>
                        <p className="text-xs text-[#A1A7B3] truncate">
                          {voice.register} · {voice.timbre}
                        </p>
                        <p className="text-xs text-[#717784] mt-0.5 truncate">
                          {voice.isCustom
                            ? [
                                voice.isPublic ? "Public" : "Local",
                                voice.creatorName ? `by ${voice.creatorName}` : null,
                                voice.isCloned && voice.sampleDurationSeconds
                                  ? `Cloned · ${voice.sampleDurationSeconds}s sample`
                                  : voice.useCase,
                                `Base: ${voice.baseVoice}`,
                              ]
                                .filter(Boolean)
                                .join(" · ")
                            : `${voice.useCase}${
                                voice.isCharacter ? ` · Base: ${voice.baseVoice}` : ""
                              }`}
                        </p>
                      </div>
                    </div>

                    {voice.isCustom && (
                      <div className="flex items-center gap-1 shrink-0">
                        {!voice.isPublic && (
                          <button
                            type="button"
                            onClick={() => onPublishLocalVoice(voice)}
                            disabled={publishingVoiceId === voice.id}
                            aria-label={`Make ${voice.name} public`}
                            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                          >
                            {publishingVoiceId === voice.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Globe className="w-3.5 h-3.5" />
                            )}
                            <span>Publish</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => handleShareVoice(voice)}
                          aria-label={`Share ${voice.name}`}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md text-xs font-medium text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
                        >
                          {copiedVoiceId === voice.id ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#E09F3E]" />
                              <span className="text-[#E09F3E]">Copied</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" />
                              <span>Share</span>
                            </>
                          )}
                        </button>

                        {(!voice.isPublic ||
                          (Boolean(currentUserUid) &&
                            voice.creatorUid === currentUserUid)) && (
                          <button
                            type="button"
                            onClick={() => onDeleteCustomVoice(voice)}
                            aria-label={`Delete ${voice.name}`}
                            className="p-1.5 rounded-md text-[#717784] hover:text-[#F87171] hover:bg-[#2A181B] transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="mt-4 text-sm text-[#A1A7B3] leading-relaxed">
                    {voice.description}
                  </p>
                </div>

                <div className="pt-4 border-t border-[#2A2D35] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onAuditionVoice(voice)}
                    disabled={isAuditioning}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                  >
                    {isAuditioning ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E09F3E]" />
                        <span>Synthesizing...</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Audition</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onUseVoice(voice)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? "bg-[#24272E] text-[#E09F3E] font-medium border border-[#323642]"
                        : "bg-[#E09F3E] text-[#131417] font-semibold hover:bg-[#EBAC4D]"
                    }`}
                  >
                    {isSelected && <Check className="w-3.5 h-3.5" />}
                    <span>{isSelected ? "Active in Studio" : "Use in Studio"}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Custom Voice Persona Design Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-persona-title"
        >
          <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl w-full max-w-lg p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#2A2D35]">
              <div>
                <h2
                  id="create-persona-title"
                  className="text-base font-semibold text-[#ECEDF0]"
                >
                  Create Custom Voice Persona
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    onCreateModalOpenChange(false);
                    setCloneModalOpen(true);
                  }}
                  className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A7B3] hover:text-[#E09F3E] hover:underline"
                >
                  <Mic className="w-3 h-3" />
                  <span>Or clone from an MP3 upload or 30s mic recording</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onCreateModalOpenChange(false)}
                className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePersona} className="mt-5 flex flex-col gap-4">
              <div>
                <label
                  htmlFor="persona-name"
                  className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
                >
                  Persona Name
                </label>
                <input
                  id="persona-name"
                  type="text"
                  required
                  value={personaName}
                  onChange={(e) => setPersonaName(e.target.value)}
                  placeholder="e.g., Midnight Radio Host"
                  className="w-full px-3 py-2 text-sm border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="base-voice"
                    className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
                  >
                    Base Acoustic Model
                  </label>
                  <select
                    id="base-voice"
                    value={baseVoice}
                    onChange={(e) => setBaseVoice(e.target.value as BaseVoiceName)}
                    className="w-full px-3 py-2 text-sm border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] focus:outline-none focus:border-[#E09F3E]"
                  >
                    {CORE_VOICES.map((v) => (
                      <option key={v.id} value={v.baseVoice}>
                        {v.name} ({v.register})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="persona-timbre"
                    className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
                  >
                    Timbre Label
                  </label>
                  <input
                    id="persona-timbre"
                    type="text"
                    value={timbre}
                    onChange={(e) => setTimbre(e.target.value)}
                    placeholder="e.g., Intimate & Velvet"
                    className="w-full px-3 py-2 text-sm border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="persona-style"
                  className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
                >
                  Vocal Direction Prompt
                </label>
                <textarea
                  id="persona-style"
                  rows={3}
                  required
                  value={styleDirection}
                  onChange={(e) => setStyleDirection(e.target.value)}
                  placeholder="Describe pitch, pacing, texture, and character..."
                  className="w-full px-3 py-2 text-sm border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E] resize-none"
                />
              </div>

              <div>
                <label
                  htmlFor="persona-audition"
                  className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
                >
                  Audition Line
                </label>
                <input
                  id="persona-audition"
                  type="text"
                  value={auditionLine}
                  onChange={(e) => setAuditionLine(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
                />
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
                  Publish this voice to the shared studio library so other visitors can audition and use it.
                </span>
              </label>

              <div className="pt-4 border-t border-[#2A2D35] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const baseProfile =
                      CORE_VOICES.find((v) => v.baseVoice === baseVoice) ||
                      CORE_VOICES[0];
                    onAuditionVoice(
                      {
                        ...baseProfile,
                        id: "preview_temp",
                        name: personaName.trim() || baseProfile.name,
                        defaultStyle: styleDirection.trim(),
                        auditionText: auditionLine.trim() || baseProfile.auditionText,
                      },
                      auditionLine.trim()
                    );
                  }}
                  disabled={auditioningVoiceId === "preview_temp"}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors"
                >
                  {auditioningVoiceId === "preview_temp" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E09F3E]" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                  <span>Test Voice</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onCreateModalOpenChange(false)}
                    className="px-4 py-2 text-xs font-medium rounded-lg text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={
                      !personaName.trim() ||
                      !styleDirection.trim() ||
                      isSavingPersona
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] disabled:opacity-45"
                  >
                    {isSavingPersona && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Save Persona</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 30-Second Mic Voice Clone Upload Modal */}
      <VoiceCloneUpload
        isOpen={cloneModalOpen}
        onClose={() => setCloneModalOpen(false)}
        onClonedVoiceCreated={async (cloned) => {
          await onCreateCustomVoice(cloned);
          setCategoryFilter("Custom");
        }}
        onSwitchToCustomBuilder={() => {
          setCloneModalOpen(false);
          onCreateModalOpenChange(true);
        }}
      />

      {/* Share Custom Voice Modal */}
      {shareModalData && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="share-voice-title"
        >
          <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#2A2D35]">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#E09F3E]" />
                <h2
                  id="share-voice-title"
                  className="text-base font-semibold text-[#ECEDF0]"
                >
                  Share Custom Voice
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShareModalData(null)}
                className="p-1.5 rounded-md text-[#717784] hover:text-[#ECEDF0] hover:bg-[#24272E]"
                aria-label="Close share modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 flex flex-col gap-4">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-[#16171B] border border-[#2A2D35]">
                <VoiceAvatar
                  name={shareModalData.voice.name}
                  avatarUrl={shareModalData.voice.avatarUrl}
                  accentTone={shareModalData.voice.accentTone}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#ECEDF0] truncate">
                    {shareModalData.voice.name}
                  </p>
                  <p className="text-xs text-[#717784] truncate">
                    {shareModalData.voice.register} · {shareModalData.voice.timbre} · Base: {shareModalData.voice.baseVoice}
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="share-voice-url"
                  className="block text-xs font-semibold text-[#ECEDF0] mb-1.5"
                >
                  Shareable Link
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="share-voice-url"
                    type="text"
                    readOnly
                    value={shareModalData.url}
                    onFocus={(e) => e.currentTarget.select()}
                    className="flex-1 min-w-0 px-3 py-2 text-xs font-mono border border-[#2A2D35] rounded-lg bg-[#16171B] text-[#ECEDF0] focus:outline-none focus:border-[#E09F3E]"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyTextToClipboard(shareModalData.url);
                      setShareModalData((curr) =>
                        curr ? { ...curr, copied: ok } : null
                      );
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors whitespace-nowrap shrink-0"
                  >
                    {shareModalData.copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-2 text-xs text-[#717784]">
                  {shareModalData.copied
                    ? "Link copied to your clipboard. Anyone with this link can preview, import, and synthesize speech with this voice."
                    : "Anyone with this link can preview, import, and synthesize speech with this voice."}
                </p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-[#2A2D35] flex justify-end">
              <button
                type="button"
                onClick={() => setShareModalData(null)}
                className="px-4 py-2 text-xs font-medium rounded-lg border border-[#2A2D35] bg-[#16171B] text-[#ECEDF0] hover:bg-[#24272E] transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
