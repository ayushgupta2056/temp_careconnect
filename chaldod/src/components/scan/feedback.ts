"use client";

/** Haptics + beeps for scan results. Every API is optional on some browser, so all of it is guarded. */

type Kind = "ok" | "warn" | "error";

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture (tap) once, so iOS lets us play sound later. */
export function primeAudio() {
  audio();
}

function tone(ac: AudioContext, freq: number, start: number, dur: number, type: OscillatorType = "square") {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, ac.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.18, ac.currentTime + start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + dur + 0.02);
}

export function beep(kind: Kind) {
  const ac = audio();
  if (!ac) return;
  try {
    if (kind === "ok") {
      tone(ac, 1046, 0, 0.09, "sine");
      tone(ac, 1568, 0.09, 0.14, "sine");
    } else if (kind === "warn") {
      tone(ac, 520, 0, 0.12, "triangle");
      tone(ac, 520, 0.18, 0.12, "triangle");
    } else {
      tone(ac, 180, 0, 0.36, "sawtooth");
    }
  } catch {
    /* ignore */
  }
}

export function buzz(kind: Kind) {
  try {
    if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
    navigator.vibrate(kind === "ok" ? 90 : kind === "warn" ? [60, 70, 60] : [140, 90, 140]);
  } catch {
    /* ignore */
  }
}

export function feedback(kind: Kind) {
  buzz(kind);
  beep(kind);
}
