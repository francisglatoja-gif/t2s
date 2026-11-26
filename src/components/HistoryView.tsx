import { useState } from "react";
import { Check, Download, FileAudio, Play, Search, Trash2, Upload } from "lucide-react";
import type { GenerationItem } from "../types/tts";
import { formatTime } from "../utils/audio";

interface HistoryViewProps {
  items: GenerationItem[];
  activeTrackId: string | null;
  onPlayItem: (item: GenerationItem) => void;
  onLoadIntoEditor: (item: GenerationItem) => void;
  onDeleteItem: (id: string) => void;
  onOpenStudio: () => void;
}

export function HistoryView({
  items,
  activeTrackId,
  onPlayItem,
  onLoadIntoEditor,
  onDeleteItem,
  onOpenStudio,
}: HistoryViewProps) {
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState<"all" | "single" | "dialogue">("all");
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const filtered = items.filter((item) => {
    if (modeFilter !== "all" && item.mode !== modeFilter) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.text.toLowerCase().includes(q) ||
      item.voiceLabel.toLowerCase().includes(q) ||
      item.title.toLowerCase().includes(q)
    );
  });

  const handleDownload = (item: GenerationItem) => {
    if (!item.audioBlob) return;
    const blob =
      item.audioBlob.type === "audio/mpeg" || item.audioBlob.type === "audio/mp3"
        ? item.audioBlob
        : new Blob([item.audioBlob], { type: "audio/wav" });
    const extension = blob.type.includes("mpeg") || blob.type.includes("mp3") ? "mp3" : "wav";
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const safeName = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 36);
    a.href = url;
    a.download = `${safeName || "cadence-clip"}.${extension}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadedId(item.id);
    setTimeout(() => {
      setDownloadedId((current) => (current === item.id ? null : current));
    }, 1500);
  };

  const formatTimestamp = (ts: number) => {
    return new Date(ts).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  if (items.length === 0) {
    return (
      <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl p-14 text-center max-w-xl mx-auto mt-8">
        <div className="w-11 h-11 rounded-xl bg-[#16171B] border border-[#2A2D35] flex items-center justify-center mx-auto text-[#E09F3E]">
          <FileAudio className="w-5 h-5" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-[#ECEDF0]">
          No synthesized clips yet
        </h2>
        <p className="mt-1.5 text-sm text-[#A1A7B3] leading-relaxed">
          Every speech generation and dual-speaker dialogue you render is archived locally with its waveform for instant playback and WAV download.
        </p>
        <button
          type="button"
          onClick={onOpenStudio}
          className="mt-5 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#E09F3E] text-[#131417] hover:bg-[#EBAC4D] transition-colors"
        >
          Create First Clip
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#1B1D22] border border-[#2A2D35] rounded-lg">
          {(
            [
              { id: "all", label: "All Clips" },
              { id: "single", label: "Single Voice" },
              { id: "dialogue", label: "Dialogue" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModeFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                modeFilter === tab.id
                  ? "bg-[#24272E] text-[#ECEDF0]"
                  : "text-[#A1A7B3] hover:text-[#ECEDF0]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#717784] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search scripts or voices..."
            aria-label="Search generation history"
            className="w-full pl-9 pr-3 py-2 text-sm bg-[#1B1D22] border border-[#2A2D35] rounded-lg text-[#ECEDF0] placeholder:text-[#5B606E] focus:outline-none focus:border-[#E09F3E]"
          />
        </div>
      </div>

      {/* History Table */}
      <div className="bg-[#1B1D22] border border-[#2A2D35] rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#717784]">
            No clips match your current filter.
          </div>
        ) : (
          <div className="divide-y divide-[#2A2D35]">
            {filtered.map((item) => {
              const isPlaying = activeTrackId === item.id;
              return (
                <div
                  key={item.id}
                  className={`px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                    isPlaying ? "bg-[#24272E]/80" : "hover:bg-[#22252B]/60"
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onPlayItem(item)}
                      className={`mt-0.5 w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isPlaying
                          ? "bg-[#E09F3E] text-[#131417]"
                          : "bg-[#24272E] text-[#ECEDF0] border border-[#323642] hover:border-[#E09F3E]/60"
                      }`}
                      aria-label={`Play ${item.title}`}
                    >
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="text-sm font-medium text-[#ECEDF0] truncate max-w-md">
                          {item.title}
                        </span>
                        <span aria-hidden="true" className="text-[#3F4451]">
                          ·
                        </span>
                        <span className="text-xs text-[#A1A7B3] whitespace-nowrap">
                          {item.voiceLabel}
                        </span>
                        {item.style && (
                          <>
                            <span aria-hidden="true" className="text-[#3F4451]">
                              ·
                            </span>
                            <span className="text-xs text-[#717784] truncate max-w-xs">
                              {item.style}
                            </span>
                          </>
                        )}
                      </div>

                      <p className="mt-1 text-xs text-[#717784] line-clamp-1">
                        {item.text}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between md:justify-end gap-5 shrink-0">
                    <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#717784]">
                      <span>{formatTime(item.durationSeconds)}</span>
                      <span aria-hidden="true" className="text-[#3F4451]">
                        ·
                      </span>
                      <span>{item.charCount} ch</span>
                      <span aria-hidden="true" className="text-[#3F4451]">
                        ·
                      </span>
                      <span className="font-sans">{formatTimestamp(item.createdAt)}</span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onLoadIntoEditor(item)}
                        className="p-2 rounded-md text-[#A1A7B3] hover:text-[#ECEDF0] hover:bg-[#24272E] transition-colors"
                        title="Load script into editor"
                        aria-label="Load script into editor"
                      >
                        <Upload className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDownload(item)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#2A2D35] bg-[#16171B] text-xs font-medium text-[#ECEDF0] hover:bg-[#24272E] transition-colors whitespace-nowrap shrink-0"
                        title={`Download ${item.title} as WAV`}
                        aria-label={`Download ${item.title}`}
                      >
                        {downloadedId === item.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#4ADE80]" />
                            <span>Saved</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-3.5 h-3.5 text-[#E09F3E]" />
                            <span>Download</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        className="p-2 rounded-md text-[#717784] hover:text-[#F87171] hover:bg-[#2A181B] transition-colors"
                        title="Delete clip"
                        aria-label="Delete clip"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
