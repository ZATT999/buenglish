"use client";
// El oído que sigue la voz palabra por palabra llega en la próxima versión. Mientras tanto «Hablar» no se ofrece, y esto solo fija la forma que tendrá.
import type { SaidWord } from "./types.ts";

export type Mark = "later" | "now" | "said" | "good" | "bad";
export type Miss = { word: number; text: string; say: string; heard?: string; tip?: string; missing?: true };
export type LiveSnapshot = { phase: "off" | "opening" | "listening" | "checking" | "held"; line: number; marks: Mark[]; tries: number; misses: Miss[]; passed: Record<number, { tries: number; skipped?: true }>; level: number; model: number | null; hint: "silencio" | "ruido" | "otra cosa" | null; error: string | null; finished: boolean };
const off: LiveSnapshot = { phase: "off", line: 0, marks: [], tries: 0, misses: [], passed: {}, level: 0, model: null, hint: null, error: null, finished: false };
export const useLive = () => off;
export const live = { async start(_lines: SaidWord[][], _from = 0) {}, hold() {}, resume() {}, skip() {}, jump(_line: number) {}, hear(_miss: Miss) {}, stop() {} };
