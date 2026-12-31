import { useState, useEffect } from 'react';
const PREFIX = 'guru.draft.';
const drafts = new Map<string, unknown>();
const pending = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
function storage(): Storage | undefined {
    try {
        return globalThis.localStorage;
    }
    catch {
        return undefined;
    }
}
export function readDraft<T>(key: string, initial: T): T {
    if (drafts.has(key))
        return drafts.get(key) as T;
    try {
        const raw = storage()?.getItem(PREFIX + key);
        if (raw !== null && raw !== undefined) {
            const value = JSON.parse(raw);
            drafts.set(key, value);
            return value;
        }
    }
    catch { /* A damaged draft is kept in storage for recovery. */
    }
    return initial;
}
export function flushDrafts(): void {
    if (timer)
        clearTimeout(timer);
    timer = undefined;
    for (const key of pending) {
        try {
            const s = storage();
            if (!s)
                continue;
            const text = JSON.stringify(drafts.get(key));
            s.setItem(PREFIX + key, text);
            if (s.getItem(PREFIX + key) === text)
                pending.delete(key);
        }
        catch { /* Keep the draft in memory and in the backup. */
        }
    }
}
export function writeDraft<T>(key: string, next: T): void {
    drafts.set(key, next);
    pending.add(key);
    if (!timer)
        timer = setTimeout(flushDrafts, 250);
}
export function dropDraft(key: string): void {
    try {
        storage()?.removeItem(PREFIX + key);
    }
    catch { /* Kept until storage is available. */
    }
    drafts.delete(key);
    pending.delete(key);
}
export function openDrafts(): {
    key: string;
    value: unknown;
}[] {
    const all = new Map<string, unknown>();
    try {
        const s = storage();
        if (s)
            for (let i = 0; i < s.length; i++) {
                const key = s.key(i);
                if (key?.startsWith(PREFIX)) {
                    const raw = s.getItem(key);
                    try {
                        all.set(key.slice(PREFIX.length), JSON.parse(raw ?? 'null'));
                    }
                    catch {
                        all.set(key.slice(PREFIX.length), {
                            raw
                        });
                    }
                }
            }
    }
    catch { /* In-memory drafts still belong in the backup. */
    }
    for (const [key, value] of drafts)
        all.set(key, value);
    return [...all].map(([key, value]) => ({
        key, value
    }));
}
export function restoreDrafts(values: ReturnType<typeof openDrafts>): void {
    if (!Array.isArray(values))
        return;
    for (const v of values)
        if (v && typeof v.key === 'string')
            writeDraft(v.key, v.value);
    flushDrafts();
}
export function clearDrafts(): void {
    for (const { key } of openDrafts())
        dropDraft(key);
}
export function useDraft<T>(key: string, initial: T): [
    T,
    (next: T) => void,
    () => void
] {
    const [value, setValue] = useState(() => readDraft(key, initial));
    useEffect(() => {
        setValue(readDraft(key, initial));
    }, [key]); // A form may switch from one person's draft to another.
    return [value, next => {
            setValue(next);
            writeDraft(key, next);
        }, () => {
            dropDraft(key);
            setValue(initial);
        }];
}
if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', flushDrafts);
if (typeof window !== 'undefined')
    window.addEventListener('pagehide', flushDrafts);
