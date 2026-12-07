export const LOCAL_EDGE_TTS_BASE_URL = "http://127.0.0.1:5055";

export const LOCAL_EDGE_VOICE_IDS = {
  NANAMI: "ja-JP-NanamiNeural",
  KEITA: "ja-JP-KeitaNeural",
} as const;

export interface TtsVoiceOption {
  id: string;
  label: string;
  shortLabel: string;
  isLocalEdge: boolean;
  lang?: string;
}

export const LOCAL_EDGE_VOICE_OPTIONS: TtsVoiceOption[] = [
  {
    id: LOCAL_EDGE_VOICE_IDS.NANAMI,
    label: "★ [ローカル] Microsoft Nanami (七海 / Chrome対応)",
    shortLabel: "七海",
    isLocalEdge: true,
    lang: "ja-JP",
  },
  {
    id: LOCAL_EDGE_VOICE_IDS.KEITA,
    label: "★ [ローカル] Microsoft Keita (啓太 / Chrome対応)",
    shortLabel: "啓太",
    isLocalEdge: true,
    lang: "ja-JP",
  },
];

export const LOCAL_EDGE_PRESETS: Record<
  string,
  { rate: number; pitch: number; volume: number }
> = {
  [LOCAL_EDGE_VOICE_IDS.NANAMI]: { rate: 1.25, pitch: 1.2, volume: 0.8 },
  [LOCAL_EDGE_VOICE_IDS.KEITA]: { rate: 1.15, pitch: 0.5, volume: 1.0 },
};

export function getVoicePreset(voiceId: string): {
  rate: number;
  pitch: number;
  volume: number;
} {
  if (LOCAL_EDGE_PRESETS[voiceId]) {
    return { ...LOCAL_EDGE_PRESETS[voiceId] };
  }
  const lower = voiceId.toLowerCase();
  if (lower.includes("ichiro") || voiceId.includes("一郎")) {
    return { rate: 2.0, pitch: 1.3, volume: 1.0 };
  }
  if (lower.includes("haruka") || voiceId.includes("遥")) {
    return { rate: 1.6, pitch: 1.4, volume: 1.0 };
  }
  return { rate: 1.0, pitch: 1.0, volume: 1.0 };
}

export function isLocalEdgeVoice(voiceId: string): boolean {
  return (
    voiceId === LOCAL_EDGE_VOICE_IDS.NANAMI ||
    voiceId === LOCAL_EDGE_VOICE_IDS.KEITA
  );
}

export function getCompactVoiceLabel(voice: TtsVoiceOption): string {
  if (voice.id === LOCAL_EDGE_VOICE_IDS.NANAMI) return "Nanami";
  if (voice.id === LOCAL_EDGE_VOICE_IDS.KEITA) return "Keita";
  const lower = voice.id.toLowerCase();
  if (lower.includes("ichiro") || voice.id.includes("一郎")) return "Ichiro";
  if (lower.includes("haruka") || voice.id.includes("遥")) return "Haruka";
  if (lower.includes("nanami") || voice.id.includes("七海")) return "Nanami (Edge)";
  if (lower.includes("keita") || voice.id.includes("啓太")) return "Keita (Edge)";
  return voice.shortLabel || voice.label;
}

export interface LocalEdgeTtsHealthResult {
  ok: boolean;
  status?: number;
  message: string;
  data?: unknown;
}

