// All user data goes through a synchronous, verified commit.
import { useSyncExternalStore } from 'react';
import type { AppData, Theme, Settings } from '../types';
import { SAMPLE_BIRTH } from '../engine/sample';
import { openDrafts, restoreDrafts, dropDraft } from './drafts';
export const DATA_KEY = 'guru.data.v2';
export const LEGACY_KEY = 'guru.data.v1';
const THEME_KEY = 'guru.theme', BETA_KEY = 'guru.beta';
export type Saved<T = undefined> = {
    ok: true;
    value: T;
    undo?: () => Saved;
} | {
    ok: false;
    why: 'full' | 'blocked' | 'gone' | 'limit' | 'invalid';
    message: string;
};
export interface StorageHealth {
    write: 'ok' | 'full' | 'blocked';
    read: 'ok' | 'unreadable' | 'newer';
    kept: 'yes' | 'no' | 'unknown';
    bytes: number;
    olderCopy: boolean;
}
type Obj = Record<string, any>;
const object = (v: unknown): Obj => v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {};
const str = (v: unknown, fallback = ''): string => typeof v === 'string' ? v : fallback;
const choice = <T extends string>(v: unknown, choices: readonly T[], fallback: T): T => choices.includes(v as T) ? v as T : fallback;
const strings = (v: unknown): string[] => Array.isArray(v) ? v.filter(x => typeof x === 'string') : [];
const clone = <T,>(x: T): T => x === undefined ? x : JSON.parse(JSON.stringify(x));
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
export function validDay(v: unknown): v is string {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v))
        return false;
    const [y, m, d] = v.split('-').map(Number), date = new Date(0);
    date.setFullYear(y, m - 1, d);
    date.setHours(12, 0, 0, 0);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}
