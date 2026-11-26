export function base64ToUint8Array(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const totalLength = chunks.reduce((acc, chunk) => acc + chunk.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/**
 * Wraps raw 24kHz 16-bit mono little-endian PCM bytes into a standard RIFF/WAVE Blob.
 */
export function pcmToWavBlob(
  pcmBytes: Uint8Array,
  sampleRate = 24000,
  numChannels = 1,
  bitsPerSample = 16
): Blob {
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // PCM chunk size
  view.setUint16(20, 1, true); // PCM format
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(36, "data");
  view.setUint32(40, dataSize, true);

  const target = new Uint8Array(buffer, 44);
  target.set(pcmBytes);

  return new Blob([buffer], { type: "audio/wav" });
}

export function wavBase64ToBlob(base64: string): Blob {
  const bytes = base64ToUint8Array(base64);
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "audio/wav" });
}

export async function decodeAudioDurationAndPeaks(
  blob: Blob,
  numBars = 72
): Promise<{ duration: number; peaks: number[] }> {
  const fallbackPeaks = Array.from({ length: numBars }, (_, i) =>
    0.2 + 0.55 * Math.abs(Math.sin(i * 0.37) * Math.cos(i * 0.19))
  );

  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    const duration = audioBuffer.duration;
    const step = Math.max(1, Math.floor(channelData.length / numBars));
    const peaks: number[] = [];

    let maxPeak = 0.001;
    for (let i = 0; i < numBars; i++) {
      const start = i * step;
      const end = Math.min(channelData.length, start + step);
      let peak = 0;
      for (let j = start; j < end; j++) {
        const abs = Math.abs(channelData[j]);
        if (abs > peak) peak = abs;
      }
      peaks.push(peak);
      if (peak > maxPeak) maxPeak = peak;
    }

    await ctx.close();
    const normalized = peaks.map((p) => Math.max(0.08, Math.min(1, p / maxPeak)));
    return { duration, peaks: normalized };
  } catch {
    return { duration: 0, peaks: fallbackPeaks };
  }
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function formatPreciseTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00.0";
  const mins = Math.floor(seconds / 60);
  const secs = (seconds % 60).toFixed(1).padStart(4, "0");
  return `${mins}:${secs}`;
}

/**
 * Slices a WAV/audio Blob between startSec and endSec and returns a 16-bit PCM WAV Blob.
 */
export async function trimWavBlob(
  blob: Blob,
  startSec: number,
  endSec: number
): Promise<Blob> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

    const sampleRate = audioBuffer.sampleRate;
    const numChannels = audioBuffer.numberOfChannels;
    const totalSamples = audioBuffer.length;

    const clampedStart = Math.max(0, Math.min(startSec, audioBuffer.duration));
    const clampedEnd = Math.max(clampedStart + 0.05, Math.min(endSec, audioBuffer.duration));

    const startSample = Math.floor(clampedStart * sampleRate);
    const endSample = Math.min(totalSamples, Math.ceil(clampedEnd * sampleRate));
    const frameCount = Math.max(1, endSample - startSample);

    const pcmBytes = new Uint8Array(frameCount * numChannels * 2);
    const view = new DataView(pcmBytes.buffer);

    const channels: Float32Array[] = [];
    for (let ch = 0; ch < numChannels; ch++) {
      channels.push(audioBuffer.getChannelData(ch));
    }

    let offset = 0;
    for (let i = startSample; i < endSample; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        const sample = Math.max(-1, Math.min(1, channels[ch][i] || 0));
        const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        view.setInt16(offset, int16, true);
        offset += 2;
      }
    }

    return pcmToWavBlob(pcmBytes, sampleRate, numChannels, 16);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

/**
 * Decodes any browser-recorded audio Blob (webm/ogg/mp4/wav) and resamples it to
 * compact 16kHz mono 16-bit WAV base64 for server-side voice analysis.
 */
export async function blobToMonoWavBase64(
  blob: Blob,
  targetRate = 16000
): Promise<string> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const ctx = new AudioCtx();

  try {
    const arrayBuffer = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuffer);

    const offline = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(decoded.duration * targetRate)),
      targetRate
    );
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    const channelData = rendered.getChannelData(0);
    const pcmBytes = new Uint8Array(channelData.length * 2);
    const view = new DataView(pcmBytes.buffer);

    for (let i = 0; i < channelData.length; i++) {
      const sample = Math.max(-1, Math.min(1, channelData[i]));
      view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }

    const wavBlob = pcmToWavBlob(pcmBytes, targetRate, 1, 16);
    const wavBytes = new Uint8Array(await wavBlob.arrayBuffer());
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < wavBytes.length; i += chunkSize) {
      binary += String.fromCharCode(...wavBytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

export function estimateReadingSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  if (words === 0) return 0;
  return Math.max(1, Math.round((words / 150) * 60));
}

/**
 * Progressive Web Audio scheduler for 24kHz mono 16-bit LE PCM chunks.
 */
export class StreamingPcmPlayer {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private nextStartTime = 0;
  private sampleRate = 24000;
  private activeSources: AudioBufferSourceNode[] = [];
  private leftoverByte: number | null = null;
  private onLevel?: (level: number) => void;

  constructor(volume = 1, onLevel?: (level: number) => void) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AudioCtx({ sampleRate: this.sampleRate });
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = volume;
    this.gainNode.connect(this.ctx.destination);
    this.nextStartTime = this.ctx.currentTime + 0.04;
    this.onLevel = onLevel;
  }

  setVolume(volume: number) {
    if (this.gainNode) {
      this.gainNode.gain.value = volume;
    }
  }

  enqueuePcm(rawBytes: Uint8Array) {
    if (!this.ctx || !this.gainNode || rawBytes.length === 0) return;

    let bytes = rawBytes;
    if (this.leftoverByte !== null) {
      const merged = new Uint8Array(rawBytes.length + 1);
      merged[0] = this.leftoverByte;
      merged.set(rawBytes, 1);
      bytes = merged;
      this.leftoverByte = null;
    }

    if (bytes.length % 2 !== 0) {
      this.leftoverByte = bytes[bytes.length - 1];
      bytes = bytes.slice(0, bytes.length - 1);
    }

    if (bytes.length < 2) return;

    const sampleCount = bytes.length / 2;
    const float32 = new Float32Array(sampleCount);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    let peak = 0;
    for (let i = 0; i < sampleCount; i++) {
      const sample = view.getInt16(i * 2, true) / 32768;
      float32[i] = sample;
      const abs = Math.abs(sample);
      if (abs > peak) peak = abs;
    }

    if (this.onLevel) {
      this.onLevel(Math.min(1, peak * 1.4));
    }

    const audioBuffer = this.ctx.createBuffer(1, sampleCount, this.sampleRate);
    audioBuffer.copyToChannel(float32, 0);

    const source = this.ctx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.gainNode);

    const now = this.ctx.currentTime;
    if (this.nextStartTime < now) {
      this.nextStartTime = now + 0.02;
    }

    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;
    this.activeSources.push(source);
    source.onended = () => {
      this.activeSources = this.activeSources.filter((s) => s !== source);
    };
  }

  getRemainingSeconds(): number {
    if (!this.ctx) return 0;
    return Math.max(0, this.nextStartTime - this.ctx.currentTime);
  }

  async stop() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    this.activeSources = [];
    if (this.ctx && this.ctx.state !== "closed") {
      try {
        await this.ctx.close();
      } catch {
        // Ignore close error
      }
    }
    this.ctx = null;
    this.gainNode = null;
  }
}
