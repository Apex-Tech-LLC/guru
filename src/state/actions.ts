import { inVietnam } from '../engine/places';
// Changes take an id and the fields a form actually changed.
import type { AppData, Goal, Horizon, Meeting, Person, PulseRating, Pulse, Review, Settings, Profile, ChatCard, FollowUp, Note, KeepDate, Role, Patch, PersonDraft, CalendarEntry, MeetingField } from '../types';
import { uid } from '../engine/dates';
import { goTo, parseHash } from '../router';
import { canAddGoal } from '../engine/goals';
import { coachReply, makeMessage } from '../engine/guruCoach';
import { refreshInbox } from '../engine/inbox';
import { SAMPLE_BIRTH, sampleMeetings, samplePeople, sampleExtras } from '../engine/sample';
import { askAi } from '../services/aiProvider';
import { forgetMornings } from '../pwa/mornings';
import { commit, failure, rejectChange, getData, setData, normalise, validDay, validHour, validMoment, eraseData, type Saved } from './store';
import { writeDraft, dropDraft } from './drafts';
export { restoreBackup } from './store';
const nowIso = () => new Date().toISOString();
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
function patchFields<T extends object>(base: T, patch: Patch<T>): T {
    const out = { ...base };
    for (const key of Object.keys(patch) as (keyof T)[]) {
        const previous = base[key], value = patch[key];
        if (value === undefined) delete out[key];
        else out[key] = value && previous && typeof value === 'object' && typeof previous === 'object' && !Array.isArray(value)
            ? patchFields(previous as object, value as Patch<object>) as T[keyof T] : value as T[keyof T];
    }
    return out;
}
/** Compare a form with its opening snapshot, never with data refreshed by another tab. */
export function formPatch<T extends object>(opened: T, edited: T): Patch<T> {
    const before = opened as Record<string, unknown>, after = edited as Record<string, unknown>, patch: Record<string, unknown> = {};
    for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
        const old = before[key], value = after[key];
        if (equal(old, value)) continue;
        patch[key] = old && value && typeof old === 'object' && typeof value === 'object' && !Array.isArray(old) && !Array.isArray(value)
            ? formPatch(old, value) : value;
    }
    return patch as Patch<T>;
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
function checkBirth(birth: Patch<NonNullable<Person['birth']>> | undefined): void {
    if (!birth) return;
    day(birth.date);
    if (birth.monthDay !== undefined && !validDay(`2000-${birth.monthDay}`)) rejectChange('invalid', 'Enter a real day and month before saving.');
    if (birth.time !== undefined && !validHour(birth.time)) rejectChange('invalid', 'Enter a real birth time before saving.');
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
    goTo(parseHash(hash));
}
export function updateProfile(patch: Patch<Profile>): Saved {
    return commit(d => {
        checkBirth(patch.birth);
        const firstBirth = !d.profile.birth || (!!patch.birth?.place && !d.profile.birth.place);
        const wasSample = !!d.profile.sampleBirth;
        d.profile = patchFields(d.profile, patch);
        cleanSample(d);
        if (wasSample && !d.profile.sampleBirth) d.settings.lunar = inVietnam(d.profile.birth?.place);
        else if (firstBirth && patch.birth && inVietnam(d.profile.birth?.place)) d.settings.lunar = true;
    });
}
export function answerChapter(age: number, value: string): Saved {
    let previous: string | undefined;
    const next = typeof value === 'string' && value.trim() ? value : undefined;
    const result = commit(d => {
        if (!Number.isInteger(age) || age < 0 || age > 84 || age % 7 || typeof value !== 'string') rejectChange('invalid');
        previous = d.profile.chapters?.[String(age)];
        d.profile.chapters ??= {};
        if (next !== undefined) d.profile.chapters[String(age)] = next;
        else delete d.profile.chapters[String(age)];
    });
    if (!result.ok) return result;
    let undone = false;
    return {...result, undo: () => {
        if (undone) return failure('invalid', 'This change has already been undone.');
        const restored = commit(d => {
            if (d.profile.chapters?.[String(age)] !== next) return;
            d.profile.chapters ??= {};
            if (previous === undefined) delete d.profile.chapters[String(age)];
            else d.profile.chapters[String(age)] = previous;
        }, {undo: false});
        if (restored.ok) undone = true;
        return restored;
    }};
}
export function updateSettings(patch: Patch<Settings>): Saved {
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
export function updatePerson(id: string, patch: Patch<Omit<Person, 'id'>>): Saved {
    return commit(d => {
        const p = targetPerson(d, id);
        checkBirth(patch.birth);
        if (patch.name !== undefined)
            patch = {
                ...patch, name: text(patch.name)
            };
        d.people[d.people.indexOf(p)] = patchFields<Person>(p, patch);
    });
}
/** Creating a person is explicit; an old form can never recreate a deleted record. */
export function savePerson(edited: Person, opened?: Person): Saved {
    if (!opened || opened.id !== edited.id) return commit(d=>{targetPerson(d,edited.id);rejectChange('invalid', 'Open this person again before saving changes.');});
    return updatePerson(edited.id, formPatch(opened, edited));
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
        const p = targetPerson(d, id);
        if (!validMoment(at)) rejectChange('invalid');
        if (!p.lastContact || Date.parse(at) > Date.parse(p.lastContact)) p.lastContact = at;
    });
}
export function hideUntil(id: string, date: string): Saved {
    return commit(d => {
        day(date);
        targetPerson(d, id).quietUntil = date;
    });
}
// A note or a reminder belongs to a person, or with `null` to the user alone.
const notesOf = (d: AppData, personId: string | null): Note[] => personId === null ? d.notes : targetPerson(d, personId).notes;
const followUpsOf = (d: AppData, personId: string | null): FollowUp[] => personId === null ? d.reminders : targetPerson(d, personId).followUps;
function remove<T extends { id: string }>(items: T[], id: string): void {
    items.splice(items.indexOf(find(items, id)), 1);
}
/** An hour counts only together with its day. */
function checkDue(f: FollowUp): void {
    day(f.due);
    if (!f.due) delete f.at;
    if (f.at !== undefined && !validHour(f.at)) rejectChange('invalid', 'Enter a real time and try saving again.');
}
/** `again`: the day on which the note comes back as a follow-up. */
export function addNote(personId: string | null, value: string, again?: string): Saved<string> {
    return commit(d => {
        const notes = notesOf(d, personId), id = uid('note'), words = text(value);
        notes.push({
            id, at: nowIso(), text: words, kind: 'note'
        });
        if (again !== undefined) {
            day(again);
            followUpsOf(d, personId).push({
                id: uid('follow'), text: words, due: again, createdAt: nowIso()
            });
        }
        return id;
    });
}
export function updateNote(personId: string | null, id: string, patch: Partial<Pick<Note, 'text'>>): Saved {
    return commit(d => {
        const n = find(notesOf(d, personId), id);
        if (patch.text !== undefined)
            n.text = text(patch.text);
    });
}
export const editNote = updateNote;
export function deleteNote(personId: string | null, id: string): Saved {
    return commit(d => remove(notesOf(d, personId), id));
}
export function addFollowUp(personId: string | null, input: string | Pick<FollowUp, 'text' | 'due' | 'at'>): Saved<string> {
    return commit(d => {
        const followUps = followUpsOf(d, personId), f = typeof input === 'string' ? {
            text: input
        } : input, id = uid('follow'), next: FollowUp = {
            ...f, text: text(f.text), id, createdAt: nowIso()
        };
        checkDue(next);
        followUps.push(next);
        return id;
    });
}
export function updateFollowUp(personId: string | null, id: string, patch: Partial<Pick<FollowUp, 'text' | 'due' | 'at'>>): Saved {
    return commit(d => {
        const f = find(followUpsOf(d, personId), id);
        Object.assign(f, patch, patch.text === undefined ? {} : {
            text: text(patch.text)
        });
        checkDue(f);
    });
}
export const editFollowUp = updateFollowUp;
export function deleteFollowUp(personId: string | null, id: string): Saved {
    return commit(d => remove(followUpsOf(d, personId), id));
}
export function tickFollowUp(personId: string | null, id: string, on = true): Saved {
    return commit(d => {
        find(followUpsOf(d, personId), id).doneAt = on ? nowIso() : undefined;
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
export function updateMeeting(id: string, patch: Patch<Omit<Meeting, 'id'>>): Saved {
    return commit(d => {
        const m = find(d.meetings, id), next = patchFields<Meeting>(m, patch);
        checkMeeting(d, next);
        d.meetings[d.meetings.indexOf(m)] = next;
    });
}
export function saveMeeting(edited: Meeting, opened?: Meeting): Saved {
    if (!opened || opened.id !== edited.id) return commit(d=>{find(d.meetings,edited.id);rejectChange('invalid', 'Open this meeting again before saving changes.');});
    return updateMeeting(edited.id, formPatch(opened, edited));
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
    followUpPersonIds?: string[];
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
        const recipients = new Set(input.followUpPersonIds ?? input.personIds);
        if ([...recipients].some(id => !input.personIds.includes(id))) rejectChange('invalid');
        if (!people.length && (input.note?.trim() || (typeof input.followUp === 'string' ? input.followUp : input.followUp?.text)?.trim()))
            rejectChange('invalid', 'Choose who was there before saving your note or next step.');
        const start = new Date(m.start), end = new Date(start.getFullYear(), start.getMonth(), start.getDate(), start.getHours(), start.getMinutes() + m.minutes);
        const contactAt = new Date(Math.min(+end, Date.parse(at))).toISOString();
        const f = typeof input.followUp === 'string' ? {
            text: input.followUp
        } : input.followUp;
        day(f?.due);
        Object.assign(m, {
            outcome: input.outcome, said: input.said ?? m.said, debriefAt: at, attendeeIds: people.map(p => p.id)
        });
        // Editing replaces this debrief's notes and open promises, including removals.
        for (const p of d.people) {
            if (input.note !== undefined && (!input.personIds.includes(p.id) || !input.note.trim()))
                p.notes = p.notes.filter(n => n.meetingId !== m.id || n.kind !== 'debrief');
            if (input.followUp !== undefined && (!recipients.has(p.id) || !f?.text.trim()))
                p.followUps = p.followUps.filter(x => x.meetingId !== m.id || !!x.doneAt);
        }
        for (const p of people) {
            if (!p.lastContact || Date.parse(contactAt) > Date.parse(p.lastContact)) p.lastContact = contactAt;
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
            if (f?.text.trim() && recipients.has(p.id)) {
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
function reviewGoal(d: AppData, review: Review): void {
    if (review.goalId || !review.next_focus.trim() || !canAddGoal(d.goals, 'week')) return;
    const id = uid('goal');
    d.goals.push({id, horizon: 'week', title: review.next_focus.trim(), ticks: [], status: 'active', createdAt: nowIso()});
    review.goalId = id;
}
export function saveReview(r: Omit<Review, 'id' | 'at'>, makeGoal = false): Saved<string> {
    return commit(d => {
        if (![r.went_well, r.got_in_way, r.next_focus].some(value => value.trim())) rejectChange('invalid', 'Write at least one answer.');
        const id = uid('review'), review = {...r, id, at: nowIso()};
        if (makeGoal) reviewGoal(d, review);
        d.reviews.push(review);
        return id;
    });
}
export function updateReview(id: string, patch: Partial<Pick<Review, 'went_well' | 'got_in_way' | 'next_focus'>>, makeGoal = false): Saved {
    return commit(d => {
        const review = find(d.reviews, id);
        Object.assign(review, patch);
        if (![review.went_well, review.got_in_way, review.next_focus].some(value => value.trim())) rejectChange('invalid', 'Write at least one answer.');
        if (makeGoal) reviewGoal(d, review);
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
export type { PersonDraft, CalendarEntry, MeetingField, CalendarPlan, PeoplePlan } from '../types';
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
export function applyCalendar(picks: { entry: CalendarEntry; id?: string; attendeeIds?: string[]; take?: MeetingField[] }[], cancelled: string[] = []): Saved<{ added: number; changed: number }> {
    return commit(d => {
        let added = 0, changed = 0;
        for (const pick of picks) {
            const entry = pick.entry, source = entry.source;
            let meeting = pick.id ? find(d.meetings, pick.id) : d.meetings.find(m => m.source?.calendar === source.calendar && m.source?.uid === source.uid && m.source?.occurrence === source.occurrence);
            if (!meeting) {
                meeting = { id: uid('meeting'), title: text(entry.title), start: entry.start, minutes: entry.minutes, place: entry.place, attendeeIds: pick.attendeeIds ?? [] };
                checkMeeting(d, meeting); d.meetings.push(meeting); added++;
            } else {
                const before = JSON.stringify(meeting), seen = meeting.source?.seen;
                for (const field of pick.take ?? (['title','start','minutes','place'] as MeetingField[]).filter(field => !equal(entry[field], seen?.[field]) && equal(meeting![field], seen?.[field]))) {
                    if (field === 'minutes') meeting.minutes = entry.minutes;
                    else if (entry[field] === undefined) delete meeting[field];
                    else meeting[field] = entry[field]!;
                }
                if (pick.attendeeIds !== undefined) meeting.attendeeIds = pick.attendeeIds;
                meeting.source = { ...source, seen: { title: entry.title, start: entry.start, minutes: entry.minutes, ...(entry.place === undefined ? {} : {place: entry.place}) } };
                if (meeting.cancelled) meeting.cancelled = false;
                checkMeeting(d, meeting);
                if (JSON.stringify(meeting) !== before) changed++;
                continue;
            }
            meeting.source = { ...source, seen: { title: entry.title, start: entry.start, minutes: entry.minutes, ...(entry.place === undefined ? {} : {place: entry.place}) } };
        }
        for (const id of cancelled) { const m = find(d.meetings,id); if (!m.cancelled) {m.cancelled = true; changed++;} }
        return { added, changed };
    });
}
/** Push unsubscription is asynchronous, so erasing waits for it before touching the data. */
export async function deleteEverything(): Promise<Saved> {
    try {
        if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
            for (const registration of await navigator.serviceWorker.getRegistrations()) {
                const subscription = await registration.pushManager?.getSubscription();
                if (subscription && !await subscription.unsubscribe()) return failure('blocked', 'GURU could not turn off its morning note. Try again.');
            }
        }
        await forgetMornings();
        return eraseData();
    } catch {return failure('blocked', 'GURU could not remove everything; keep this page open and try again.');}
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
        goTo({ name: 'ask', about: null });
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
