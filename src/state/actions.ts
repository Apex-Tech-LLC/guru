// Changes take an id and the fields a form actually changed.
import type { AppData, Goal, Horizon, Meeting, Person, PulseRating, Pulse, Review, Settings, Profile, ChatCard, FollowUp, Note, KeepDate, Role } from '../types';
import { uid } from '../engine/dates';
import { canAddGoal } from '../engine/goals';
import { coachReply, makeMessage } from '../engine/guruCoach';
import { refreshInbox } from '../engine/inbox';
import { SAMPLE_BIRTH, sampleMeetings, samplePeople, sampleExtras } from '../engine/sample';
import { askAi } from '../services/aiProvider';
import { commit, failure, rejectChange, getData, setData, normalise, validDay, emptyData, replaceData, setBeta, getBeta, type Saved } from './store';
import { clearDrafts, openDrafts, restoreDrafts, writeDraft, dropDraft } from './drafts';
export { restoreBackup } from './store';
const nowIso = () => new Date().toISOString();
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function patchFields<T extends object>(base: T, patch: Partial<T>): T {
    const out = {
        ...base
    };
    for (const key of Object.keys(patch) as (keyof T)[]) {
        const b = base[key], v = patch[key];
        out[key] = v && b && typeof v === 'object' && typeof b === 'object' && !Array.isArray(v) ? patchFields(b as object, v as object) as T[keyof T] : v as T[keyof T];
    }
    return out;
}
function changed<T extends object>(before: T | undefined, after: T): Partial<T> {
    return Object.fromEntries(Object.entries(after).filter(([k, v]) => !before || !equal(before[k as keyof T], v))) as Partial<T>;
}
function find<T extends {
    id: string;
}>(items: T[], id: string): T {
    const item = items.find(x => x.id === id);
    if (!item)
        rejectChange('gone');
    return item;
}
function text(value: string): string {
    if (typeof value !== 'string' || !value.trim())
        rejectChange('invalid', 'Write a few words before saving.');
    return value.trim();
}
function day(value: string | undefined): void {
    if (value !== undefined && !validDay(value))
        rejectChange('invalid', 'Enter a real date and try saving again.');
}
function checkBirth(birth: Person['birth']): void {
    if (!birth) return;
    day(birth.date);
    if (birth.monthDay !== undefined && !validDay(`2000-${birth.monthDay}`)) rejectChange('invalid', 'Enter a real day and month before saving.');
    if (birth.time !== undefined && !/^([01]\d|2[0-3]):[0-5]\d$/.test(birth.time)) rejectChange('invalid', 'Enter a real birth time before saving.');
}
function targetPerson(d: AppData, id: string): Person {
    return find(d.people, id);
}
function cleanSample(d: AppData): void {
    if (d.profile.sampleBirth && d.profile.birth?.date !== SAMPLE_BIRTH.date)
        d.profile.sampleBirth = false;
    if (!d.profile.sampleBirth) {
        d.goals = d.goals.filter(x => !x.sample);
        d.pulses = d.pulses.filter(x => !x.sample);
        d.dates = d.dates.filter(x => !x.sample);
    }
}
export function go(hash: string): void {
    if (location.hash !== hash)
        location.hash = hash;
}
export function updateProfile(patch: Partial<Profile>): Saved {
    return commit(d => {
        checkBirth(patch.birth);
        const firstBirth = !d.profile.birth;
        d.profile = patchFields(d.profile, patch);
        if (firstBirth && patch.birth) d.settings.lunar = normalise({profile: d.profile}).settings.lunar;
        cleanSample(d);
    });
}
export function updateSettings(patch: Partial<Settings>): Saved {
    return commit(d => {
        const settings = patchFields(d.settings, patch);
        const fixed = normalise({
            ...d, settings
        }).settings;
        if (!equal(settings, fixed))
            rejectChange('invalid', 'Check the hours and settings before saving.');
        d.settings = settings;
    });
}
export function syncInbox(now = new Date()): Saved {
    return commit(d => {
        const add = refreshInbox(d, now);
        d.inbox = [...add, ...d.inbox];
    });
}
export function markAllRead(): Saved {
    return commit(d => {
        d.inbox.forEach(i => {
            i.read = true;
        });
    });
}
export function markRead(id: string): Saved {
    return commit(d => {
        find(d.inbox, id).read = true;
    });
}
export function saveCheckIn(input: {
    date: string;
    rating: PulseRating;
    said?: Pulse['said'];
    note?: string;
}): Saved<string> {
    return commit(d => {
        day(input.date);
        if (!['spot_on', 'mixed', 'off'].includes(input.rating))
            rejectChange('invalid');
        const existing = d.pulses.find(p => p.date === input.date && !p.meetingId), id = existing?.id ?? uid('pulse');
        d.pulses = d.pulses.filter(p => p.date !== input.date || !!p.meetingId);
        d.pulses.push({
            ...existing, ...input, id, at: nowIso(), said: input.said ?? existing?.said, note: 'note' in input ? input.note?.trim() || undefined : existing?.note, sample: d.profile.sampleBirth || undefined
        });
        return id;
    });
}
export function savePulse(rating: PulseRating, date: string, note?: string, meetingId?: string): Saved<string> {
    if (!meetingId)
        return saveCheckIn({
            rating, date, note
        });
    return commit(d => {
        find(d.meetings, meetingId);
        day(date);
        const previous = d.pulses.find(p => p.date === date && p.meetingId === meetingId), id = previous?.id ?? uid('pulse');
        d.pulses = d.pulses.filter(p => !(p.date === date && p.meetingId === meetingId));
        d.pulses.push({
            id, at: nowIso(), date, rating, note: note?.trim() || undefined, meetingId
        });
        return id;
    });
}
export function addPerson(input: Pick<Person, 'name' | 'role'> & Partial<Person>): Saved<string> {
    return commit(d => {
        checkBirth(input.birth);
        const id = input.id ?? uid('person');
        if (d.people.some(p => p.id === id))
            rejectChange('invalid', 'This person is already saved; open their page to edit them.');
        const p = {
            circle: 'everyone' as const, manual: [], notes: [], followUps: [], createdAt: nowIso(), ...input, id, name: text(input.name)
        };
        d.people.push(p);
        return id;
    });
}
export function updatePerson(id: string, patch: Partial<Omit<Person, 'id'>>): Saved {
    return commit(d => {
        const p = targetPerson(d, id);
        checkBirth(patch.birth);
        if (patch.name !== undefined)
            patch = {
                ...patch, name: text(patch.name)
            };
        Object.assign(p, patchFields(p, patch));
    });
}
/** Compatibility with old forms: reduce their full record to the fields changed locally. */
export function savePerson(p: Person): Saved {
    const before = getData().people.find(x => x.id === p.id);
    if (!before) {
        const result = addPerson(p);
        return result.ok ? {
            ...result, value: undefined
        } : result;
    }
    return updatePerson(p.id, changed(before, p));
}
export function deletePerson(id: string): Saved {
    return commit(d => {
        targetPerson(d, id);
        d.people = d.people.filter(p => p.id !== id);
        d.meetings.forEach(m => {
            m.attendeeIds = m.attendeeIds.filter(x => x !== id);
        });
        d.dates.forEach(x => {
            if (x.personId === id)
                delete x.personId;
        });
    });
}
export function markContacted(id: string, at = nowIso()): Saved {
    return commit(d => {
        targetPerson(d, id).lastContact = at;
    });
}
export function hideUntil(id: string, date: string): Saved {
    return commit(d => {
        day(date);
        targetPerson(d, id).quietUntil = date;
    });
}
export function addNote(personId: string, value: string): Saved<string> {
    return commit(d => {
        const p = targetPerson(d, personId), id = uid('note');
        p.notes.push({
            id, at: nowIso(), text: text(value), kind: 'note'
        });
        return id;
    });
}
export function updateNote(personId: string, id: string, patch: Partial<Pick<Note, 'text'>>): Saved {
    return commit(d => {
        const n = find(targetPerson(d, personId).notes, id);
        if (patch.text !== undefined)
            n.text = text(patch.text);
    });
}
export const editNote = updateNote;
export function deleteNote(personId: string, id: string): Saved {
    return commit(d => {
        const p = targetPerson(d, personId);
        find(p.notes, id);
        p.notes = p.notes.filter(x => x.id !== id);
    });
}
export function addFollowUp(personId: string, input: string | Pick<FollowUp, 'text' | 'due'>): Saved<string> {
    return commit(d => {
        const p = targetPerson(d, personId), f = typeof input === 'string' ? {
            text: input
        } : input;
        day(f.due);
        const id = uid('follow');
        p.followUps.push({
            ...f, text: text(f.text), id, createdAt: nowIso()
        });
        return id;
    });
}
export function updateFollowUp(personId: string, id: string, patch: Partial<Pick<FollowUp, 'text' | 'due'>>): Saved {
    return commit(d => {
        const f = find(targetPerson(d, personId).followUps, id);
        day(patch.due);
        Object.assign(f, patch, patch.text === undefined ? {} : {
            text: text(patch.text)
        });
    });
}
export const editFollowUp = updateFollowUp;
export function deleteFollowUp(personId: string, id: string): Saved {
    return commit(d => {
        const p = targetPerson(d, personId);
        find(p.followUps, id);
        p.followUps = p.followUps.filter(f => f.id !== id);
    });
}
export function tickFollowUp(personId: string, id: string, on = true): Saved {
    return commit(d => {
        find(targetPerson(d, personId).followUps, id).doneAt = on ? nowIso() : undefined;
    });
}
function checkMeeting(d: AppData, m: Meeting): void {
    text(m.title);
    if (!m.start.includes('T') || !Number.isFinite(Date.parse(m.start)) || !Number.isFinite(m.minutes) || m.minutes <= 0)
        rejectChange('invalid', 'Check the meeting time and length before saving.');
    m.attendeeIds.forEach(id => targetPerson(d, id));
}
export function addMeeting(input: Omit<Meeting, 'id'> & {
    id?: string;
}): Saved<string> {
    return commit(d => {
        const m = {
            ...input, id: input.id ?? uid('meeting'), title: text(input.title)
        };
        checkMeeting(d, m);
        if (d.meetings.some(x => x.id === m.id))
            rejectChange('invalid');
        d.meetings.push(m);
        return m.id;
    });
}
export function updateMeeting(id: string, patch: Partial<Omit<Meeting, 'id'>>): Saved {
    return commit(d => {
        const m = find(d.meetings, id), next = patchFields<Meeting>(m, patch);
        checkMeeting(d, next);
        Object.assign(m, next);
    });
}
export function saveMeeting(m: Meeting): Saved {
    const before = getData().meetings.find(x => x.id === m.id);
    if (!before) {
        const result = addMeeting(m);
        return result.ok ? {
            ...result, value: undefined
        } : result;
    }
    return updateMeeting(m.id, changed(before, m));
}
export function deleteMeeting(id: string): Saved {
    return commit(d => {
        find(d.meetings, id);
        d.meetings = d.meetings.filter(m => m.id !== id);
    });
}
export function saveDebrief(input: {
    meetingId: string;
    outcome: NonNullable<Meeting['outcome']>;
    said?: Meeting['said'];
    note?: string;
    personIds: string[];
    followUp?: string | {
        text: string;
        due?: string;
    };
}): Saved {
    return commit(d => {
        const m = find(d.meetings, input.meetingId);
        if (!['well', 'mixed', 'hard'].includes(input.outcome))
            rejectChange('invalid');
        const people = [...new Set(input.personIds)].map(id => targetPerson(d, id)), at = nowIso();
        const f = typeof input.followUp === 'string' ? {
            text: input.followUp
        } : input.followUp;
        day(f?.due);
        Object.assign(m, {
            outcome: input.outcome, said: input.said ?? m.said, debriefAt: at
        });
        for (const p of people) {
            p.lastContact = at;
            if (input.note?.trim()) {
                const previous = p.notes.find(n => n.meetingId === m.id && n.kind === 'debrief');
                if (previous) {
                    previous.text = input.note.trim();
                    previous.at = at;
                }
                else
                    p.notes.push({
                        id: uid('note'), at, text: input.note.trim(), kind: 'debrief', meetingId: m.id
                    });
            }
            if (f?.text.trim()) {
                const previous = p.followUps.find(x => x.meetingId === m.id && !x.doneAt);
                if (previous)
                    Object.assign(previous, {
                        text: f.text.trim(), due: f.due
                    });
                else
                    p.followUps.push({
                        id: uid('follow'), text: f.text.trim(), due: f.due, createdAt: at, meetingId: m.id
                    });
            }
        }
    });
}
export function loadSample(): Saved {
    return loadSampleAt(new Date());
}
export function loadSampleAt(now: Date): Saved {
    return commit(d => {
        d.people = [...d.people.filter(p => !p.sample), ...samplePeople(now)];
        d.meetings = [...d.meetings.filter(m => !m.sample), ...sampleMeetings(now)];
        if (!d.profile.birth) {
            d.settings.lunar = true;
            d.profile = {
                ...d.profile, birth: SAMPLE_BIRTH, sampleBirth: true
            };
        }
        const extras = sampleExtras(now);
        if (d.profile.sampleBirth) {
            d.goals = d.goals.filter(x => !x.sample);
            for (const g of extras.goals)
                if (canAddGoal(d.goals, g.horizon))
                    d.goals.push(g);
            d.pulses = [...d.pulses.filter(x => !x.sample), ...extras.pulses.filter(p => !d.pulses.some(x => !x.sample && x.date === p.date))];
            d.dates = [...d.dates.filter(x => !x.sample), ...extras.dates];
        }
    });
}
export function clearSample(): Saved {
    return commit(d => {
        d.people = d.people.filter(p => !p.sample);
        d.meetings = d.meetings.filter(m => !m.sample);
        d.goals = d.goals.filter(x => !x.sample);
        d.pulses = d.pulses.filter(x => !x.sample);
        d.dates = d.dates.filter(x => !x.sample);
        if (d.profile.sampleBirth)
            d.profile = {
                ...d.profile, birth: undefined, sampleBirth: false
            };
    });
}
export function hasSample(d: AppData): boolean {
    return d.people.some(p => p.sample) || d.meetings.some(m => m.sample) || d.goals.some(x => x.sample) || d.pulses.some(x => x.sample) || d.dates.some(x => x.sample) || !!d.profile.sampleBirth;
}
export function addGoal(horizon: Horizon, title: string, target?: string, perWeek?: number): Saved<string> {
    return commit(d => {
        if (!canAddGoal(d.goals, horizon))
            rejectChange('limit');
        day(target);
        if (perWeek !== undefined && (!Number.isInteger(perWeek) || perWeek < 1 || perWeek > 7))
            rejectChange('invalid', 'Choose one to seven times a week.');
        const id = uid('goal');
        d.goals.push({
            id, horizon, title: text(title), target_date: target, perWeek, ticks: [], status: 'active', createdAt: nowIso()
        });
        return id;
    });
}
export function updateGoal(id: string, patch: Partial<Pick<Goal, 'title' | 'horizon' | 'target_date' | 'perWeek'>>): Saved {
    return commit(d => {
        const g = find(d.goals, id);
        day(patch.target_date);
        if (patch.horizon && patch.horizon !== g.horizon && g.status === 'active' && !canAddGoal(d.goals, patch.horizon))
            rejectChange('limit');
        if (patch.perWeek !== undefined && (!Number.isInteger(patch.perWeek) || patch.perWeek < 1 || patch.perWeek > 7))
            rejectChange('invalid', 'Choose one to seven times a week.');
        Object.assign(g, patch, patch.title === undefined ? {} : {
            title: text(patch.title)
        });
    });
}
export function tickGoal(id: string, date: string, on: boolean): Saved {
    return commit(d => {
        day(date);
        const g = find(d.goals, id);
        g.ticks = [...new Set([...(g.ticks ?? []).filter(x => x !== date), ...(on ? [date] : [])])].sort();
    });
}
export function setGoalStatus(id: string, status: Goal['status']): Saved {
    return commit(d => {
        const g = find(d.goals, id);
        if (status === 'active' && g.status !== 'active' && !canAddGoal(d.goals, g.horizon))
            rejectChange('limit');
        g.status = status;
        g.doneAt = status === 'done' ? nowIso() : undefined;
    });
}
export const completeGoal = (id: string) => setGoalStatus(id, 'done');
export const archiveGoal = (id: string) => setGoalStatus(id, 'archived');
export const restoreGoal = (id: string) => setGoalStatus(id, 'active');
export function saveReview(r: Omit<Review, 'id' | 'at'>): Saved<string> {
    return commit(d => {
        const id = uid('review');
        d.reviews.push({
            ...r, id, at: nowIso()
        });
        return id;
    });
}
export function updateReview(id: string, patch: Partial<Pick<Review, 'went_well' | 'got_in_way' | 'next_focus'>>): Saved {
    return commit(d => {
        Object.assign(find(d.reviews, id), patch);
    });
}
export function deleteReview(id: string): Saved {
    return commit(d => {
        find(d.reviews, id);
        d.reviews = d.reviews.filter(r => r.id !== id);
    });
}
function checkDate(d: AppData, input: Omit<KeepDate, 'id' | 'createdAt'>): void {
    if (!Number.isInteger(input.month) || input.month < 1 || input.month > 12 || !Number.isInteger(input.day) || input.day < 1 || input.day > (input.calendar === 'lunar' ? 30 : new Date(2000, input.month, 0).getDate()))
        rejectChange('invalid', 'Enter a real day and month before saving.');
    if (input.personId)
        targetPerson(d, input.personId);
}
export function addDate(input: Omit<KeepDate, 'id' | 'createdAt'>): Saved<string> {
    return commit(d => {
        checkDate(d, input);
        const id = uid('date');
        d.dates.push({
            ...input, title: text(input.title), id, createdAt: nowIso()
        });
        return id;
    });
}
export function updateDate(id: string, patch: Partial<Omit<KeepDate, 'id' | 'createdAt'>>): Saved {
    return commit(d => {
        const date = find(d.dates, id), next = {
            ...date, ...patch
        };
        checkDate(d, next);
        next.title = text(next.title);
        Object.assign(date, next);
    });
}
export function deleteDate(id: string): Saved {
    return commit(d => {
        find(d.dates, id);
        d.dates = d.dates.filter(x => x.id !== id);
    });
}
// Structural preview inputs intentionally avoid importing the lazy file readers.
export interface PersonDraft {
    name: string;
    org?: string;
    title?: string;
    phone?: string;
    email?: string;
    birthDate?: string;
    monthDay?: string;
}
export interface CalendarEntry {
    title: string;
    start: string;
    minutes: number;
    place?: string;
    source: {
        calendar: string;
        uid: string;
        occurrence?: string;
        stamp?: string;
    };
    people: {
        name: string;
        email?: string;
    }[];
}
export type MeetingField = 'title' | 'start' | 'minutes' | 'place';
export function applyPeople(picks: {
    draft: PersonDraft;
    id?: string;
    role?: Role;
    birthday?: 'keep' | 'replace';
}[]): Saved<{
    added: number;
    changed: number;
}> {
    return commit(d => {
        let added = 0, updated = 0;
        for (const pick of picks) {
            const input = pick.draft;
            checkBirth({date: input.birthDate, monthDay: input.monthDay});
            let p: Person;
            if (pick.id) {
                p = targetPerson(d, pick.id);
                updated++;
            }
            else {
                p = {
                    id: uid('person'), name: text(input.name), role: pick.role ?? 'other', circle: 'everyone', notes: [], manual: [], followUps: [], createdAt: nowIso()
                };
                d.people.push(p);
                added++;
            }
            if (pick.role)
                p.role = pick.role;
            for (const key of ['name', 'org', 'title', 'phone', 'email'] as const)
                if (input[key]?.trim())
                    p[key] = input[key]!.trim();
            const hasBirthday = !!(p.birth?.date || p.birth?.monthDay);
            if ((!hasBirthday || pick.birthday === 'replace') && (input.birthDate || input.monthDay)) {
                day(input.birthDate);
                p.birth = {
                    ...p.birth, date: input.birthDate, monthDay: input.monthDay, dateTier: 'verified', timeTier: p.birth?.timeTier ?? 'not_public', placeTier: p.birth?.placeTier ?? 'not_public'
                };
            }
        }
        return {
            added, changed: updated
        };
    });
}
export function applyCalendar(picks: {
    entry: CalendarEntry;
    id?: string;
    attendeeIds?: string[];
    take?: MeetingField[];
}[], cancelled: string[] = []): Saved<{
    added: number;
    changed: number;
}> {
    return commit(d => {
        let added = 0, updated = 0;
        for (const pick of picks) {
            const e = pick.entry, key = e.source;
            let m = pick.id ? find(d.meetings, pick.id) : d.meetings.find(x => x.source?.calendar === key.calendar && x.source?.uid === key.uid && x.source?.occurrence === key.occurrence);
            if (!m) {
                m = {
                    id: uid('meeting'), title: e.title, start: e.start, minutes: e.minutes, place: e.place, attendeeIds: pick.attendeeIds ?? []
                };
                checkMeeting(d, m);
                d.meetings.push(m);
                added++;
            }
            else {
                for (const field of pick.take ?? ['title', 'start', 'minutes', 'place'] as MeetingField[]) {
                    if (field === 'minutes')
                        m.minutes = e.minutes;
                    else
                        m[field] = e[field] as string;
                }
                if (pick.attendeeIds)
                    m.attendeeIds = pick.attendeeIds;
                checkMeeting(d, m);
                updated++;
            }
            m.source = {
                ...key, seen: {
                    title: e.title, start: e.start, minutes: e.minutes, place: e.place
                }
            };
            m.cancelled = false;
        }
        for (const id of cancelled)
            find(d.meetings, id).cancelled = true;
        return {
            added, changed: updated
        };
    });
}
/** Push unsubscription is asynchronous, so erasing waits for it before touching the data. */
export async function deleteEverything(): Promise<Saved> {
    const removed = new Map<string, string>();
    let storage: Storage | undefined;
    try {
        if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
            const regs = await navigator.serviceWorker.getRegistrations();
            for (const reg of regs) {
                const sub = await reg.pushManager?.getSubscription();
                if (sub && !await sub.unsubscribe())
                    return failure('blocked', 'Turn off push alerts and try deleting again.');
            }
        }
        storage = globalThis.localStorage;
        if (!storage)
            return failure('blocked');
        const drafts = openDrafts();
        const keys: string[] = [];
        for (let i = 0; i < storage.length; i++) {
            const key = storage.key(i);
            if (key?.startsWith('guru.') && key !== 'guru.beta' && key !== 'guru.data.v2')
                keys.push(key);
        }
        // Remove auxiliary copies first; restore them if the verified data write fails.
        for (const key of keys) {
            const value = storage.getItem(key);
            if (value !== null)
                removed.set(key, value);
            storage.removeItem(key);
            if (storage.getItem(key) !== null)
                throw new Error('Removal failed');
        }
        const result = replaceData(emptyData());
        if (!result.ok) {
            for (const [key, value] of removed)
                storage.setItem(key, value);
            return result;
        }
        storage.removeItem('guru.data.v2');
        if (storage.getItem('guru.data.v2') !== null) {
            result.undo?.();
            for (const [key, value] of removed)
                storage.setItem(key, value);
            return failure('blocked');
        }
        clearDrafts();
        setBeta({
            unlocked: getBeta().unlocked
        });
        const undo = result.undo;
        return {
            ...result, undo: () => {
                const saved = undo?.() ?? failure('invalid');
                if (saved.ok) {
                    try {
                        for (const [key, value] of removed)
                            if (storage!.getItem(key) === null)
                                storage!.setItem(key, value);
                    }
                    catch {
                        return failure('blocked');
                    }
                    const open = new Set(openDrafts().map(x => x.key));
                    restoreDrafts(drafts.filter(x => !open.has(x.key)));
                }
                return saved;
            }
        };
    }
    catch {
        try {
            if (storage)
                for (const [key, value] of removed)
                    storage.setItem(key, value);
        }
        catch { /* The last saved data remains available in memory. */
        }
        return failure('blocked', 'GURU could not remove everything; keep this page open and try again.');
    }
}
// ---------- chat ----------
let busy = false;
export function isChatBusy(): boolean {
    return busy;
}
/** Sends a message and adds GURU's answer. Uses the AI key if one is set, and falls back to the offline coach. */
export async function sendChat(text: string, opts: {
    navigate?: boolean;
} = {}): Promise<Saved> {
    const t = text.trim();
    if (!t)
        return failure('invalid', 'Write a message before sending.');
    if (busy)
        return failure('invalid', 'GURU is still writing; wait for this answer.');
    writeDraft('chat', {
        text: t
    });
    if (opts.navigate)
        go('#/chat');
    const sent = setData(d => ({
        ...d, chat: [...d.chat, makeMessage('user', t)]
    }));
    if (!sent.ok)
        return sent;
    dropDraft('chat');
    const data = getData(), offline = coachReply(t, data), ai = data.settings.ai;
    if (ai?.key && navigator.onLine) {
        busy = true;
        try {
            const reply = await askAi(ai, data, t);
            busy = false;
            return setData(d => ({
                ...d, chat: [...d.chat, makeMessage('guru', reply, {
                        cards: offline.cards, replies: offline.replies, source: 'ai'
                    })]
            }));
        }
        catch (e) {
            busy = false;
            return setData(d => ({
                ...d, chat: [...d.chat, makeMessage('guru', `${offline.text}\n\n(${(e as Error).message} This answer came from GURU's offline coach.)`, {
                        cards: offline.cards, replies: offline.replies, source: 'offline'
                    })]
            }));
        }
        finally {
            busy = false;
        }
    }
    return setData(d => ({
        ...d, chat: [...d.chat, makeMessage('guru', offline.text, {
                cards: offline.cards, replies: offline.replies, source: 'offline'
            })]
    }));
}
export function pushGuru(text: string, cards?: ChatCard[], replies?: string[]): Saved {
    return setData((d) => ({
        ...d, chat: [...d.chat, makeMessage('guru', text, {
                cards, replies, source: 'offline'
            })]
    }));
}
export function clearChat(): Saved {
    return setData((d) => ({
        ...d, chat: []
    }));
}
