import { tools } from '@/lib/image/catalog';
const key = 'autokca.recent';
export function recent(): number[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(stored)
      ? [
          ...new Set<number>(
            stored.filter((i) => Number.isInteger(i) && tools[i]),
          ),
        ].slice(0, 4)
      : [];
  } catch {
    return [];
  }
}
export function remember(id: number) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify([id, ...recent().filter((i) => i !== id)].slice(0, 4)),
    );
  } catch {
    /* Storage may be disabled. */
  }
}
export function clearRecent() {
  try {
    localStorage.removeItem(key);
  } catch {}
}
