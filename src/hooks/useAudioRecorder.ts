import { useCallback, useRef, useState } from "react";

interface UseAudioRecorderReturn {
  isRecording: boolean;
  isSupported: boolean;
  start: (options?: { onSilence?: () => void; silenceMs?: number }) => Promise<void>;
  stop: () => Promise<{ base64: string; mimeType: string } | null>;
  error: string | null;
  duration: number;
}

export function useAudioRecorder(): UseAudioRecorderReturn {
  const [isRecording, setIsRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duration, setDuration] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const vadTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const resolveRef = useRef<((value: { base64: string; mimeType: string } | null) => void) | null>(null);

  const cleanupVad = useCallback(() => {
    if (vadTimerRef.current !== null) {
      clearInterval(vadTimerRef.current);
      vadTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
  }, []);

  const isSupported =
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices &&
    typeof MediaRecorder !== "undefined";

  const start = useCallback(async (startOpts?: { onSilence?: () => void; silenceMs?: number }) => {
    if (!isSupported) {
      setError("L'enregistrement audio n'est pas supporté par ce navigateur.");
      return;
    }

    setError(null);
    cleanupVad();
    chunksRef.current = [];
    setDuration(0);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      // Essaie webm, sinon mp4 (Safari), sinon défaut
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "";

      const options = mimeType ? { mimeType } : undefined;
      const recorder = new MediaRecorder(stream, options);

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.onerror = (event) => {
        console.error("[Recorder] Erreur:", event);
        setError("Erreur pendant l'enregistrement.");
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);

      // Chronomètre
      timerRef.current = window.setInterval(() => {
        setDuration((d) => d + 1);
      }, 1000);

      // Détection de silence optionnelle (VAD local Web Audio adaptatif, zéro dépendance)
      if (startOpts?.onSilence) {
        const silenceMs = startOpts.silenceMs ?? 800;
        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          const audioCtx = new AudioCtx();
          if (audioCtx.state === "suspended") {
            await audioCtx.resume().catch(() => {});
          }
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          audioCtxRef.current = audioCtx;

          const samples = new Uint8Array(analyser.fftSize);
          const startedAt = Date.now();
          let noiseFloorSum = 0;
          let noiseFloorCount = 0;
          let noiseFloor = 0.01;
          let speechDetected = false;
          let lastSpeechAt = startedAt;
          let fired = false;

          vadTimerRef.current = window.setInterval(() => {
            if (fired) return;
            analyser.getByteTimeDomainData(samples);
            let sumSq = 0;
            for (let i = 0; i < samples.length; i++) {
              const v = (samples[i] - 128) / 128;
              sumSq += v * v;
            }
            const rms = Math.sqrt(sumSq / samples.length);
            const now = Date.now();

            // Calibration du bruit de fond pendant les 300 premières ms
            if (now - startedAt < 300) {
              noiseFloorSum += rms;
              noiseFloorCount += 1;
              noiseFloor = noiseFloorSum / noiseFloorCount;
              return;
            }

            const threshold = Math.max(0.028, noiseFloor * 2.5);
            if (rms > threshold) {
              speechDetected = true;
              lastSpeechAt = now;
            } else if (speechDetected && now - lastSpeechAt >= silenceMs) {
              fired = true;
              cleanupVad();
              startOpts.onSilence?.();
            } else if (!speechDetected && now - startedAt >= 15000) {
              // Sécurité anti-micro bloqué si aucune parole détectée après 15 s
              fired = true;
              cleanupVad();
              startOpts.onSilence?.();
            }
          }, 80);
        } catch {
          // Si Web Audio indisponible, l'arrêt manuel reste fonctionnel
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes("NotAllowed") || msg.includes("Permission")) {
        setError("Accès au micro refusé. Autorise le micro dans les paramètres Windows.");
      } else if (msg.includes("NotFound")) {
        setError("Aucun microphone détecté.");
      } else {
        setError(`Impossible de démarrer l'enregistrement : ${msg}`);
      }
      setIsRecording(false);
    }
  }, [cleanupVad, isSupported]);

  const stop = useCallback(async (): Promise<{ base64: string; mimeType: string } | null> => {
    cleanupVad();
    return new Promise((resolve) => {
      const recorder = mediaRecorderRef.current;
      if (!recorder || recorder.state === "inactive") {
        resolve(null);
        return;
      }

      resolveRef.current = resolve;

      recorder.onstop = async () => {
        // Arrête le timer
        if (timerRef.current !== null) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        // Arrête le stream micro
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
        }

        setIsRecording(false);

        // Assemble le blob
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });

        if (blob.size === 0) {
          resolve(null);
          return;
        }

        // Convertit en base64
        try {
          const base64 = await blobToBase64(blob);
          resolve({ base64, mimeType });
        } catch (e) {
          console.error("[Recorder] Conversion base64 échouée:", e);
          setError("Impossible de traiter l'audio enregistré.");
          resolve(null);
        }
      };

      recorder.stop();
    });
  }, [cleanupVad]);

  return { isRecording, isSupported, start, stop, error, duration };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === "string") {
        // Retire le préfixe "data:audio/...;base64,"
        const base64 = result.split(",")[1] || "";
        resolve(base64);
      } else {
        reject(new Error("Format de lecture inattendu"));
      }
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}