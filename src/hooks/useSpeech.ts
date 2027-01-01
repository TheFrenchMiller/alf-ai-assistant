import { useCallback, useEffect, useRef, useState } from "react";
import { speakText } from "../api";

export type VoiceEngine = "neural" | "instant";

interface UseSpeechOptions {
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  voiceName?: string;
  neuralVoice?: string;
  engine?: VoiceEngine;
}

interface UseSpeechReturn {
  isSupported: boolean;
  isSpeaking: boolean;
  speak: (text: string) => void;
  enqueue: (sentence: string) => void;
  stop: () => void;
  availableVoices: SpeechSynthesisVoice[];
}

function detectLanguage(text: string): "en-US" | "fr-FR" {
  const englishTokens =
    /\b(the|this|that|which|with|here|welcome|ready|analyzed|inspected|hardware|autonomous|review)\b/i;
  return englishTokens.test(text) ? "en-US" : "fr-FR";
}

/**
 * Découpe le texte en segments courts pour démarrer l'audio en ~1,5s au lieu de 8-15s :
 * - 1er segment court (<= 110 car.) pour un démarrage quasi instantané
 * - segments suivants par phrases (<= 190 car.), pré-chargés en parallèle pendant la lecture.
 */
function splitIntoSpeechChunks(rawText: string): string[] {
  const cleaned = rawText.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= 105) return [cleaned];

  const rawSentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];

  for (const sentence of rawSentences) {
    const maxLen = chunks.length === 0 ? 110 : 190;
    if (sentence.length <= maxLen) {
      // Fusionne une micro-phrase trop courte avec le segment suivant sauf le tout premier
      if (chunks.length > 0 && chunks[chunks.length - 1].length + sentence.length < 150) {
        chunks[chunks.length - 1] = `${chunks[chunks.length - 1]} ${sentence}`;
      } else {
        chunks.push(sentence);
      }
      continue;
    }

    // Phrase longue : coupe proprement sur virgule / deux-points / point-virgule
    const clauses = sentence.split(/(?<=[,;:])\s+/);
    let current = "";
    for (const clause of clauses) {
      const limit = chunks.length === 0 ? 110 : 190;
      if (!current) {
        current = clause;
      } else if (current.length + 1 + clause.length <= limit) {
        current = `${current} ${clause}`;
      } else {
        chunks.push(current);
        current = clause;
      }
    }
    if (current) chunks.push(current);
  }

  return chunks.filter((c) => c.length > 0);
}

