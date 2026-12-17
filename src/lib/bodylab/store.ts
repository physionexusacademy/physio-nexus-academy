import { isSection, type LabSection } from "./types.ts";

/** Body Lab results live only in this browser (localStorage). Nothing is uploaded. */
const KEY = "pna-bodylab-v1";
const MAX = 30;

export function loadSections(): LabSection[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter(isSection) : [];
  } catch { return []; }
}
const write = (list: LabSection[]) => { try { window.localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX))); window.dispatchEvent(new Event("pna-bodylab")); return true; } catch { return false; } };

/** Adds (or replaces, same id) a result. Returns false if the browser would not save it. */
export function saveSection(s: LabSection) {
  return write([...loadSections().filter((x) => x.id !== s.id), s]);
}
export function removeSection(id: string) { return write(loadSections().filter((x) => x.id !== id)); }
export function clearSections() { return write([]); }