export async function checkLocalEdgeTtsHealth(): Promise<LocalEdgeTtsHealthResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(`${LOCAL_EDGE_TTS_BASE_URL}/health`, {
      method: "GET",
      signal: controller.signal,
    });

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        message: `HTTP ${res.status}`,
      };
    }

    let data: unknown = null;
    try {
      data = await res.json();
    } catch {
      // Plain text or empty body is also acceptable if 200 OK
    }

    return {
      ok: true,
      status: res.status,
      message: "接続OK (127.0.0.1:5055)",
      data,
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return {
        ok: false,
        message: "タイムアウト (2.5秒応答なし)",
      };
    }
    return {
      ok: false,
      message: "未接続 (サーバー未起動または接続不可)",
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export function formatEdgeTtsRate(speed: number): string {
  const pct = Math.max(-50, Math.min(100, Math.round((speed - 1.0) * 100)));
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}

export function formatEdgeTtsPitch(pitch: number): string {
  const hz = Math.max(-40, Math.min(40, Math.round((pitch - 1.0) * 40)));
  return hz >= 0 ? `+${hz}Hz` : `${hz}Hz`;
}

export function splitTextChunksForLocalTts(text: string): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const rawChunks: string[] = [];

  for (const para of paragraphs) {
    // Split on Japanese/English sentence-ending punctuation, keeping delimiter attached
    const parts = para
      .split(/(?<=[。！？!?]+)/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const part of parts) {
      if (part.length <= 220) {
        rawChunks.push(part);
      } else {
        // Sub-split overly long sentences on commas / spaces for smooth prefetching
        const subParts = part
          .split(/(?<=[、,，]+)/)
          .map((s) => s.trim())
          .filter(Boolean);
        let buffer = "";
        for (const sub of subParts) {
          if ((buffer + sub).length > 220 && buffer) {
            rawChunks.push(buffer);
            buffer = sub;
          } else {
            buffer += (buffer ? " " : "") + sub;
          }
        }
        if (buffer) rawChunks.push(buffer);
      }
    }
  }

  return rawChunks.filter((chunk) => chunk.trim().length > 0);
}

export interface TextChunkWithOffset {
  text: string;
  startOffset: number;
  endOffset: number;
}

export function splitTextChunksWithOffsets(text: string): TextChunkWithOffset[] {
  const normalized = text.replace(/\r\n/g, "\n");
  const chunks = splitTextChunksForLocalTts(normalized);
  const result: TextChunkWithOffset[] = [];
  let cursor = 0;

  for (const chunk of chunks) {
    const foundIdx = normalized.indexOf(chunk, cursor);
    if (foundIdx !== -1) {
      result.push({
        text: chunk,
        startOffset: foundIdx,
        endOffset: foundIdx + chunk.length,
      });
      cursor = foundIdx + chunk.length;
    } else {
      const head = chunk.slice(0, Math.min(16, chunk.length));
      const headIdx = normalized.indexOf(head, cursor);
      const startOffset = headIdx !== -1 ? headIdx : cursor;
      const endOffset = Math.min(normalized.length, startOffset + chunk.length);
      result.push({ text: chunk, startOffset, endOffset });
      cursor = endOffset;
    }
  }

  return result;
}

// --- Singleton Web Audio Playback Engine ---

let audioContext: AudioContext | null = null;
let gainNode: GainNode | null = null;
let currentSource: AudioBufferSourceNode | null = null;
let activeAbortController: AbortController | null = null;
let activePlaybackResolve: (() => void) | null = null;
let currentSessionId = 0;
let playingState = false;
let pausedState = false;
let currentVolume = 1.0;

const stateListeners = new Set<(playing: boolean) => void>();
const pauseStateListeners = new Set<(paused: boolean) => void>();
let pauseWaitResolvers: Array<() => void> = [];

function notifyPlayingState(next: boolean) {
  if (playingState === next) return;
  playingState = next;
  stateListeners.forEach((listener) => {
    try {
      listener(next);
    } catch {
      // ignore listener errors
    }
  });
}

function notifyPausedState(next: boolean) {
  if (pausedState === next) return;
  pausedState = next;
  pauseStateListeners.forEach((listener) => {
    try {
      listener(next);
    } catch {
      // ignore listener errors
    }
  });
}

function resolvePauseWaiters() {
  if (pauseWaitResolvers.length === 0) return;
  const resolvers = pauseWaitResolvers;
  pauseWaitResolvers = [];
  resolvers.forEach((resolve) => {
    try {
      resolve();
    } catch {
      // ignore
    }
  });
}