export function emptyData(): AppData {
    return {
        version: 2, rev: 0, profile: {
            name: ''
        },
        settings: {
            readingStyle: 'plain', tradition: 'western', clock: 'auto', waking: [7, 22], workdays: [1, 2, 3, 4, 5], workHours: [9, 17], lunar: false, calendarApp: 'ask', remindBefore: 30, morning: {
                on: false, kinds: ['brief', 'window', 'prep', 'birthday', 'follow-up', 'date']
            }, seen: {}
        },
        people: [], meetings: [], goals: [], reviews: [], pulses: [], inbox: [], chat: [], dates: []
    };
}
function span(v: unknown, fallback: [
    number,
    number
]): [
    number,
    number
] {
    return Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 24 && x * 4 % 1 === 0) && v[0] < v[1] ? [v[0], v[1]] : fallback;
}
function place(v: unknown) {
    const p = object(v);
    return typeof p.name === 'string' && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 && Number.isFinite(p.lon) && Math.abs(p.lon) <= 180 ? {
        ...p, tz: typeof p.tz === 'string' ? p.tz : undefined
    } : undefined;
}
function birth(v: unknown, migration: boolean): any {
    if (!v || typeof v !== 'object')
        return undefined;
    const b = object(v), p = place(b.place);
    let zone = typeof b.zone === 'string' ? b.zone : undefined;
    if (migration && !p && !zone) {
        try {
            zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        }
        catch {
            zone = 'UTC';
        }
    }
    return {
        ...b, date: validDay(b.date) ? b.date : undefined, time: typeof b.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(b.time) ? b.time : undefined,
        dateTier: choice(b.dateTier, ['verified', 'estimated', 'not_public'], 'not_public'), timeTier: choice(b.timeTier, ['verified', 'estimated', 'not_public'], 'not_public'), placeTier: choice(b.placeTier, ['verified', 'estimated', 'not_public'], 'not_public'), place: p, zone,
        utcOffset: typeof b.utcOffset === 'number' && Number.isFinite(b.utcOffset) && Math.abs(b.utcOffset) <= 24 ? b.utcOffset : undefined
    };
}
/** Field-by-field repair. Keep unknown fields and preserve original text before writing repairs. */
export function normalise(value: unknown): AppData {
    const d = object(value), e = emptyData(), p = object(d.profile), s = object(d.settings), migration = d.version === 1;
    const rows = (v: unknown, fix: (row: Obj) => Obj): any[] => Array.isArray(v) ? v.filter(x => x && typeof x === 'object' && !Array.isArray(x)).map((x, i) => fix({
        ...x, id: typeof x.id === 'string' && x.id ? x.id : `recovered-${i}`
    })) : [];
    const when = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : '1970-01-01T00:00:00.000Z';
    const profile = {
        ...p, name: str(p.name), birth: birth(p.birth, migration), currentPlace: place(p.currentPlace), sampleBirth: typeof p.sampleBirth === 'boolean' ? p.sampleBirth && p.birth?.date === SAMPLE_BIRTH.date : undefined
    }, morning = object(s.morning);
    const settings: Settings = {
        ...e.settings, ...s, readingStyle: choice(s.readingStyle, ['plain', 'astro'], 'plain'), tradition: choice(s.tradition, ['western', 'tuvi', 'bazi', 'combined'], 'western'),
        clock: choice(s.clock, ['auto', '12', '24'], 'auto'), waking: span(s.waking, [7, 22]), workHours: span(s.workHours, [9, 17]),
        workdays: Array.isArray(s.workdays) ? [...new Set<number>(s.workdays.filter((x: unknown) => Number.isInteger(x) && Number(x) >= 0 && Number(x) <= 6))] : e.settings.workdays,
        lunar: typeof s.lunar === 'boolean' ? s.lunar : /Ho_Chi_Minh|Saigon/.test(profile.birth?.place?.tz ?? '') || /vietnam|Hanoi/i.test(profile.birth?.place?.name ?? ''),
        calendarApp: choice(s.calendarApp, ['ask', 'google', 'file'], 'ask'), remindBefore: Number.isFinite(s.remindBefore) && s.remindBefore >= 0 ? s.remindBefore : 30,
        morning: {
            ...morning, on: morning.on === true, kinds: Array.isArray(morning.kinds) ? morning.kinds.filter((k: any) => e.settings.morning.kinds.includes(k)) : e.settings.morning.kinds
        }, seen: Object.fromEntries(Object.entries(object(s.seen)).filter(([, v]) => typeof v === 'string'))
    };
    return {
        ...d, version: 2, rev: Number.isSafeInteger(d.rev) && d.rev >= 0 ? d.rev : 0, profile, settings,
        people: rows(d.people, x => ({
            ...x, name: str(x.name, 'Someone'), role: choice(x.role, ['boss', 'coworker', 'co-founder', 'client', 'investor', 'partner', 'dating', 'friend', 'family', 'other'], 'other'), circle: choice(x.circle, ['inner', 'active', 'everyone'], 'everyone'), birth: birth(x.birth, migration), manual: strings(x.manual), notes: rows(x.notes, n => ({
                ...n, text: str(n.text), at: when(n.at)
            })), followUps: rows(x.followUps, f => ({
                ...f, text: str(f.text), createdAt: when(f.createdAt)
            })), createdAt: when(x.createdAt)
        })),
        meetings: rows(d.meetings, x => ({
            ...x, title: str(x.title), start: when(x.start), minutes: Number.isFinite(x.minutes) && x.minutes > 0 ? x.minutes : 30, attendeeIds: strings(x.attendeeIds)
        })),
        goals: rows(Array.isArray(d.goals) ? d.goals.filter(x => profile.sampleBirth || !x?.sample) : d.goals, x => ({
            ...x, title: str(x.title), horizon: choice(x.horizon, ['week', 'month', 'year', 'life'], 'week'), status: choice(x.status, ['active', 'done', 'archived'], 'active'), createdAt: when(x.createdAt), ticks: strings(x.ticks).filter(validDay), perWeek: Number.isInteger(x.perWeek) && x.perWeek >= 1 && x.perWeek <= 7 ? x.perWeek : undefined
        })),
        reviews: rows(d.reviews, x => ({
            ...x, kind: choice(x.kind, ['weekly', 'monthly'], 'weekly'), at: when(x.at), went_well: str(x.went_well), got_in_way: str(x.got_in_way), next_focus: str(x.next_focus)
        })),
        pulses: rows(Array.isArray(d.pulses) ? d.pulses.filter(x => profile.sampleBirth || !x?.sample) : d.pulses, x => ({
            ...x, at: when(x.at), date: validDay(x.date) ? x.date : '1970-01-01', rating: choice(x.rating, ['spot_on', 'mixed', 'off'], 'mixed')
        })),
        chat: rows(d.chat, x => ({
            ...x, at: when(x.at), from: choice(x.from, ['user', 'guru'], 'guru'), text: str(x.text), cards: Array.isArray(x.cards) ? x.cards.filter((c: any) => c && typeof c === 'object' && typeof c.type === 'string') : undefined, replies: x.replies ? strings(x.replies) : undefined
        })),
        inbox: rows(d.inbox, x => ({
            ...x, at: when(x.at), kind: str(x.kind), text: str(x.text), read: x.read === true, actions: rows(x.actions, a => ({
                ...a, label: str(a.label)
            }))
        })),
        dates: rows(Array.isArray(d.dates) ? d.dates.filter(x => profile.sampleBirth || !x?.sample) : d.dates, x => ({
            ...x, title: str(x.title), calendar: choice(x.calendar, ['solar', 'lunar'], 'solar'), month: Number.isInteger(x.month) && x.month >= 1 && x.month <= 12 ? x.month : 1, day: Number.isInteger(x.day) && x.day >= 1 && x.day <= 31 ? x.day : 1, createdAt: when(x.createdAt)
        })),
    } as AppData;
}
export type ReadResult = {
    kind: 'empty' | 'fine';
    data: AppData;
    repaired: boolean;
} | {
    kind: 'unreadable';
    raw: string;
} | {
    kind: 'newer';
    raw: string;
};
export function classify(raw: string | null): ReadResult {
    if (raw === null)
        return {
            kind: 'empty', data: emptyData(), repaired: false
        };
    try {
        const d = JSON.parse(raw);
        if (!d || typeof d !== 'object' || Array.isArray(d))
            return {
                kind: 'unreadable', raw
            };
        if (typeof d.version === 'number' && d.version > 2)
            return {
                kind: 'newer', raw
            };
        if (d.version !== 1 && d.version !== 2)
            return {
                kind: 'unreadable', raw
            };
        const data = normalise(d);
        return {
            kind: 'fine', data, repaired: !same(data, d)
        };
    }
    catch {
        return {
            kind: 'unreadable', raw
        };
    }
}
/** Revert only this change's fields and memberships on top of later edits. */
function inverse(current: any, before: any, after: any): any {
    if (same(before, after))
        return current;
    if (Array.isArray(before) && Array.isArray(after) && Array.isArray(current)) {
        if ([...before, ...after, ...current].every(x => x && typeof x === 'object' && typeof x.id === 'string')) {
            const b = new Map(before.map(x => [x.id, x])), a = new Map(after.map(x => [x.id, x]));
            const out = current.filter(x => !(a.has(x.id) && !b.has(x.id) && same(x, a.get(x.id)))).map(x => b.has(x.id) && a.has(x.id) ? inverse(x, b.get(x.id), a.get(x.id)) : x);
            for (const x of before)
                if (!a.has(x.id) && !out.some(y => y.id === x.id))
                    out.splice(Math.min(before.indexOf(x), out.length), 0, clone(x));
            return out;
        }
        if ([...before, ...after, ...current].every(x => typeof x === 'string'))
            return [...current.filter(x => !(after.includes(x) && !before.includes(x))), ...before.filter(x => !after.includes(x) && !current.includes(x))];
    }
    if (before && after && current && !Array.isArray(before) && !Array.isArray(after) && [before, after, current].every(x => typeof x === 'object')) {
        const out = {
            ...current
        };
        for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
            if (key === 'rev')
                continue;
            const value = inverse(current[key], before[key], after[key]);
            if (value === undefined)
                delete out[key];
            else
                out[key] = value;
        }
        return out;
    }
    return same(current, after) ? clone(before) : current;
}
export function failure(why: Extract<Saved, {
    ok: false;
}>['why'], message?: string): Saved<never> {
    return {
        ok: false, why, message: message ?? {
            full: 'GURU cannot save because this browser is full; save a backup and free some space.', blocked: 'GURU cannot save in this browser; save a backup before you close it.', gone: 'This item was removed in another tab; copy your changes before closing this form.', limit: 'Finish or archive one of the three goals before adding another.', invalid: 'Check the details and try saving again.'
        }[why]
    };
}
export function rejectChange(why: Extract<Saved, {
    ok: false;
}>['why'], message?: string): never {
    throw failure(why, message);
}
function hash(text: string): string {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++)
        h = Math.imul(h ^ text.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
}
const writeWhy = (e: unknown): 'full' | 'blocked' => object(e).name === 'QuotaExceededError' || object(e).code === 22 || object(e).code === 1014 ? 'full' : 'blocked';
function browserStorage(): Storage | undefined {
    try {
        return globalThis.localStorage;
    }
    catch {
        return undefined;
    }
}
let copyNumber = 0;
export function createStore(storage: Storage | undefined = browserStorage()) {
    let state = emptyData(), lastText: string | null = null, pendingRaw: string | null = null;
    let health: StorageHealth = {
        write: storage ? 'ok' : 'blocked', read: 'ok', kept: 'unknown', bytes: 0, olderCopy: false
    };
    const listeners = new Set<() => void>(), healthListeners = new Set<() => void>();
    const notify = (set: Set<() => void>) => {
        for (const listener of set) {
            try {
                listener();
            }
            catch { /* A view error cannot turn a verified save into a failed save. */
            }
        }
    };
    const emit = () => {
        notify(listeners);
        notify(healthListeners);
    };
    const healthSet = (patch: Partial<StorageHealth>) => {
        health = {
            ...health, ...patch
        };
        notify(healthListeners);
    };
    const read = (key: string) => {
        if (!storage)
            throw new Error('Storage unavailable');
        return storage.getItem(key);
    };
    const verifiedWrite = (key: string, text: string) => {
        try {
            if (!storage) throw new Error('Storage unavailable');
            storage.setItem(key, text);
            if (storage.getItem(key) !== text) throw new Error('Storage did not keep this write');
        } catch (error) {
            healthSet({write: writeWhy(error)});
            throw error;
        }
    };
    const preserve = (raw: string, kind = 'recovery') => {
        const key = `guru.${kind}.${Date.now()}.${++copyNumber}`;
        verifiedWrite(key, raw);
        return key;
    };
    const older = () => {
        try {
            const raw = read(LEGACY_KEY), remembered = (state as Obj)._legacyHash;
            return !!raw && (!remembered || hash(raw) !== remembered);
        }
        catch {
            return health.olderCopy;
        }
    };
    function load() {
        try {
            lastText = read(DATA_KEY);
            const result = classify(lastText);
            if (result.kind === 'unreadable' || result.kind === 'newer') {
                healthSet({
                    read: result.kind, bytes: (lastText?.length ?? 0) * 2
                });
                return;
            }
            state = result.data;
            if (result.repaired)
                pendingRaw = lastText;
            if (result.kind === 'empty') {
                const raw = read(LEGACY_KEY);
                if (raw !== null) {
                    const legacy = classify(raw);
                    if (legacy.kind === 'unreadable' || legacy.kind === 'newer') {
                        pendingRaw = raw;
                        healthSet({
                            read: legacy.kind
                        });
                        return;
                    }
                    const moved = {
                        ...legacy.data, _legacyHash: hash(raw)
                    }, text = JSON.stringify(moved);
                    try {
                        verifiedWrite(DATA_KEY, text);
                        state = moved;
                        lastText = text;
                    }
                    catch (e) {
                        state = moved;
                        healthSet({
                            write: writeWhy(e)
                        });
                        return;
                    }
                }
            }
            healthSet({
                read: 'ok', bytes: (lastText?.length ?? 0) * 2, olderCopy: older()
            });
        }
        catch (e) {
            healthSet({
                write: writeWhy(e)
            });
        }
    }
    function commit<T = undefined>(change: (draft: AppData) => T, options: {
        undo?: boolean;
    } = {}): Saved<T extends void ? undefined : T> {
        if (health.read !== 'ok')
            return failure('invalid', 'Save the original file or restore a backup before making changes.');
        try {
            const raw = read(DATA_KEY);
            let base = state;
            if (raw !== lastText) {
                const latest = classify(raw);
                if (latest.kind === 'unreadable' || latest.kind === 'newer') {
                    healthSet({
                        read: latest.kind
                    });
                    return failure('invalid', 'Another tab saved a file this version cannot read; save the original file first.');
                }
                base = latest.data;
                if (latest.repaired)
                    pendingRaw = raw;
                state = base;
                lastText = raw;
            }
            const before = clone(base), draft = clone(base), value = change(draft) as T extends void ? undefined : T;
            for (const horizon of ['week', 'month', 'year', 'life']) {
                const count = draft.goals.filter(g => g.horizon === horizon && g.status === 'active').length;
                const previous = base.goals.filter(g => g.horizon === horizon && g.status === 'active').length;
                if (count > 3 && count > previous) rejectChange('limit');
            }
            draft.version = 2;
            draft.rev = base.rev + 1;
            if (pendingRaw !== null) {
                preserve(pendingRaw);
                pendingRaw = null;
            }
            const text = JSON.stringify(draft);
            verifiedWrite(DATA_KEY, text);
            state = draft;
            lastText = text;
            healthSet({
                write: 'ok', bytes: text.length * 2, olderCopy: older()
            });
            emit();
            let undone = false;
            return {
                ok: true, value, ...(options.undo === false ? {} : {
                    undo: (): Saved => {
                        if (undone)
                            return failure('invalid', 'This change has already been undone.');
                        const result = commit(next => {
                            const restored = inverse(next, before, draft);
                            for (const key of Object.keys(next))
                                if (!(key in restored))
                                    delete (next as Obj)[key];
                            Object.assign(next, restored);
                        }, {
                            undo: false
                        });
                        if (result.ok)
                            undone = true;
                        return result;
                    }
                })
            };
        }
        catch (e) {
            if (object(e).ok === false)
                return e as Saved<never>;
            const why = writeWhy(e);
            healthSet({
                write: why
            });
            emit();
            return failure(why);
        }
    }
    function refresh(key?: string | null) {
        if (key && key !== DATA_KEY && key !== LEGACY_KEY)
            return;
        try {
            const raw = read(DATA_KEY);
            if (raw !== lastText) {
                const latest = classify(raw);
                if (latest.kind === 'unreadable' || latest.kind === 'newer') {
                    healthSet({
                        read: latest.kind
                    });
                    return;
                }
                state = latest.data;
                lastText = raw;
                pendingRaw = latest.repaired ? raw : null;
                healthSet({
                    read: 'ok', bytes: (raw?.length ?? 0) * 2
                });
                emit();
            }
            healthSet({
                olderCopy: older()
            });
        }
        catch (e) {
            healthSet({
                write: writeWhy(e)
            });
        }
    }
    function recover(data: AppData): Saved {
        try {
            const raw = read(DATA_KEY) ?? read(LEGACY_KEY);
            if (raw !== null)
                preserve(raw);
            const previous = health.read;
            healthSet({
                read: 'ok'
            });
            lastText = read(DATA_KEY);
            pendingRaw = null;
            const result = commit(d => {
                Object.assign(d, clone(data));
            });
            if (!result.ok)
                healthSet({
                    read: previous
                });
            return result;
        }
        catch (e) {
            const why = writeWhy(e);
            healthSet({
                write: why
            });
            return failure(why);
        }
    }
    load();
    return {
        getData: () => state, getHealth: () => health, commit, refresh, recover, preserve,
        raw: () => {
            try {
                return read(DATA_KEY) ?? read(LEGACY_KEY);
            }
            catch {
                return null;
            }
        },
        legacyPreview: () => {
            try {
                const raw = read(LEGACY_KEY);
                return raw ? classify(raw) : null;
            }
            catch {
                return null;
            }
        },
        subscribe: (l: () => void) => {
            listeners.add(l);
            return () => {
                listeners.delete(l);
            };
        }, subscribeHealth: (l: () => void) => {
            healthListeners.add(l);
            return () => {
                healthListeners.delete(l);
            };
        }, setKept: (kept: StorageHealth['kept']) => healthSet({
            kept
        })
    };
}
const importedRaw = new WeakMap<AppData, string>();
const store = createStore();
export const getData = store.getData, commit = store.commit, getStorage = store.getHealth, rawData = store.raw, olderPreview = store.legacyPreview, preserveData = store.preserve, recoverData = store.recover;
export const startFresh = () => store.recover(emptyData());
export function setData(update: (d: AppData) => AppData): Saved {
    return commit(d => {
        Object.assign(d, update(d));
    });
}
export function replaceData(d: AppData): Saved {
    try {
        const original = importedRaw.get(d);
        if (original) preserveData(original, 'import');
        return commit(next => { Object.assign(next, normalise(d)); });
    } catch (e) { return failure(writeWhy(e)); }
}
export function useApp(): AppData {
    return useSyncExternalStore(store.subscribe, getData, getData);
}
export function useStorage(): StorageHealth {
    return useSyncExternalStore(store.subscribeHealth, getStorage, getStorage);
}
if (typeof window !== 'undefined')
    window.addEventListener('storage', e => store.refresh(e.key));