export function useSpeech(options: UseSpeechOptions = {}): UseSpeechReturn {
  const {
    rate = 1.0,
    pitch = 1.0,
    volume = 1.0,
    voiceName,
    neuralVoice,
    engine = "neural",
  } = options;

  const [isSpeaking, setIsSpeaking] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);

  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentUrlRef = useRef<string | null>(null);
  const playbackTokenRef = useRef(0);
  const abortRef = useRef<AbortController | null>(null);
  const queueRef = useRef<string[]>([]);
  const drainingRef = useRef(false);

  const browserSupported =
    typeof window !== "undefined" && "speechSynthesis" in window;

  useEffect(() => {
    if (!browserSupported) return;

    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoices(voices);
    };

    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [browserSupported]);

  const stop = useCallback(() => {
    playbackTokenRef.current += 1;
    queueRef.current = [];
    drainingRef.current = false;
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }

    if (browserSupported) {
      window.speechSynthesis.cancel();
    }

    setIsSpeaking(false);
  }, [browserSupported]);

  const speakWithBrowser = useCallback(
    (text: string) => {
      if (!browserSupported || !text) return;

      window.speechSynthesis.cancel();

      const targetLang = detectLanguage(text);
      const prefix = targetLang.slice(0, 2);

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = targetLang;
      utterance.rate = rate;
      utterance.pitch = pitch;
      utterance.volume = volume;

      if (voiceName) {
        const selected = availableVoices.find((v) => v.name === voiceName);
        if (selected) utterance.voice = selected;
      } else {
        const matchingVoices = availableVoices.filter((v) =>
          v.lang.toLowerCase().startsWith(prefix)
        );
        const premiumVoice = matchingVoices.find(
          (v) =>
            v.name.includes("Natural") ||
            v.name.includes("Online") ||
            v.name.includes("Neural")
        );

        if (premiumVoice) {
          utterance.voice = premiumVoice;
        } else if (matchingVoices.length > 0) {
          utterance.voice = matchingVoices[0];
        }
      }

      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);

      utteranceRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    },
    [browserSupported, rate, pitch, volume, voiceName, availableVoices]
  );

  const playAudioBlob = useCallback((blob: Blob, token: number): Promise<void> => {
    return new Promise((resolve, reject) => {
      if (playbackTokenRef.current !== token) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      currentUrlRef.current = url;
      const audio = new Audio(url);
      audioRef.current = audio;

      const cleanup = () => {
        if (currentUrlRef.current === url) {
          URL.revokeObjectURL(url);
          currentUrlRef.current = null;
        }
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
      };

      audio.onplay = () => {
        if (playbackTokenRef.current === token) setIsSpeaking(true);
      };
      audio.onended = () => {
        cleanup();
        resolve();
      };
      audio.onerror = () => {
        cleanup();
        reject(new Error("Erreur lecture audio"));
      };

      audio.play().catch((err) => {
        cleanup();
        reject(err);
      });
    });
  }, []);

  /**
   * Pipeline par phrases avec pré-chargement parallèle :
   * la phrase N+1 est synthétisée pendant que la phrase N est lue.
   */
  const speakWithBackendPipelined = useCallback(
    async (text: string, token: number) => {
      const chunks = splitIntoSpeechChunks(text);
      if (chunks.length === 0) return;

      const controller = new AbortController();
      abortRef.current = controller;

      let nextBlobPromise: Promise<Blob> | null = speakText(
        chunks[0],
        controller.signal,
        neuralVoice
      );

      for (let i = 0; i < chunks.length; i++) {
        if (playbackTokenRef.current !== token) return;

        const currentBlob = await nextBlobPromise!;
        if (playbackTokenRef.current !== token) return;

        // Pré-charge immédiatement le segment suivant pendant la lecture du segment courant
        nextBlobPromise =
          i + 1 < chunks.length
            ? speakText(chunks[i + 1], controller.signal, neuralVoice)
            : null;

        await playAudioBlob(currentBlob, token);
      }

      if (playbackTokenRef.current === token) {
        setIsSpeaking(false);
      }
    },
    [neuralVoice, playAudioBlob]
  );

  const speak = useCallback(
    (text: string) => {
      if (!text) return;

      stop();
      const token = playbackTokenRef.current;

      const lang = detectLanguage(text);

      // Mode Instantané (0 ms) ou texte en anglais -> voix naturelle système/navigateur
      if (engine === "instant" || lang === "en-US") {
        speakWithBrowser(text);
        return;
      }

      // Mode Neuronal Rapide -> Pocket TTS pipeliné par phrases avec repli navigateur
      speakWithBackendPipelined(text, token).catch((err) => {
        if (playbackTokenRef.current !== token) return;
        if (err instanceof Error && err.name === "AbortError") return;
        console.warn(
          "[Speech] Pocket TTS indisponible, bascule navigateur :",
          err instanceof Error ? err.message : String(err)
        );
        speakWithBrowser(text);
      });
    },
    [engine, speakWithBackendPipelined, speakWithBrowser, stop]
  );

  const drainQueue = useCallback(
    async (token: number) => {
      if (drainingRef.current) return;
      drainingRef.current = true;
      let prefetched: { text: string; promise: Promise<Blob> } | null = null;
      try {
        while (queueRef.current.length > 0) {
          if (playbackTokenRef.current !== token) return;
          const next = queueRef.current.shift()!;
          const lang = detectLanguage(next);
          if (engine === "instant" || lang === "en-US") {
            prefetched = null;
            await new Promise<void>((resolve) => {
              if (!browserSupported || playbackTokenRef.current !== token) {
                resolve();
                return;
              }
              const u = new SpeechSynthesisUtterance(next);
              u.lang = lang;
              u.rate = rate;
              u.pitch = pitch;
              u.volume = volume;
              u.onstart = () => {
                if (playbackTokenRef.current === token) setIsSpeaking(true);
              };
              u.onend = () => resolve();
              u.onerror = () => resolve();
              utteranceRef.current = u;
              window.speechSynthesis.speak(u);
            });
          } else {
            const controller = new AbortController();
            abortRef.current = controller;
            try {
              const currentPromise =
                prefetched && prefetched.text === next
                  ? prefetched.promise
                  : speakText(next, controller.signal, neuralVoice);
              prefetched = null;

              const blob = await currentPromise;
              if (playbackTokenRef.current !== token) return;

              // Pré-charge la phrase suivante pendant la lecture de la phrase courante
              const upcoming = queueRef.current[0];
              if (upcoming && detectLanguage(upcoming) !== "en-US") {
                prefetched = {
                  text: upcoming,
                  promise: speakText(upcoming, controller.signal, neuralVoice),
                };
              }

              await playAudioBlob(blob, token);
            } catch (err) {
              if (playbackTokenRef.current !== token) return;
              if (err instanceof Error && err.name === "AbortError") return;
              speakWithBrowser(next);
            }
          }
        }
      } finally {
        if (playbackTokenRef.current === token) {
          drainingRef.current = false;
          setIsSpeaking(false);
        }
      }
    },
    [browserSupported, engine, neuralVoice, pitch, playAudioBlob, rate, speakWithBrowser, volume]
  );

  const enqueue = useCallback(
    (sentence: string) => {
      const trimmed = String(sentence || "").replace(/\s+/g, " ").trim();
      if (!trimmed) return;
      queueRef.current.push(trimmed);
      void drainQueue(playbackTokenRef.current);
    },
    [drainQueue]
  );

  useEffect(() => {
    return () => {
      stop();
      if (browserSupported) window.speechSynthesis.cancel();
    };
  }, [browserSupported, stop]);

  return {
    isSupported: true,
    isSpeaking,
    speak,
    enqueue,
    stop,
    availableVoices,
  };
}