async function waitIfPaused(
  sessionId: number,
  signal: AbortSignal,
): Promise<void> {
  while (pausedState && sessionId === currentSessionId && !signal.aborted) {
    await new Promise<void>((resolve) => {
      pauseWaitResolvers.push(resolve);
    });
  }
}

export function isLocalEdgeTtsPlaying(): boolean {
  return playingState;
}

export function isLocalEdgeTtsPaused(): boolean {
  return pausedState;
}

export function subscribeLocalEdgeTtsState(
  listener: (playing: boolean) => void,
): () => void {
  stateListeners.add(listener);
  return () => {
    stateListeners.delete(listener);
  };
}

export function subscribeLocalEdgeTtsPauseState(
  listener: (paused: boolean) => void,
): () => void {
  pauseStateListeners.add(listener);
  return () => {
    pauseStateListeners.delete(listener);
  };
}

export async function pauseLocalEdgeTts(): Promise<void> {
  if (!playingState || pausedState) return;
  notifyPausedState(true);
  if (audioContext && audioContext.state === "running") {
    try {
      await audioContext.suspend();
    } catch {
      // ignore suspend error
    }
    if (
      (!pausedState || !playingState) &&
      (audioContext.state as AudioContextState) === "suspended"
    ) {
      try {
        await audioContext.resume();
      } catch {
        // ignore resume error
      }
    }
  }
}

export async function resumeLocalEdgeTts(): Promise<void> {
  if (!playingState || !pausedState) return;
  notifyPausedState(false);
  resolvePauseWaiters();
  if (audioContext && audioContext.state === "suspended") {
    try {
      await audioContext.resume();
    } catch {
      // ignore resume error
    }
  }
}

function getOrCreateAudioContext(): AudioContext {
  if (!audioContext || audioContext.state === "closed") {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    audioContext = new AudioCtx();
    gainNode = audioContext.createGain();
    gainNode.gain.value = currentVolume;
    gainNode.connect(audioContext.destination);
  }
  if (!gainNode) {
    gainNode = audioContext.createGain();
    gainNode.gain.value = currentVolume;
    gainNode.connect(audioContext.destination);
  }
  return audioContext;
}

export function updateLocalEdgeTtsVolume(volume: number): void {
  const clamped = Math.max(0, Math.min(1, volume));
  currentVolume = clamped;
  if (gainNode && audioContext && audioContext.state !== "closed") {
    try {
      gainNode.gain.setValueAtTime(clamped, audioContext.currentTime);
    } catch {
      gainNode.gain.value = clamped;
    }
  }
}

export function stopLocalEdgeTts(): void {
  currentSessionId += 1;

  if (activeAbortController) {
    try {
      activeAbortController.abort();
    } catch {
      // ignore
    }
    activeAbortController = null;
  }

  if (currentSource) {
    try {
      currentSource.onended = null;
      currentSource.stop();
    } catch {
      // ignore if already stopped
    }
    try {
      currentSource.disconnect();
    } catch {
      // ignore
    }
    currentSource = null;
  }

  if (activePlaybackResolve) {
    const resolve = activePlaybackResolve;
    activePlaybackResolve = null;
    resolve();
  }

  notifyPausedState(false);
  resolvePauseWaiters();
  notifyPlayingState(false);

  if (audioContext && audioContext.state === "suspended") {
    audioContext.resume().catch(() => {});
  }
}