export async function keepStorage(): Promise<StorageHealth['kept']> {
    let kept: StorageHealth['kept'] = 'unknown';
    try {
        if (typeof navigator !== 'undefined' && navigator.storage?.persist)
            kept = await navigator.storage.persist() ? 'yes' : 'no';
    }
    catch { /* Browser made no promise. */
    }
    store.setKept(kept);
    return kept;
}
function readJson<T>(key: string, fallback: T): T {
    try {
        const raw = browserStorage()?.getItem(key);
        return raw ? JSON.parse(raw) as T : fallback;
    }
    catch {
        return fallback;
    }
}
function writeJson(key: string, value: unknown): void {
    try {
        browserStorage()?.setItem(key, JSON.stringify(value));
    }
    catch { /* Separate theme or invite state. */
    }
}
// ---------- beta gate ----------
export interface BetaState {
    unlocked: boolean;
    at?: string;
    onboarded?: boolean;
}
let beta: BetaState = readJson<BetaState>(BETA_KEY, {
    unlocked: false
});
const betaListeners = new Set<() => void>();
export function getBeta(): BetaState {
    return beta;
}
export function setBeta(b: BetaState): void {
    beta = b;
    writeJson(BETA_KEY, b);
    betaListeners.forEach(l => l());
}
export function useBeta(): BetaState {
    return useSyncExternalStore(l => {
        betaListeners.add(l);
        return () => {
            betaListeners.delete(l);
        };
    }, getBeta, getBeta);
}
export function signOut(): Saved {
    const result = replaceData(emptyData());
    if (result.ok) {
        try {
            browserStorage()?.removeItem(BETA_KEY);
        }
        catch {
            return failure('blocked');
        }
        ;
        setBeta({
            unlocked: false
        });
    }
    return result;
}
// ---------- theme ----------

