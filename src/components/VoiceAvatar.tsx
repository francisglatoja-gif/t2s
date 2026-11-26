import { useState } from "react";
import type { VoiceAccentTone } from "../types/tts";

interface VoiceAvatarProps {
  name: string;
  avatarUrl?: string;
  accentTone?: VoiceAccentTone;
  size?: "sm" | "md" | "lg";
}

const TONE_CLASSES: Record<VoiceAccentTone, string> = {
  slate: "bg-[#1F2733] border-[#324054] text-[#CBD5E1]",
  stone: "bg-[#272522] border-[#3E3A34] text-[#E7E5E4]",
  ink: "bg-[#141519] border-[#2E313B] text-[#ECEDF0]",
  sage: "bg-[#1B2823] border-[#2D453B] text-[#BCE3D0]",
  bronze: "bg-[#2B221B] border-[#4A3829] text-[#E8C8A9]",
  indigo: "bg-[#202336] border-[#353B5C] text-[#C7D2FE]",
};

function getMonogram(name: string): string {
  const clean = name.replace(/^(Dr\.|Mr\.|Ms\.)\s+/i, "").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return (clean.slice(0, 2) || "V").toUpperCase();
}

export function VoiceAvatar({
  name,
  avatarUrl,
  accentTone = "slate",
  size = "md",
}: VoiceAvatarProps) {
  const [failed, setFailed] = useState(false);

  const sizeClass =
    size === "sm"
      ? "w-8 h-8 text-[11px]"
      : size === "lg"
        ? "w-14 h-14 text-base"
        : "w-10 h-10 text-xs";

  const monogram = getMonogram(name);
  const toneClass = TONE_CLASSES[accentTone] || TONE_CLASSES.slate;

  if (!avatarUrl || failed) {
    return (
      <div
        className={`${sizeClass} shrink-0 rounded-lg border flex items-center justify-center font-display font-semibold tracking-tight select-none ${toneClass}`}
        aria-hidden="true"
      >
        {monogram}
      </div>
    );
  }

  return (
    <img
      src={avatarUrl}
      alt={`${name} voice portrait`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} shrink-0 rounded-lg object-cover border border-[#2A2D35] bg-[#16171B]`}
    />
  );
}
