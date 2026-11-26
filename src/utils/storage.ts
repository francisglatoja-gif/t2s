import { CORE_VOICES } from "../data/voices";
import type {
  BaseVoiceName,
  GenerationItem,
  VoiceAccentTone,
  VoiceProfile,
} from "../types/tts";

const DB_NAME = "cadence_studio_db";
const DB_VERSION = 1;
const STORE_NAME = "generations";
const CUSTOM_VOICES_KEY = "cadence_custom_voices_v1";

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

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadHistoryItems(): Promise<GenerationItem[]> {
  try {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as GenerationItem[]) || [];
        items.sort((a, b) => b.createdAt - a.createdAt);
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveHistoryItem(item: GenerationItem): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Graceful fallback if IndexedDB is restricted
  }
}

export async function deleteHistoryItem(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export async function clearAllHistory(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      store.clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore
  }
}

export function loadCustomVoices(): VoiceProfile[] {
  try {
    const raw = localStorage.getItem(CUSTOM_VOICES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomVoices(voices: VoiceProfile[]): void {
  try {
    localStorage.setItem(CUSTOM_VOICES_KEY, JSON.stringify(voices));
  } catch {
    // Ignore storage quota errors
  }
}

interface SharedVoicePayload {
  v: 1;
  n: string;
  b: BaseVoiceName;
  g?: "Female" | "Male";
  t?: string;
  r?: string;
  u?: string;
  d?: string;
  s?: string;
  a?: string;
  c?: 1;
  sd?: number;
  at?: VoiceAccentTone;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(token: string): Uint8Array {
  const padded = token.replace(/-/g, "+").replace(/_/g, "/");
  const mod = padded.length % 4;
  const base64 = mod === 0 ? padded : padded + "=".repeat(4 - mod);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hashToken(token: string): string {
  let hash = 2166136261;
  for (let i = 0; i < token.length; i++) {
    hash ^= token.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function buildVoiceShareUrl(voice: VoiceProfile): string {
  const payload: SharedVoicePayload = {
    v: 1,
    n: voice.name,
    b: voice.baseVoice,
    g: voice.gender,
    t: voice.timbre,
    r: voice.register,
    u: voice.useCase,
    d: voice.description,
    s: voice.defaultStyle,
    a: voice.auditionText,
    c: voice.isCloned ? 1 : undefined,
    sd: voice.sampleDurationSeconds,
    at: voice.accentTone,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  const token = toBase64Url(bytes);
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("voice", token);
  return url.toString();
}

export function decodeSharedVoiceToken(token: string): VoiceProfile | null {
  try {
    if (!token || token.length > 8192) return null;
    const bytes = fromBase64Url(token.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as Partial<SharedVoicePayload>;

    if (
      !parsed ||
      typeof parsed.n !== "string" ||
      !parsed.n.trim() ||
      !parsed.b ||
      !VALID_BASE_VOICES.includes(parsed.b)
    ) {
      return null;
    }

    const baseProfile =
      CORE_VOICES.find((v) => v.baseVoice === parsed.b) || CORE_VOICES[0];

    const accentTone =
      parsed.at && VALID_ACCENT_TONES.includes(parsed.at)
        ? parsed.at
        : "slate";

    const isCloned = parsed.c === 1;
    const style =
      typeof parsed.s === "string" && parsed.s.trim()
        ? parsed.s.trim()
        : baseProfile.defaultStyle;
    const description =
      typeof parsed.d === "string" && parsed.d.trim()
        ? parsed.d.trim()
        : style;

    return {
      id: `shared_${hashToken(token)}`,
      baseVoice: baseProfile.baseVoice,
      name: parsed.n.trim().slice(0, 80),
      gender: parsed.g === "Female" || parsed.g === "Male" ? parsed.g : baseProfile.gender,
      timbre:
        typeof parsed.t === "string" && parsed.t.trim()
          ? parsed.t.trim().slice(0, 80)
          : baseProfile.timbre,
      register:
        typeof parsed.r === "string" && parsed.r.trim()
          ? parsed.r.trim().slice(0, 40)
          : baseProfile.register,
      useCase:
        typeof parsed.u === "string" && parsed.u.trim()
          ? parsed.u.trim().slice(0, 60)
          : isCloned
            ? "Cloned Voice"
            : "Shared Persona",
      category: "Custom",
      accentTone,
      recommendedModel: "gemini-3.8-flash-tts",
      description: description.slice(0, 400),
      defaultStyle: style.slice(0, 400),
      auditionText:
        typeof parsed.a === "string" && parsed.a.trim()
          ? parsed.a.trim().slice(0, 300)
          : baseProfile.auditionText,
      avatarUrl: isCloned ? undefined : baseProfile.avatarUrl,
      isCustom: true,
      isCloned,
      sampleDurationSeconds:
        typeof parsed.sd === "number" && Number.isFinite(parsed.sd) && parsed.sd > 0
          ? Math.round(parsed.sd)
          : undefined,
    };
  } catch {
    return null;
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    textarea.style.pointerEvents = "none";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

