import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_VOICES = new Set(["Kore", "Puck", "Charon", "Fenrir", "Zephyr"]);
const ALLOWED_MODELS = new Set(["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"]);

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw Object.assign(new Error("GEMINI_API_KEY is not configured in Settings > Secrets."), {
      statusCode: 500,
    });
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function formatApiError(err: unknown): { status: number; message: string } {
  const errorObj = err as { status?: number; statusCode?: number; message?: string };
  const rawMessage = errorObj?.message || "Speech synthesis failed.";
  const status = errorObj?.statusCode || errorObj?.status || 500;

  if (rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("PERMISSION_DENIED") || status === 403) {
    return {
      status: 403,
      message: "API key is missing or lacks permission. Please verify your key in Settings > Secrets.",
    };
  }
  if (rawMessage.includes("RESOURCE_EXHAUSTED") || status === 429) {
    return {
      status: 429,
      message: "Rate limit or quota reached. Please wait a moment or check your billing quota in Settings > Secrets.",
    };
  }
  if (rawMessage.includes("NOT_FOUND") || status === 404) {
    return {
      status: 404,
      message: "The selected speech model was not found or is currently unavailable.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Unary single-speaker TTS -> returns complete WAV file as base64
  app.post("/api/tts/generate", async (req: Request, res: Response) => {
    try {
      const { text, voiceName, style, model } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
        model?: string;
      };

      const cleanText = typeof text === "string" ? text.trim() : "";
      if (!cleanText) {
        res.status(400).json({ error: "Please enter text to synthesize." });
        return;
      }
      if (cleanText.length > 6000) {
        res.status(400).json({ error: "Script exceeds 6,000 character limit per synthesis." });
        return;
      }

      const selectedVoice = voiceName && ALLOWED_VOICES.has(voiceName) ? voiceName : "Kore";
      const selectedModel =
        model && ALLOWED_MODELS.has(model) ? model : "gemini-3.8-flash-lite-tts";
      const cleanStyle = typeof style === "string" ? style.trim() : "";

      const ai = getAiClient();
      const part: { text: string; speechMetadata?: { style: string } } = {
        text: cleanText,
      };
      if (cleanStyle) {
        part.speechMetadata = { style: cleanStyle };
      }

      const response = await ai.models.generateContent({
        model: selectedModel,
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: "No audio data was returned by the synthesis model." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        model: selectedModel,
        voiceName: selectedVoice,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Streaming single-speaker TTS -> SSE emitting raw 24kHz L16 PCM chunks
  app.post("/api/tts/stream", async (req: Request, res: Response) => {
    try {
      const { text, voiceName, style, model } = req.body as {
        text?: string;
        voiceName?: string;
        style?: string;
        model?: string;
      };

      const cleanText = typeof text === "string" ? text.trim() : "";
      if (!cleanText) {
        res.status(400).json({ error: "Please enter text to synthesize." });
        return;
      }
      if (cleanText.length > 6000) {
        res.status(400).json({ error: "Script exceeds 6,000 character limit per synthesis." });
        return;
      }

      const selectedVoice = voiceName && ALLOWED_VOICES.has(voiceName) ? voiceName : "Kore";
      const selectedModel =
        model && ALLOWED_MODELS.has(model) ? model : "gemini-3.8-flash-lite-tts";
      const cleanStyle = typeof style === "string" ? style.trim() : "";

      const ai = getAiClient();
      const part: { text: string; speechMetadata?: { style: string } } = {
        text: cleanText,
      };
      if (cleanStyle) {
        part.speechMetadata = { style: cleanStyle };
      }

      const responseStream = await ai.models.generateContentStream({
        model: selectedModel,
        contents: [
          {
            role: "user",
            parts: [part],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: selectedVoice },
            },
          },
        },
      });

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.flushHeaders?.();

      let aborted = false;
      req.on("close", () => {
        aborted = true;
      });

      for await (const chunk of responseStream) {
        if (aborted) break;
        const data = chunk.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (data) {
          res.write(`data: ${JSON.stringify({ chunk: data })}\n\n`);
        }
      }

      if (!aborted) {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
      }
    } catch (err) {
      const formatted = formatApiError(err);
      if (!res.headersSent) {
        res.status(formatted.status).json({ error: formatted.message });
      } else {
        res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
        res.end();
      }
    }
  });

  // Multi-speaker dialogue synthesis -> strictly 2 speakers via gemini-3.8-flash-tts
  app.post("/api/tts/dialogue", async (req: Request, res: Response) => {
    try {
      const { turns, speakers } = req.body as {
        turns?: Array<{ speaker: string; text: string; style?: string }>;
        speakers?: Array<{ speaker: string; voiceName: string; style?: string }>;
      };

      if (!Array.isArray(speakers) || speakers.length !== 2) {
        res.status(400).json({ error: "Dialogue synthesis requires exactly 2 speakers." });
        return;
      }

      if (!Array.isArray(turns) || turns.length === 0) {
        res.status(400).json({ error: "Please add at least one dialogue line." });
        return;
      }

      const validTurns = turns
        .map((t) => ({
          speaker: String(t.speaker || "").trim(),
          text: String(t.text || "").trim(),
          style: typeof t.style === "string" ? t.style.trim() : "",
        }))
        .filter((t) => t.speaker && t.text);

      if (validTurns.length === 0) {
        res.status(400).json({ error: "Dialogue lines cannot be empty." });
        return;
      }

      const speakerConfigs = speakers.map((sp) => {
        const cleanName = String(sp.speaker || "Speaker").trim() || "Speaker";
        const voice = ALLOWED_VOICES.has(sp.voiceName) ? sp.voiceName : "Kore";
        return {
          speaker: cleanName,
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        };
      });

      const speakerStyleMap = new Map<string, string>();
      for (const sp of speakers) {
        const cleanName = String(sp.speaker || "").trim();
        if (cleanName && sp.style?.trim()) {
          speakerStyleMap.set(cleanName, sp.style.trim());
        }
      }

      const parts = validTurns.map((turn) => {
        const effectiveStyle = turn.style || speakerStyleMap.get(turn.speaker) || "";
        return {
          text: `${turn.speaker}: ${turn.text}`,
          speechMetadata: {
            speaker: turn.speaker,
            ...(effectiveStyle ? { style: effectiveStyle } : {}),
          },
        };
      });

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-tts",
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: speakerConfigs,
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({ error: "No dialogue audio was returned by the model." });
        return;
      }

      res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
        model: "gemini-3.8-flash-tts",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Analyze a recorded or uploaded (MP3/WAV/etc.) voice sample to extract a cloned voice design profile
  app.post("/api/voices/analyze-sample", async (req: Request, res: Response) => {
    try {
      const { audioBase64, mimeType, name, fileName } = req.body as {
        audioBase64?: string;
        mimeType?: string;
        name?: string;
        fileName?: string;
      };

      if (!audioBase64 || typeof audioBase64 !== "string") {
        res.status(400).json({ error: "Recorded or uploaded audio sample is required." });
        return;
      }

      const rawMime =
        typeof mimeType === "string"
          ? mimeType.toLowerCase().split(";")[0].trim()
          : "";
      const lowerFileName =
        typeof fileName === "string" ? fileName.toLowerCase().trim() : "";

      const mimeAliasMap: Record<string, string> = {
        "audio/mpeg": "audio/mp3",
        "audio/mp3": "audio/mp3",
        "audio/x-mpeg": "audio/mp3",
        "audio/mpeg3": "audio/mp3",
        "audio/x-mpeg-3": "audio/mp3",
        "audio/wav": "audio/wav",
        "audio/x-wav": "audio/wav",
        "audio/wave": "audio/wav",
        "audio/aiff": "audio/aiff",
        "audio/x-aiff": "audio/aiff",
        "audio/aac": "audio/aac",
        "audio/ogg": "audio/ogg",
        "audio/flac": "audio/flac",
        "audio/x-flac": "audio/flac",
        "audio/webm": "audio/webm",
        "audio/mp4": "audio/mp4",
        "audio/m4a": "audio/mp4",
        "audio/x-m4a": "audio/mp4",
      };

      let cleanMime = mimeAliasMap[rawMime];
      if (!cleanMime) {
        if (lowerFileName.endsWith(".mp3")) {
          cleanMime = "audio/mp3";
        } else if (lowerFileName.endsWith(".m4a") || lowerFileName.endsWith(".mp4")) {
          cleanMime = "audio/mp4";
        } else if (lowerFileName.endsWith(".ogg")) {
          cleanMime = "audio/ogg";
        } else if (lowerFileName.endsWith(".flac")) {
          cleanMime = "audio/flac";
        } else if (lowerFileName.endsWith(".aac")) {
          cleanMime = "audio/aac";
        } else if (lowerFileName.endsWith(".webm")) {
          cleanMime = "audio/webm";
        } else if (rawMime.startsWith("audio/")) {
          cleanMime = rawMime;
        } else {
          cleanMime = "audio/wav";
        }
      }

      const profileName =
        typeof name === "string" && name.trim() ? name.trim() : "Cloned Voice";

      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: `Listen closely to the speaker in this audio recording and build an accurate voice synthesis profile for "${profileName}".
Choose the closest baseVoice from exactly one of: Kore (female alto, warm), Zephyr (female soprano, crisp/airy), Puck (male tenor, bright/energetic), Charon (male baritone, deep/authoritative), Fenrir (male bass-baritone, resonant/textured).
Describe the speaker's actual pitch, pace, warmth, accent/diction, breathiness, and cadence in styleDirection so a TTS model reproduces this vocal persona.`,
            },
          ],
        },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              baseVoice: {
                type: Type.STRING,
                description: "One of: Kore, Zephyr, Puck, Charon, Fenrir",
              },
              gender: {
                type: Type.STRING,
                description: "Female or Male",
              },
              register: {
                type: Type.STRING,
                description: "Vocal pitch register such as Alto, Soprano, Tenor, Baritone, or Bass-Baritone",
              },
              timbre: {
                type: Type.STRING,
                description: "Short 2 to 3 word acoustic timbre summary, e.g. Warm & Gravelly",
              },
              styleDirection: {
                type: Type.STRING,
                description: "Detailed TTS style prompt capturing pitch, pace, accent, resonance, and vocal energy",
              },
              auditionText: {
                type: Type.STRING,
                description: "A natural 1-sentence sample line matching the speaker's style",
              },
            },
          },
        },
      });

      const rawText = (response.text ?? "{}").trim();
      let parsed: Record<string, string> = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {};
      }

      const baseVoice = ALLOWED_VOICES.has(parsed.baseVoice)
        ? parsed.baseVoice
        : "Kore";
      const gender =
        parsed.gender === "Male" || parsed.gender === "Female"
          ? parsed.gender
          : baseVoice === "Kore" || baseVoice === "Zephyr"
            ? "Female"
            : "Male";

      res.json({
        baseVoice,
        gender,
        register: parsed.register || (gender === "Female" ? "Alto" : "Baritone"),
        timbre: parsed.timbre || "Natural & Expressive",
        styleDirection:
          parsed.styleDirection ||
          "Natural, articulate vocal cadence captured from speaker sample",
        auditionText:
          parsed.auditionText ||
          "Hello, this is my cloned studio voice profile ready for narration and dialogue.",
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      const indexFile = path.join(distPath, "index.html");
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send("Build artifacts not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cadence Studio server listening on http://localhost:${PORT}`);
  });
}

startServer();
