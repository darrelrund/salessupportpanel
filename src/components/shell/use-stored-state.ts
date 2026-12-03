"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Preferensi tampilan per browser (panel diciutkan / dibuka) di localStorage.
 * `null` = belum pernah dipilih (pakai default / responsif). Aman bila localStorage diblokir.
 */
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function useStoredState(key: string): [string | null, (v: string | null) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      window.addEventListener("storage", cb);
      return () => {
        listeners.delete(cb);
        window.removeEventListener("storage", cb);
      };
    },
    () => read(key),
    () => null,
  );
  const set = useCallback(
    (v: string | null) => {
      try {
        if (v === null) window.localStorage.removeItem(key);
        else window.localStorage.setItem(key, v);
      } catch {
        /* preferensi tidak tersimpan, tidak masalah */
      }
      notify();
    },
    [key],
  );
  return [value, set];
}
