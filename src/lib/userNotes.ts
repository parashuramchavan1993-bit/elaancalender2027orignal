import type { CalendarUserNote, NoteTag } from '../types/elaan';

const USER_NOTES_STORAGE_KEY = 'elaan_calendar_user_notes_v1';

export function formatDateKey(year: number, monthIndex: number, day: number): string {
  const m = String(monthIndex + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

export function loadUserNotes(): CalendarUserNote[] {
  try {
    const raw = localStorage.getItem(USER_NOTES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (n): n is CalendarUserNote =>
        Boolean(n && typeof n.id === 'string' && typeof n.dateKey === 'string' && typeof n.title === 'string')
    );
  } catch {
    return [];
  }
}

export function saveUserNotes(notes: CalendarUserNote[]): void {
  try {
    localStorage.setItem(USER_NOTES_STORAGE_KEY, JSON.stringify(notes.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
  }
}

export function createUserNote(dateKey: string, title: string, tag: NoteTag): CalendarUserNote {
  return {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    dateKey,
    title: title.trim().slice(0, 120),
    tag,
    createdAt: new Date().toISOString(),
  };
}