let theme: Theme = readJson<Theme>(THEME_KEY, 'light') === 'dark' ? 'dark' : 'light'
const themeListeners = new Set<() => void>()

export function applyTheme(t: Theme): void {
  document.documentElement.setAttribute('data-theme', t)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'dark' ? '#0b0b0b' : '#f1f1ee')
}

export function setTheme(t: Theme): void {
  theme = t
  writeJson(THEME_KEY, t)
  applyTheme(t)
  themeListeners.forEach((l) => l())
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (l) => {
      themeListeners.add(l)
      return () => themeListeners.delete(l)
    },
    () => theme,
    () => theme,
  )
}


export function exportJson(): string {
    const settings = {
        ...getData().settings, ai: undefined, serverToken: undefined
    };
    return JSON.stringify({
        app: 'guru', exported: new Date().toISOString(), data: {
            ...getData(), settings
        }, drafts: openDrafts()
    }, null, 2);
}
/** Preview only; confirmation goes through restoreBackup or replaceData. */
export function importJson(text: string): AppData {
    let j: any;
    try {
        j = JSON.parse(text);
    }
    catch {
        throw new Error('This file cannot be read; choose a GURU backup.');
    }
    const d = j && typeof j === 'object' && 'data' in j ? j.data : j;
    if (!d || typeof d !== 'object' || !('profile' in d))
        throw new Error('Choose a GURU backup to restore.');
    if (d.version > 2)
        throw new Error('This backup needs a newer GURU; update the app before restoring it.');
    const n = normalise(d);
    n.settings = {
        ...n.settings, ai: getData().settings.ai, serverToken: getData().settings.serverToken
    };
    importedRaw.set(n, text);
    return n;
}
export interface BackupPreview {
    data: AppData;
    drafts?: ReturnType<typeof openDrafts>;
}
export function previewBackup(text: string): BackupPreview {
    const j = JSON.parse(text);
    return {
        data: importJson(text), drafts: j.drafts
    };
}
export function restoreBackup(preview: BackupPreview | AppData): Saved {
    try {
        const data = 'data' in preview ? preview.data : preview;
        preserveData(JSON.stringify({
            data: getData(), drafts: openDrafts()
        }), 'backup');
        const result = getStorage().read === 'ok' ? replaceData(data) : recoverData(data);
        if (result.ok && 'data' in preview && preview.drafts) {
      const before = new Map(openDrafts().map(x => [x.key, x.value]));
      restoreDrafts(preview.drafts);
      const after = new Map(openDrafts().map(x => [x.key, x.value]));
      const undo = result.undo;
      result.undo = () => {
        const saved = undo?.() ?? failure('invalid');
        if (saved.ok) {
          const current = new Map(openDrafts().map(x => [x.key, x.value]));
          for (const [key, value] of after) {
            if (same(before.get(key), value) || !same(current.get(key), value)) continue;
            if (before.has(key)) restoreDrafts([{key, value: before.get(key)}]);
            else dropDraft(key);
          }
        }
        return saved;
      };
    }
    return result;
    }
    catch (e) {
        return failure(writeWhy(e));
    }
}
