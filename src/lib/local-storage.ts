import type { ZodType } from "zod";

export type StorageRead<T> = { value: T | null; invalid: boolean };

export function readLocalData<T>(key: string, schema: ZodType<T>): StorageRead<T> {
  if (typeof window === "undefined") return { value: null, invalid: false };
  try {
    const stored = window.localStorage.getItem(key);
    if (stored === null) return { value: null, invalid: false };
    const parsed: unknown = JSON.parse(stored);
    const result = schema.safeParse(parsed);
    return result.success ? { value: result.data, invalid: false } : { value: null, invalid: true };
  } catch {
    return { value: null, invalid: true };
  }
}

export function writeLocalData(key: string, value: unknown): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}