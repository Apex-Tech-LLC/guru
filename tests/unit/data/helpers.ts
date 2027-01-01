export class MemoryStorage implements Storage {
  values = new Map<string, string>(); writes = 0; failAt = Infinity; mode = 'ok'
  get length() { return this.values.size }
  key(i: number) { return [...this.values.keys()][i] ?? null }
  getItem(k: string) { if (this.mode === 'blocked') throw new DOMException('Blocked', 'SecurityError'); return this.values.get(k) ?? null }
  setItem(k: string, v: string) { this.writes++; if (this.writes === this.failAt || this.mode === 'full') throw new DOMException('Full', 'QuotaExceededError'); if (this.mode === 'blocked') throw new DOMException('Blocked', 'SecurityError'); this.values.set(k, this.mode === 'mismatch' ? '{}' : v) }
  removeItem(k: string) { this.values.delete(k) }
  clear() { this.values.clear() }
}
export const fakePerson = (id = 'made-up-a') => ({ id, name: 'Ari Example', role: 'friend' as const, circle: 'inner' as const, notes: [], manual: [], followUps: [], createdAt: '2026-01-01T12:00:00.000Z' })
