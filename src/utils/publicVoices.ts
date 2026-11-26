import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from "firebase/firestore";
import { CORE_VOICES } from "../data/voices";
import { auth, db, handleFirestoreError, OperationType } from "../firebase";
import type {
  BaseVoiceName,
  VoiceAccentTone,
  VoiceProfile,
} from "../types/tts";

const PUBLIC_VOICES_COLLECTION = "public_voices";

const VALID_BASE_VOICES: BaseVoiceName[] = [
  "Kore",
  "Puck",
  "Charon",
  "Fenrir",
  "Zephyr",
];

const VALID_ACCENT_TONES: VoiceAccentTone[] = [
  "slate",
  "stone",
  "ink",
  "sage",
  "bronze",
  "indigo",
];

function sanitizeBaseVoice(value: unknown): BaseVoiceName {
  return typeof value === "string" &&
    VALID_BASE_VOICES.includes(value as BaseVoiceName)
    ? (value as BaseVoiceName)
    : "Kore";
}

function sanitizeAccentTone(value: unknown): VoiceAccentTone {
  return typeof value === "string" &&
    VALID_ACCENT_TONES.includes(value as VoiceAccentTone)
    ? (value as VoiceAccentTone)
    : "slate";
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 120);
  return cleaned || `voice_${Date.now()}`;
}

export function subscribeToPublicVoices(
  onVoices: (voices: VoiceProfile[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, PUBLIC_VOICES_COLLECTION),
    where("isPublic", "==", true),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const parsed: VoiceProfile[] = [];

      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        const baseVoice = sanitizeBaseVoice(data.baseVoice);
        const coreMatch =
          CORE_VOICES.find((v) => v.baseVoice === baseVoice) || CORE_VOICES[0];
        const isCloned = Boolean(data.isCloned);
        const createdAtVal = data.createdAt;
        const createdAtMs =
          createdAtVal instanceof Timestamp
            ? createdAtVal.toMillis()
            : Date.now();

        parsed.push({
          id: docSnap.id,
          baseVoice,
          name:
            typeof data.name === "string" && data.name.trim()
              ? data.name.trim()
              : "Shared Voice",
          gender:
            data.gender === "Female" || data.gender === "Male"
              ? data.gender
              : coreMatch.gender,
          timbre:
            typeof data.timbre === "string" && data.timbre.trim()
              ? data.timbre.trim()
              : coreMatch.timbre,
          register:
            typeof data.register === "string" && data.register.trim()
              ? data.register.trim()
              : coreMatch.register,
          useCase:
            typeof data.useCase === "string" && data.useCase.trim()
              ? data.useCase.trim()
              : isCloned
                ? "Cloned Voice"
                : "Community Persona",
          category: "Custom",
          accentTone: sanitizeAccentTone(data.accentTone),
          recommendedModel: "gemini-3.8-flash-tts",
          description:
            typeof data.description === "string" && data.description.trim()
              ? data.description.trim()
              : coreMatch.description,
          defaultStyle:
            typeof data.defaultStyle === "string" && data.defaultStyle.trim()
              ? data.defaultStyle.trim()
              : coreMatch.defaultStyle,
          auditionText:
            typeof data.auditionText === "string" && data.auditionText.trim()
              ? data.auditionText.trim()
              : coreMatch.auditionText,
          avatarUrl: isCloned ? undefined : coreMatch.avatarUrl,
          isCustom: true,
          isCloned,
          isPublic: true,
          creatorUid:
            typeof data.creatorUid === "string" ? data.creatorUid : undefined,
          creatorName:
            typeof data.creatorName === "string" ? data.creatorName : undefined,
          createdAtMs,
          sampleDurationSeconds:
            typeof data.sampleDurationSeconds === "number" &&
            Number.isFinite(data.sampleDurationSeconds)
              ? data.sampleDurationSeconds
              : undefined,
        });
      });

      parsed.sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0));
      onVoices(parsed);
    },
    (error) => {
      try {
        handleFirestoreError(
          error,
          OperationType.LIST,
          PUBLIC_VOICES_COLLECTION
        );
      } catch (wrapped) {
        onError?.(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function publishPublicVoice(
  voice: VoiceProfile
): Promise<VoiceProfile> {
  const docId = sanitizeDocId(
    voice.id && voice.id.startsWith("pub_")
      ? voice.id
      : `pub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
  );
  const path = `${PUBLIC_VOICES_COLLECTION}/${docId}`;
  const currentUser = auth.currentUser;
  const creatorUid = currentUser ? currentUser.uid : "guest";

  const baseVoice = sanitizeBaseVoice(voice.baseVoice);
  const accentTone = sanitizeAccentTone(voice.accentTone);
  const name = voice.name.trim().slice(0, 80) || "Custom Voice";
  const timbre = voice.timbre.trim().slice(0, 80) || "Custom Studio";
  const register = voice.register.trim().slice(0, 40) || "Alto";
  const useCase =
    voice.useCase.trim().slice(0, 60) ||
    (voice.isCloned ? "Cloned Voice" : "Community Persona");
  const defaultStyle =
    voice.defaultStyle.trim().slice(0, 400) ||
    "Natural, expressive studio vocal delivery";
  const description =
    voice.description.trim().slice(0, 400) || defaultStyle;
  const auditionText =
    voice.auditionText.trim().slice(0, 300) ||
    "Hello, this custom studio voice is ready for narration and dialogue.";

  const payload: Record<string, unknown> = {
    name,
    baseVoice,
    gender: voice.gender === "Male" ? "Male" : "Female",
    timbre,
    register,
    useCase,
    accentTone,
    description,
    defaultStyle,
    auditionText,
    isCloned: Boolean(voice.isCloned),
    isPublic: true,
    creatorUid,
    createdAt: serverTimestamp(),
  };

  if (
    typeof voice.sampleDurationSeconds === "number" &&
    Number.isFinite(voice.sampleDurationSeconds)
  ) {
    payload.sampleDurationSeconds = Math.max(
      1,
      Math.min(120, Math.round(voice.sampleDurationSeconds))
    );
  }

  const displayName = currentUser?.displayName?.trim().slice(0, 60);
  if (displayName) {
    payload.creatorName = displayName;
  }

  try {
    await setDoc(doc(db, PUBLIC_VOICES_COLLECTION, docId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    ...voice,
    id: docId,
    name,
    baseVoice,
    timbre,
    register,
    useCase,
    accentTone,
    description,
    defaultStyle,
    auditionText,
    isCustom: true,
    isPublic: true,
    creatorUid,
    creatorName: displayName || undefined,
    createdAtMs: Date.now(),
  };
}

export async function deletePublicVoice(voiceId: string): Promise<void> {
  const path = `${PUBLIC_VOICES_COLLECTION}/${voiceId}`;
  try {
    await deleteDoc(doc(db, PUBLIC_VOICES_COLLECTION, voiceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
