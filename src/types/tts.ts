export type BaseVoiceName = "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";

export type TtsModelId = "gemini-3.8-flash-lite-tts" | "gemini-3.8-flash-tts";

export type StudioView = "tts" | "dialogue" | "voices" | "history";

export type VoiceCategory =
  | "Core"
  | "Characters"
  | "Narration"
  | "Broadcast"
  | "Conversational"
  | "Wellness"
  | "Custom";

export type VoiceAccentTone =
  | "slate"
  | "stone"
  | "ink"
  | "sage"
  | "bronze"
  | "indigo";

export interface VoiceProfile {
  id: string;
  baseVoice: BaseVoiceName;
  name: string;
  gender: "Female" | "Male";
  timbre: string;
  register: string;
  useCase: string;
  category?: VoiceCategory;
  accentTone?: VoiceAccentTone;
  recommendedModel?: TtsModelId;
  description: string;
  defaultStyle: string;
  auditionText: string;
  avatarUrl?: string;
  isCharacter?: boolean;
  isCustom?: boolean;
  isCloned?: boolean;
  isPublic?: boolean;
  creatorUid?: string;
  creatorName?: string;
  createdAtMs?: number;
  sampleDurationSeconds?: number;
}

export interface DialogueSpeakerConfig {
  id: "A" | "B";
  speaker: string;
  voiceName: BaseVoiceName;
  style: string;
}

export interface DialogueTurn {
  id: string;
  speakerId: "A" | "B";
  text: string;
}

export interface GenerationItem {
  id: string;
  createdAt: number;
  mode: "single" | "dialogue";
  title: string;
  text: string;
  voiceLabel: string;
  model: TtsModelId;
  style?: string;
  durationSeconds: number;
  charCount: number;
  audioBlob: Blob;
  peaks: number[];
}

export interface ActiveTrack {
  id: string;
  title: string;
  subtitle: string;
  blob: Blob | null;
  durationSeconds: number;
  peaks: number[];
  isStreaming: boolean;
}
