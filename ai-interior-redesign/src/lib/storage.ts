"use client";

import { SessionState } from "@/types";

const STORAGE_KEY = "ai-interior-redesign:session:v1";

export function saveSession(state: SessionState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota excedida: descarta as versões mais antigas e tenta novamente.
    try {
      const trimmed: SessionState = {
        ...state,
        versions: state.versions.slice(Math.max(0, state.versions.length - 5)),
      };
      const offset = state.versions.length - trimmed.versions.length;
      trimmed.currentIndex = Math.max(0, state.currentIndex - offset);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
    } catch {
      // Se ainda assim falhar, desiste silenciosamente — o trabalho continua em memória.
    }
  }
}

export function loadSession(): SessionState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionState;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}