async function fetchAndDecodeChunk(
  chunkText: string,
  voice: string,
  rateStr: string,
  pitchStr: string,
  signal: AbortSignal,
  ctx: AudioContext,
): Promise<AudioBuffer> {
  const res = await fetch(`${LOCAL_EDGE_TTS_BASE_URL}/tts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text: chunkText,
      voice,
      rate: rateStr,
      pitch: pitchStr,
    }),
    signal,
  });

  if (!res.ok) {
    throw new Error(`Edge-TTS HTTP error: ${res.status}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  if (signal.aborted) {
    throw new DOMException("Aborted", "AbortError");
  }

  return await ctx.decodeAudioData(arrayBuffer);
}

export interface PlayLocalEdgeTtsOptions {
  text: string;
  voice: string;
  rate: number;
  pitch: number;
  volume: number;
  onStart?: () => void;
  onChunkStart?: (
    chunkIndex: number,
    startOffset: number,
    endOffset: number,
  ) => void;
  onChunkEnd?: (chunkIndex: number, endOffset: number) => void;
  onEnd?: () => void;
  onError?: (error: Error) => void;
}

export async function playLocalEdgeTtsQueue(
  options: PlayLocalEdgeTtsOptions,
): Promise<void> {
  stopLocalEdgeTts();

  const chunks = splitTextChunksWithOffsets(options.text);
  if (chunks.length === 0) {
    options.onEnd?.();
    return;
  }

  const sessionId = ++currentSessionId;
  const controller = new AbortController();
  activeAbortController = controller;

  const ctx = getOrCreateAudioContext();
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      // ignore resume error if already active
    }
  }

  updateLocalEdgeTtsVolume(options.volume);

  const rateStr = formatEdgeTtsRate(options.rate);
  const pitchStr = formatEdgeTtsPitch(options.pitch);

  notifyPlayingState(true);
  options.onStart?.();

  const makeFetchPromise = (chunkText: string) =>
    fetchAndDecodeChunk(
      chunkText,
      options.voice,
      rateStr,
      pitchStr,
      controller.signal,
      ctx,
    );

  try {
    let nextBufferPromise: Promise<AudioBuffer> | null = makeFetchPromise(
      chunks[0].text,
    );

    for (let i = 0; i < chunks.length; i += 1) {
      if (controller.signal.aborted || sessionId !== currentSessionId) {
        return;
      }

      const audioBuffer = await nextBufferPromise!;

      if (controller.signal.aborted || sessionId !== currentSessionId) {
        return;
      }

      // Prefetch and decode the next chunk while playing the current one
      if (i + 1 < chunks.length) {
        const upcoming = makeFetchPromise(chunks[i + 1].text);
        // Prevent unhandled rejection if playback stops before this chunk is awaited
        upcoming.catch(() => {});
        nextBufferPromise = upcoming;
      } else {
        nextBufferPromise = null;
      }

      if (pausedState) {
        await waitIfPaused(sessionId, controller.signal);
      }

      if (controller.signal.aborted || sessionId !== currentSessionId) {
        return;
      }

      if (!pausedState && ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          // ignore
        }
      }

      const currentChunk = chunks[i];
      options.onChunkStart?.(i, currentChunk.startOffset, currentChunk.endOffset);

      await new Promise<void>((resolve) => {
        if (controller.signal.aborted || sessionId !== currentSessionId) {
          resolve();
          return;
        }

        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(gainNode!);
        currentSource = source;

        const finish = () => {
          if (currentSource === source) {
            try {
              source.disconnect();
            } catch {
              // ignore
            }
            currentSource = null;
          }
          if (activePlaybackResolve === finish) {
            activePlaybackResolve = null;
          }
          resolve();
        };

        activePlaybackResolve = finish;
        source.onended = finish;

        try {
          source.start(0);
        } catch {
          finish();
        }
      });

      if (!controller.signal.aborted && sessionId === currentSessionId) {
        options.onChunkEnd?.(i, currentChunk.endOffset);
      }
    }

    if (sessionId === currentSessionId) {
      activeAbortController = null;
      notifyPausedState(false);
      notifyPlayingState(false);
      options.onEnd?.();
    }
  } catch (err: unknown) {
    if (
      sessionId !== currentSessionId ||
      controller.signal.aborted ||
      (err instanceof DOMException && err.name === "AbortError")
    ) {
      return;
    }

    activeAbortController = null;
    notifyPausedState(false);
    notifyPlayingState(false);
    const errorObj = err instanceof Error ? err : new Error(String(err));
    options.onError?.(errorObj);
  }
}
