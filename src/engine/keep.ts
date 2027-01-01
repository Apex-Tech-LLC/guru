import type { KeepDate } from '../types';
import { isoDate, parseIsoDate, startOfDay } from './dates';
import { solarToLunar, lunarToSolar, lunarMonthLength } from './lunar';
function inYear(d: KeepDate, year: number): Date | null {
    if (!Number.isInteger(d.month) || d.month < 1 || d.month > 12 || !Number.isInteger(d.day) || d.day < 1 || d.day > (d.calendar === 'lunar' ? 30 : 31))
        return null;
    if (d.calendar === 'solar')
        return new Date(year, d.month - 1, Math.min(d.day, new Date(year, d.month, 0).getDate()), 12);
    let leap = !!d.leap;
    if (leap && !lunarToSolar(1, d.month, year, true, 7))
        leap = false;
    const length = lunarMonthLength(d.month, year, leap, 7);
    if (!length)
        return null;
    const day = Math.min(d.day, length), solar = lunarToSolar(day, d.month, year, leap, 7);
    if (!solar)
        return null;
    const back = solarToLunar(solar.day, solar.month, solar.year, 7);
    if (back.year !== year || back.month !== d.month || back.day !== day || back.leap !== leap)
        return null;
    return new Date(solar.year, solar.month - 1, solar.day, 12);
}
export function nextKeep(d: KeepDate, from: Date): string | null {
    const today = startOfDay(from);
    const year = d.calendar === 'lunar' ? solarToLunar(from.getDate(), from.getMonth() + 1, from.getFullYear(), 7).year : from.getFullYear();
    // Include the adjacent lunar year: month 12 can fall in January before Tet.
    for (let y = year - 1; y <= year + 2; y++) {
        const date = inYear(d, y);
        if (date && date >= today)
            return isoDate(date);
    }
    return null;
}
export function keepBetween(dates: KeepDate[], from: Date, to: Date): {
    id: string;
    date: string;
}[] {
    const out: {
        id: string;
        date: string;
    }[] = [];
    for (const d of dates) {
        let cursor = startOfDay(from);
        while (cursor <= to) {
            const next = nextKeep(d, cursor);
            if (!next || next > isoDate(to))
                break;
            out.push({
                id: d.id, date: next
            });
            cursor = parseIsoDate(next);
            cursor.setDate(cursor.getDate() + 1);
        }
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}
