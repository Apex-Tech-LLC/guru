import { useState, useEffect } from 'react';
import type { Saved } from './store';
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
                    if (raw === null || raw === '') continue;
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
/** A file restore publishes drafts only after every value has been read back. */
export function restoreDrafts(values: ReturnType<typeof openDrafts>): Saved {
    const failed = (error: unknown): Saved => ({ok: false, why: error instanceof DOMException && error.name === 'QuotaExceededError' ? 'full' : 'blocked', message: 'GURU cannot restore these drafts; save a backup and try again.'});
    if (!Array.isArray(values) || values.some(v => !v || typeof v.key !== 'string') || new Set(values.map(v => v.key)).size !== values.length)
        return {ok: false, why: 'invalid', message: 'Check the drafts in this backup before restoring it.'};
    if (!values.length) return {ok: true, value: undefined};
    const before = new Map<string, {raw: string | null; cached: boolean; value: unknown; pending: boolean}>();
    const after = new Map<string, string>();
    let s: Storage | undefined;
    const restoreRaw = (key: string, raw: string | null) => {
        const full = PREFIX + key;
        if (s!.getItem(full) === raw) return;
        if (raw === null) { s!.removeItem(full); if (s!.getItem(full) !== null) throw new Error('Draft removal failed'); }
        else { s!.setItem(full, raw); if (s!.getItem(full) !== raw) throw new Error('Draft rollback failed'); }
    };
    try {
        s = storage(); if (!s) throw new Error('Storage unavailable');
        // Snapshot all targets before the first write, including unfinished in-memory words.
        for (const {key, value} of values) {
            const text = JSON.stringify(value); if (text === undefined) return {ok:false, why:'invalid', message:'Check the drafts in this backup before restoring it.'};
            after.set(key, text);
            before.set(key, {raw:s.getItem(PREFIX+key), cached:drafts.has(key), value:drafts.get(key), pending:pending.has(key)});
        }
        for (const [key, text] of after) {s.setItem(PREFIX+key,text); if(s.getItem(PREFIX+key)!==text)throw new Error('Draft verification failed');}
        for (const [key, text] of after) {drafts.set(key,JSON.parse(text));pending.delete(key);}
        return {ok:true,value:undefined,undo:()=>{
            const reverted:string[]=[];
            try {
                const targets = [...after].filter(([key,text])=>s!.getItem(PREFIX+key)===text && (!drafts.has(key)||JSON.stringify(drafts.get(key))===text));
                for (const [key] of targets) {restoreRaw(key,before.get(key)!.raw);reverted.push(key);}
                for (const [key] of targets) {
                    const old=before.get(key)!;
                    if(old.cached)drafts.set(key,old.value);else drafts.delete(key);
                    if(old.pending)pending.add(key);else pending.delete(key);
                }
                if(pending.size&&!timer)timer=setTimeout(flushDrafts,250);
                return {ok:true,value:undefined};
            }catch(error){
                for(const key of reverted){try{restoreRaw(key,after.get(key)!)}catch{ /* The in-memory words are still available. */ }}
                return failed(error);
            }
        }};
    } catch (error) {
        for (const [key, old] of before) {
            try { restoreRaw(key, old.raw); }
            catch {
                if (!old.cached && old.raw !== null) {
                    try { drafts.set(key, JSON.parse(old.raw)); }
                    catch { drafts.set(key, {raw: old.raw}); }
                }
                if (drafts.has(key)) pending.add(key);
            }
        }
        if (pending.size && !timer) timer = setTimeout(flushDrafts, 250);
        return failed(error);
    }
}
/** Erasing data must cancel queued draft writes without writing another storage key. */
export function forgetDrafts(): void {
    if(timer)clearTimeout(timer);timer=undefined;drafts.clear();pending.clear();
}
export function clearDrafts(): void {
    for (const { key } of openDrafts())
        dropDraft(key);
}
/** Whether an unfinished form that says something else than `initial` was left behind. */
export function hasDraft<T>(key: string, initial: T): boolean {
    return JSON.stringify(readDraft(key, initial)) !== JSON.stringify(initial);
}
/** The last value says whether the form was started earlier, until it is cleared. */
export function useDraft<T>(key: string, initial: T): [
    value: T,
    set: (next: T) => void,
    clear: () => void,
    left: boolean
] {
    const [value, setValue] = useState(() => readDraft(key, initial));
    const [left, setLeft] = useState(() => hasDraft(key, initial));
    useEffect(() => {
        setValue(readDraft(key, initial));
        setLeft(hasDraft(key, initial));
    }, [key]); // A form may switch from one person's draft to another.
    return [value, next => {
            setValue(next);
            writeDraft(key, next);
        }, () => {
            dropDraft(key);
            setValue(initial);
            setLeft(false);
        }, left];
}
if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', flushDrafts);
if (typeof window !== 'undefined')
    window.addEventListener('pagehide', flushDrafts);
