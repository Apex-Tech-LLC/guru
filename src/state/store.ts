import { expendableCopies, keptCopies } from './copies';
import { deviceWord } from '../lib/device';
import { inVietnam } from '../engine/places';
// All user data goes through a synchronous, verified commit.
import { useSyncExternalStore } from 'react';
import type { AppData, Settings } from '../types';
import { SAMPLE_BIRTH } from '../engine/sample';
import { openDrafts, restoreDrafts, forgetDrafts, writeDraft } from './drafts';
export const DATA_KEY = 'guru.data.v2';
export const LEGACY_KEY = 'guru.data.v1';
const BETA_KEY = 'guru.beta';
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
/** A date-time must contain a real calendar day, not a day Date.parse silently rolls forward. */
export function validMoment(value: unknown): value is string {
    if (typeof value !== 'string') return false;
    const parts = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d+)?)?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
    if (!parts || !validDay(parts[1]) || !Number.isFinite(Date.parse(value))) return false;
    if (parts[5] && parts[5] !== 'Z') {
        const [hour, minute] = parts[5].slice(1).split(':').map(Number);
        if (minute > 59 || hour + minute / 60 > 14) return false;
    }
    return true;
}
/** '09:00', an hour of the day as it is saved. */
export const validHour = (value: unknown): value is string => typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
function deviceZone(): string {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}
function validateData(data: AppData): void {
    const invalid = () => rejectChange('invalid', 'Check the numbers, dates and places before saving.');
    const finite = (value: unknown, path = new Set<object>()): void => {
        if ((typeof value === 'number' && !Number.isFinite(value)) || ['bigint','function','symbol'].includes(typeof value)) invalid();
        if (value && typeof value === 'object') {
            if (path.has(value)) invalid();
            path.add(value); for (const child of Object.values(value)) finite(child, path); path.delete(value);
        }
    };
    const date = (value: unknown) => { if (value !== undefined && !validDay(value)) invalid(); };
    const moment = (value: unknown) => { if (value !== undefined && !validMoment(value)) invalid(); };
    const location = (value: unknown) => { if (value !== undefined && (!place(value) || (object(value).tz !== undefined && typeof object(value).tz !== 'string'))) invalid(); };
    const born = (value: unknown) => {
        if (value === undefined) return;
        const b = object(value); date(b.date); location(b.place);
        if (b.monthDay !== undefined && !validDay(`2000-${b.monthDay}`)) invalid();
        if (b.time !== undefined && !validHour(b.time)) invalid();
        if (b.utcOffset !== undefined && (typeof b.utcOffset !== 'number' || !Number.isFinite(b.utcOffset) || Math.abs(b.utcOffset) > 14)) invalid();
    };
    const written = (owner: { notes: AppData['notes']; followUps: AppData['reminders'] }) => {
        for (const n of owner.notes) moment(n.at);
        for (const f of owner.followUps) { date(f.due); moment(f.createdAt); moment(f.doneAt); if (f.at !== undefined && !validHour(f.at)) invalid(); }
    };
    if(data.version!==2||!data.profile||typeof data.profile.name!=='string')invalid();
    finite(data); born(data.profile.birth); location(data.profile.currentPlace); date(data.profile.paperBirthDate);
    written({ notes: data.notes, followUps: data.reminders });
    for (const p of data.people) {
        if (typeof p.name !== 'string' || !p.name.trim()) invalid();
        born(p.birth); location(p.lives); moment(p.createdAt); moment(p.lastContact); date(p.quietUntil);
        written(p);
    }
    for (const m of data.meetings) {
        if (!validMoment(m.start) || typeof m.minutes !== 'number' || !Number.isFinite(m.minutes) || m.minutes <= 0 || !Number.isFinite(new Date(Date.parse(m.start) + m.minutes * 60000).getTime())) invalid();
        moment(m.debriefAt); if (m.source?.seen) moment(m.source.seen.start);
    }
    for (const g of data.goals) { date(g.target_date); moment(g.createdAt); moment(g.doneAt); for (const tick of g.ticks ?? []) date(tick); }
    for (const p of data.pulses) { date(p.date); moment(p.at); }
    for (const r of data.reviews) moment(r.at);
    for (const c of data.chat) moment(c.at);
    for (const i of data.inbox) moment(i.at);
    for (const d of data.dates) {
        if (!Number.isInteger(d.month) || d.month < 1 || d.month > 12 || !Number.isInteger(d.day) || d.day < 1 || d.day > (d.calendar === 'lunar' ? 30 : new Date(2000,d.month,0).getDate())) invalid();
        moment(d.createdAt);
    }
}
export function emptyData(): AppData {
    return {
        version: 2, rev: 0, profile: {
            name: ''
        },
        settings: {
            readingStyle: 'plain', tradition: 'western', clock: 'auto', waking: [7, 22], workdays: [1, 2, 3, 4, 5], workHours: [9, 17], lunar: false, calendarApp: 'ask', remindBefore: 30, morning: {
                on: false, kinds: ['brief', 'prep', 'birthday', 'follow-up', 'date']
            }, seen: {}
        },
        people: [], meetings: [], goals: [], reviews: [], pulses: [], inbox: [], chat: [], dates: [], notes: [], reminders: []
    };
}
function span(v: unknown, fallback: [
    number,
    number
]): [
    number,
    number
] {
    return Array.isArray(v) && v.length === 2 && v.every(x => typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= 24 && Math.abs(x * 60 - Math.round(x * 60)) < 1e-7) && v[0] < 24 && v[0] !== v[1] ? [v[0], v[1]] : fallback;
}
function place(v: unknown) {
    const p = object(v);
    let tz = typeof p.tz === 'string' ? p.tz : undefined;
    if (tz) {
        try { new Intl.DateTimeFormat('en', { timeZone: tz }); }
        catch { tz = undefined; }
    }
    return typeof p.name === 'string' && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 && Number.isFinite(p.lon) && Math.abs(p.lon) <= 180 ? {
        ...p, tz
    } : undefined;
}
function birth(v: unknown, migration: boolean): any {
    if (!v || typeof v !== 'object')
        return undefined;
    const b = object(v), p = place(b.place);
    let zone = typeof b.zone === 'string' ? b.zone : undefined;
    if (migration && !p && !zone && b.utcOffset === undefined) {
        try {
            zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        }
        catch {
            zone = 'UTC';
        }
    }
    return {
        ...b, date: validDay(b.date) ? b.date : undefined, time: validHour(b.time) ? b.time : undefined,
        dateTier: choice(b.dateTier, ['verified', 'estimated', 'not_public'], 'not_public'), timeTier: choice(b.timeTier, ['verified', 'estimated', 'not_public'], 'not_public'), placeTier: choice(b.placeTier, ['verified', 'estimated', 'not_public'], 'not_public'), place: p, zone, monthDay: typeof b.monthDay === 'string' && validDay(`2000-${b.monthDay}`) ? b.monthDay : undefined,
        utcOffset: typeof b.utcOffset === 'number' && Number.isFinite(b.utcOffset) && Math.abs(b.utcOffset) <= 14 ? b.utcOffset : undefined
    };
}
/** Field-by-field repair. Keep unknown fields and preserve original text before writing repairs. */
export function normalise(value: unknown): AppData {
    const d = object(value), e = emptyData(), p = object(d.profile), s = object(d.settings), migration = d.version === 1;
    const rows = (value: unknown, fix: (row: Obj) => Obj): any[] => {
        if (!Array.isArray(value)) return [];
        const records = value.filter(x => x && typeof x === 'object' && !Array.isArray(x));
        const reserved = new Set(records.map(x => x.id).filter(x => typeof x === 'string' && x)), used = new Set<string>();
        return records.map((record, index) => {
            let id = record.id;
            if (typeof id !== 'string' || !id || used.has(id)) {
                const base = `recovered-${index}`; id = base; let suffix = 1;
                while (used.has(id) || reserved.has(id)) id = `${base}-${suffix++}`;
            }
            used.add(id); return fix({...record, id});
        });
    };
    const when = (v: unknown) => validMoment(v) ? v : '1970-01-01T00:00:00.000Z';
    const note = (n: Obj) => ({ ...n, text: str(n.text), at: when(n.at) });
    const followUp = (f: Obj) => ({
        ...f, text: str(f.text), due: validDay(f.due) ? f.due : undefined, at: validDay(f.due) && validHour(f.at) ? f.at : undefined, doneAt: validMoment(f.doneAt) ? f.doneAt : undefined, createdAt: when(f.createdAt)
    });
    const profile = {
        ...p, chapters: p.chapters === undefined ? undefined : Object.fromEntries(Object.entries(object(p.chapters)).filter(([key, value]) => /^(?:0|7|14|21|28|35|42|49|56|63|70|77|84)$/.test(key) && typeof value === 'string' && value.trim())), name: str(p.name), birth: birth(p.birth, migration), currentPlace: place(p.currentPlace), paperBirthDate: validDay(p.paperBirthDate) ? p.paperBirthDate : undefined, sampleBirth: typeof p.sampleBirth === 'boolean' ? p.sampleBirth && p.birth?.date === SAMPLE_BIRTH.date : undefined
    }, morning = object(s.morning);
    const settings: Settings = {
        ...e.settings, ...s, readingStyle: choice(s.readingStyle, ['plain', 'astro'], 'plain'), tradition: choice(s.tradition, ['western', 'tuvi', 'bazi', 'combined'], 'western'),
        clock: choice(s.clock, ['auto', '12', '24'], 'auto'), waking: span(s.waking, [7, 22]), workHours: span(s.workHours, [9, 17]),
        workdays: Array.isArray(s.workdays) ? [...new Set<number>(s.workdays.filter((x: unknown) => Number.isInteger(x) && Number(x) >= 0 && Number(x) <= 6))] : e.settings.workdays,
        lunar: typeof s.lunar === 'boolean' ? s.lunar : inVietnam(profile.birth?.place),
        calendarApp: choice(s.calendarApp, ['ask', 'google', 'file'], 'ask'), remindBefore: Number.isFinite(s.remindBefore) && s.remindBefore >= 0 ? s.remindBefore : 30,
        morning: {
            ...morning, on: morning.on === true, kinds: Array.isArray(morning.kinds) ? morning.kinds.filter((k: any) => ['brief', 'window', 'prep', 'birthday', 'follow-up', 'date'].includes(k)) : e.settings.morning.kinds
        }, seen: Object.fromEntries(Object.entries(object(s.seen)).filter(([, v]) => typeof v === 'string')),
        backup: validMoment(object(s.backup).at) && Number.isSafeInteger(object(s.backup).rev) ? s.backup : undefined
    };
    return {
        ...d, version: 2, rev: Number.isSafeInteger(d.rev) && d.rev >= 0 ? d.rev : 0, profile, settings,
        people: rows(d.people, x => ({
            ...x, name: str(x.name).trim() ? str(x.name) : 'Someone', role: choice(x.role, ['boss', 'coworker', 'report', 'co-founder', 'client', 'investor', 'partner', 'dating', 'friend', 'family', 'other'], 'other'), circle: choice(x.circle, ['inner', 'active', 'everyone'], 'everyone'), birth: birth(x.birth, migration), lives: place(x.lives), lastContact: validMoment(x.lastContact) ? x.lastContact : undefined, quietUntil: validDay(x.quietUntil) ? x.quietUntil : undefined, manual: strings(x.manual), notes: rows(x.notes, note), followUps: rows(x.followUps, followUp), createdAt: when(x.createdAt)
        })),
        notes: rows(d.notes, note), reminders: rows(d.reminders, followUp),
        meetings: rows(d.meetings, x => ({
            ...x, title: str(x.title), start: when(x.start), minutes: Number.isFinite(x.minutes) && x.minutes > 0 && Number.isFinite(new Date(Date.parse(when(x.start)) + x.minutes * 60000).getTime()) ? x.minutes : 30, attendeeIds: strings(x.attendeeIds), debriefAt: validMoment(x.debriefAt) ? x.debriefAt : undefined, source: x.source?.seen ? {...x.source,seen:{...x.source.seen,start:when(x.source.seen.start)}} : x.source
        })),
        goals: rows(Array.isArray(d.goals) ? d.goals.filter(x => profile.sampleBirth || !x?.sample) : d.goals, x => ({
            ...x, title: str(x.title), horizon: choice(x.horizon, ['week', 'month', 'year', 'life'], 'week'), status: choice(x.status, ['active', 'done', 'archived'], 'active'), createdAt: when(x.createdAt), doneAt: validMoment(x.doneAt) ? x.doneAt : undefined, target_date: validDay(x.target_date) ? x.target_date : undefined, ticks: strings(x.ticks).filter(validDay), perWeek: Number.isInteger(x.perWeek) && x.perWeek >= 1 && x.perWeek <= 7 ? x.perWeek : undefined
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
            ...x, title: str(x.title), calendar: choice(x.calendar, ['solar', 'lunar'], 'solar'), month: Number.isInteger(x.month) && x.month >= 1 && x.month <= 12 ? x.month : 1, day: Number.isInteger(x.day) && x.day >= 1 ? Math.min(x.day, x.calendar === 'lunar' ? 30 : new Date(2000,Number.isInteger(x.month) && x.month >= 1 && x.month <= 12 ? x.month : 1,0).getDate()) : 1, createdAt: when(x.createdAt)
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
    if (raw === null || raw === '')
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
    let state = emptyData(), lastText: string | null = null, pendingRaw: string | null = null, savedOriginal: string | null = null;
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
    const verifiedWrite = (key: string, text: string, reclaim = true) => {
        try {
            if (!storage) throw new Error('Storage unavailable');
            const previous = storage.getItem(key);
            const removed = new Map<string,string>();
            try {
                try { storage.setItem(key, text); }
                catch (error) {
                    if (!reclaim || writeWhy(error) !== 'full') throw error;
                    const readable = (raw: string) => {
                        try {
                            const value = JSON.parse(raw);
                            const candidate = value && typeof value === 'object' && !('version' in value) ? value.data ?? value : value;
                            const result = classify(JSON.stringify(candidate));
                            return result.kind === 'fine';
                        } catch { return false; }
                    };
                    let written = false;
                    for (const copy of expendableCopies(storage, readable)) {
                        if (copy.key === key) continue;
                        const raw = storage.getItem(copy.key);
                        if (raw === null) continue;
                        removed.set(copy.key, raw);
                        storage.removeItem(copy.key);
                        try { storage.setItem(key, text); written = true; break; }
                        catch (next) { if (writeWhy(next) !== 'full') throw next; }
                    }
                    if (!written) throw error;
                }
                const saved = storage.getItem(key);
                if (saved !== text) throw new Error('Storage did not keep this write');
                return saved;
            } catch (error) {
                try {
                    if (storage.getItem(key) !== previous) {
                        if (previous === null) storage.removeItem(key);
                        else storage.setItem(key, previous);
                    }
                } catch { /* Saved memory and recovery text remain available if storage also blocks rollback. */ }
                for (const [copyKey, raw] of removed) {
                    try { storage.setItem(copyKey, raw); } catch { /* A browser that blocks storage can also block rollback. */ }
                }
                throw error;
            }
        } catch (error) {
            healthSet({write: writeWhy(error)});
            throw error;
        }
    };
    const preserve = (raw: string, kind = 'recovery') => {
        const existing = keptCopies(storage).find(copy => read(copy.key) === raw);
        if (existing) return existing.key;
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
                if (raw !== null && raw !== '') {
                    const legacy = classify(raw);
                    if (legacy.kind === 'unreadable' || legacy.kind === 'newer') {
                        pendingRaw = raw;
                        healthSet({
                            read: legacy.kind, bytes:raw.length*2
                        });
                        return;
                    }
                    const moved = {
                        ...legacy.data, _legacyHash: hash(raw)
                    }, text = JSON.stringify(moved);
                    try {
                        state = JSON.parse(verifiedWrite(DATA_KEY, text)) as AppData;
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
                        read: latest.kind, bytes:(raw?.length ?? 0)*2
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
            validateData(draft);
            const prepared = clone(draft);
            const previousBirths = new Map(base.people.map(p => [p.id, p.birth]));
            const births = [
                { before: base.profile.birth, after: prepared.profile.birth },
                ...prepared.people.map(p => ({ before: previousBirths.get(p.id), after: p.birth })),
            ];
            for (const { before, after } of births) {
                if (after?.date && !after.place && after.utcOffset === undefined && !after.zone && !same(before, after)) after.zone = deviceZone();
            }
            if (same(base, prepared)) { emit(); return {ok: true, value}; }
            for (const horizon of ['week', 'month', 'year', 'life']) {
                const count = prepared.goals.filter(g => g.horizon === horizon && g.status === 'active').length;
                const previous = base.goals.filter(g => g.horizon === horizon && g.status === 'active').length;
                if (count > 3 && count > previous) rejectChange('limit');
            }
            prepared.version = 2;
            prepared.rev = base.rev + 1;
            if (pendingRaw !== null) {
                preserve(pendingRaw);
                pendingRaw = null;
            }
            const text = JSON.stringify(prepared);
            const saved = JSON.parse(verifiedWrite(DATA_KEY, text)) as AppData;
            state = saved;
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
                            const restored = inverse(next, before, saved);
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
                        read: latest.kind, bytes:(raw?.length ?? 0)*2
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
    function recover(data: AppData, afterWrite?: () => Saved, exported?: string): Saved {
        const before = clone(state), previousHealth = health, previousPending = pendingRaw;
        let made: string | undefined, wrote = false, previousRaw: string | null = null;
        try {
            validateData(data);
            previousRaw = read(DATA_KEY);
            const raw = previousRaw || read(LEGACY_KEY);
            if (raw !== null && raw !== '') {
                const existing = keptCopies(storage).find(copy => read(copy.key) === raw);
                try { const key = preserve(raw); if (!existing) made = key; }
                catch (error) {
                    if (writeWhy(error) !== 'full' || raw !== savedOriginal) {
                        if (writeWhy(error) === 'full' && health.read !== 'ok')
                            return failure('full', `This ${typeof navigator === 'undefined' ? 'phone' : deviceWord()} is out of space. Save the original file first, then start fresh.`);
                        throw error;
                    }
                }
            }
            const prepared = clone(data), rev = Math.max(state.rev, prepared.rev) + 1;
            markBackup(prepared, exported, rev);
            prepared.rev = rev;
            const text = JSON.stringify(prepared);
            verifiedWrite(DATA_KEY, text); wrote = true;
            const staged = afterWrite?.();
            if (staged && !staged.ok) throw staged;
            state = prepared; lastText = text; pendingRaw = null; savedOriginal = null;
            healthSet({read:'ok', write:'ok', bytes:text.length * 2, olderCopy:older()}); emit();
            let undone = false;
            return {ok:true,value:undefined,undo:()=>{
                if (undone) return failure('invalid', 'This change has already been undone.');
                const result = commit(next => {
                    const restored = inverse(next, before, prepared);
                    for (const key of Object.keys(next)) if (!(key in restored)) delete (next as Obj)[key];
                    Object.assign(next, restored);
                }, {undo:false});
                if (result.ok) undone = true;
                return result;
            }};
        } catch (error) {
            if (wrote) {
                try {
                    if (previousRaw === null) storage!.removeItem(DATA_KEY);
                    else verifiedWrite(DATA_KEY, previousRaw);
                } catch { /* The original is still in its copy or in the file that was saved first. */ }
            }
            if (made) { try { storage?.removeItem(made); } catch { /* Retain the original if removal is blocked. */ } }
            pendingRaw = previousPending;
            if (object(error).ok === false) {
                const result = error as Extract<Saved, {ok:false}>;
                if (result.why === 'full' || result.why === 'blocked') healthSet({...previousHealth,write:result.why});
                return result;
            }
            const why = writeWhy(error);
            healthSet({...previousHealth,write:why}); emit();
            return failure(why);
        }
    }
    /** A visible page with a failed save checks once on return, without rewriting personal data. */
    function probe(): void {
        if (health.write === 'ok') return;
        const key = 'guru.write-probe';
        try {
            verifiedWrite(key, '1', false);
            storage!.removeItem(key);
            if (read(key) !== null) throw new Error('Storage did not remove the probe');
            healthSet({write:'ok'});
        } catch (error) { healthSet({write:writeWhy(error)}); }
    }
    /** Erasing bypasses repair writes and recovery gates; it verifies the actual remaining key list. */
    function erase(accepted: boolean): Saved {
        refresh();
        const before = clone(state), previousPending = pendingRaw, previousHealth = health;
        const snapshot = new Map<string,string|null>();
        pendingRaw = null;
        const empty = emptyData(), emptyText = JSON.stringify(empty), invite = JSON.stringify({unlocked:accepted});
        const keys = (): string[] => {
            const result:string[]=[];
            if(!storage)throw new Error('Storage unavailable');
            for(let i=0;i<storage.length;i++){const key=storage.key(i);if(key?.startsWith('guru.'))result.push(key);}
            return result;
        };
        const isEmptyMain = (raw:string|null):boolean => {
            if(raw===null||raw==='')return true;
            const ordered=(value:any):any=>Array.isArray(value)?value.map(ordered):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([key,v])=>[key,ordered(v)])):value;
            try{
                const saved=JSON.parse(raw);
                return Number.isSafeInteger(saved.rev)&&saved.rev>=0&&Object.keys(saved).every(key=>key in empty)
                    &&Object.keys(empty).every(key=>key==='rev'||same(ordered(saved[key]),ordered((empty as Obj)[key])));
            }catch{return false;}
        };
        const eraseKey = (key:string, tombstone:string) => {
            try{storage!.removeItem(key);}catch{ /* Some browsers block removal but allow overwriting. */ }
            if(read(key)===null)return;
            if(key===DATA_KEY&&isEmptyMain(read(key)))return;
            if(read(key)!==tombstone)verifiedWrite(key,tombstone);
            try{storage!.removeItem(key);}catch{ /* An empty, verified tombstone contains no personal data. */ }
            const remains=read(key);if(remains!==null&&remains!==tombstone)throw new Error('Personal text remains');
        };
        const rollback = () => {
            for(const [key,raw]of snapshot){
                if(read(key)===raw)continue;
                if(raw===null){try{storage!.removeItem(key);}catch{ /* Empty tombstones are harmless. */ }}
                else verifiedWrite(key,raw);
            }
        };
        try{
            for(const key of keys())snapshot.set(key,read(key));
            if(!snapshot.has(DATA_KEY))snapshot.set(DATA_KEY,null);
            if(!snapshot.has(BETA_KEY))snapshot.set(BETA_KEY,null);
            for(const key of snapshot.keys())if(key!==DATA_KEY&&key!==BETA_KEY)eraseKey(key,'');
            if(read(BETA_KEY)!==invite)verifiedWrite(BETA_KEY,invite);
            eraseKey(DATA_KEY,emptyText);
            for(const key of keys()){
                const raw=read(key);
                if(key===BETA_KEY){if(raw!==invite)throw new Error('Invite was not kept');}
                else if(key===DATA_KEY){if(!isEmptyMain(raw))throw new Error('Saved data remains');}
                else if(raw!=='')throw new Error('Personal text remains');
            }
            lastText=read(DATA_KEY);state=lastText?JSON.parse(lastText) as AppData:empty;
            healthSet({read:'ok',write:'ok',bytes:(lastText?.length??0)*2,olderCopy:false});emit();
            let undone=false;
            return {ok:true,value:undefined,undo:()=>{
                if(undone)return failure('invalid','This change has already been undone.');
                const result=commit(next=>{Object.assign(next,inverse(next,before,empty));},{undo:false});
                if(!result.ok)return result;
                try{
                    for(const [key,raw]of snapshot){
                        if(key===DATA_KEY||key===BETA_KEY||raw===null)continue;
                        const current=read(key);if(current===null||current==='')verifiedWrite(key,raw);
                    }
                    undone=true;return result;
                }catch(error){return failure(writeWhy(error));}
            }};
        }catch(error){
            try{rollback();}catch{ /* The prior data and raw text are retained in memory for recovery. */ }
            pendingRaw=previousPending;healthSet({...previousHealth,write:writeWhy(error)});emit();return failure(writeWhy(error));
        }
    }
    load();
    return {
        getData: () => state, getHealth: () => health, commit, refresh, recover, preserve, erase, probe,
        originalSaved: (raw: string) => { savedOriginal = raw; },
        raw: () => {
            try {
                return read(DATA_KEY) || read(LEGACY_KEY);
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
        }, setWrite: (write: StorageHealth['write']) => healthSet({write}), setKept: (kept: StorageHealth['kept']) => healthSet({
            kept
        })
    };
}
const importedRaw = new WeakMap<AppData, string>();
const store = createStore();
export const subscribeData = store.subscribe, subscribeStorage = store.subscribeHealth;
export const getData = store.getData, commit = store.commit, getStorage = store.getHealth, rawData = store.raw, olderPreview = store.legacyPreview, preserveData = store.preserve, recoverData = store.recover;
export const retryStorage = store.probe, rememberOriginalSaved = store.originalSaved;
export const startFresh = () => store.recover(emptyData());
export function setData(update: (d: AppData) => AppData): Saved {
    return commit(d => {
        Object.assign(d, update(d));
    });
}
/** What comes back from a file is the newest backup, and nothing has changed since. A file without a date keeps its distance to the backup before it. */
function markBackup(data: AppData, exported: string | undefined, rev: number) {
    const held = data.settings.backup;
    if (exported) data.settings.backup = { at: exported, rev };
    else if (held) held.rev = rev - Math.max(0, data.rev - held.rev);
}
export function replaceData(d: AppData, exported?: string): Saved {
    try {
        validateData(d);
        const original = importedRaw.get(d);
        if (original) preserveData(original, 'import');
        return commit(next => {
            const rev = next.rev + 1;
            Object.assign(next, normalise(d));
            markBackup(next, exported, rev);
        });
    } catch (e) { return object(e).ok===false?e as Saved:failure(writeWhy(e)); }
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
    catch { /* The invite state is separate from user data. */
    }
}
// ---------- beta gate ----------
export interface BetaState {
    unlocked: boolean;
    at?: string;
    onboarded?: boolean;
    /** The invite code, kept to show it again when GURU moves to the home screen. */
    code?: string;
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
export function eraseData(): Saved {
    const drafts = openDrafts(), entered = beta, result = store.erase(beta.unlocked);
    if (!result.ok) return result;
    forgetDrafts(); beta = {unlocked: beta.unlocked}; betaListeners.forEach(l=>l());
    const undo = result.undo;
    return {...result,undo:()=>{
        const existing=new Set(openDrafts().map(d=>d.key)), restored=undo?.()??failure('invalid');
        if(!restored.ok)return restored;
        setBeta(entered);
        const restoredDrafts=restoreDrafts(drafts.filter(d=>!existing.has(d.key)));
        return restoredDrafts.ok?restored:restoredDrafts;
    }};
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
    /** When the file was made, if it says so. */
    exported?: string;
}
export function previewBackup(text: string): BackupPreview {
    // First: it says in plain words what is wrong with a file that is no backup.
    const data = importJson(text), file = JSON.parse(text);
    return {
        data, drafts: file.drafts, exported: validMoment(file.exported) ? file.exported : undefined
    };
}
export function restoreBackup(preview: BackupPreview | AppData): Saved {
    const data = 'data' in preview ? preview.data : preview;
    try{validateData(data);}catch(error){return object(error).ok===false?error as Saved:failure('invalid');}
    const beforeDrafts = openDrafts();
    const recovering = getStorage().read !== 'ok', incoming = 'data' in preview ? preview.drafts ?? [] : [], exported = 'data' in preview ? preview.exported : undefined;
    let staged: Saved = recovering ? {ok:true,value:undefined} : restoreDrafts(incoming);
    const report = (saved: Saved): Saved => {if(!saved.ok && (saved.why==='full'||saved.why==='blocked'))store.setWrite(saved.why);return saved;};
    if (!staged.ok) return report(staged);
    const rollBackDrafts=()=>{const rolled=staged.ok ? staged.undo?.() : undefined;if(rolled&&!rolled.ok){forgetDrafts();for(const draft of beforeDrafts)writeDraft(draft.key,draft.value);}};
    try {
        if (getStorage().read === 'ok') preserveData(JSON.stringify({data:getData(),drafts:beforeDrafts}), 'backup');
        const result = recovering ? recoverData(data, () => {staged=restoreDrafts(incoming);return staged;}, exported) : replaceData(data, exported);
        if (!result.ok) {rollBackDrafts();return result;}
        const undo = result.undo;
        return {...result,undo:()=>{
            const previous = openDrafts(), restoredDrafts = (staged.ok ? staged.undo?.() : undefined) ?? {ok:true,value:undefined} as Saved;
            if(!restoredDrafts.ok)return report(restoredDrafts);
            const restored = undo?.() ?? {ok:true,value:undefined} as Saved;
            if(!restored.ok)restoreDrafts(previous);
            return restored;
        }};
    } catch(error) {rollBackDrafts();return report(failure(writeWhy(error)));}
}
