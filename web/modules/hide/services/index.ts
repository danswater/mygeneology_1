import type { components } from '@/lib/api';
import { capitalize, type Pronouns } from '@/utils';

export type HiddenPerson = components['schemas']['HiddenPerson'];

export type HideResult = { kind: 'done' } | { kind: 'offline' } | { kind: 'failed' };

/** A hidden person's Undo note: who, and until when it shows (Design, Undo). */
export type UndoNote = { personId: string; name: string; until: number };

/** How long the "[name] is hidden. Undo" note stays, in milliseconds. */
export const UNDO_MS = 8000;

/** Sent on window when a person is hidden or restored, so open lists look again. */
export const RECORD_CHANGED = 'mygeneology:record-changed';

const UNDO_KEY = 'mygeneology:undo-hide';

/** Keeps the Undo note for the next screen, which may be a fresh page load. */
export function saveUndoNote(note: UndoNote): void {
  window.sessionStorage.setItem(UNDO_KEY, JSON.stringify(note));
  window.dispatchEvent(new Event(RECORD_CHANGED));
}

/** The Undo note still showing, if any. */
export function readUndoNote(now: number): UndoNote | undefined {
  const saved = window.sessionStorage.getItem(UNDO_KEY);
  if (!saved) {
    return undefined;
  }
  try {
    const note = JSON.parse(saved) as UndoNote;
    return note.until > now ? note : undefined;
  } catch {
    return undefined;
  }
}

export function clearUndoNote(): void {
  window.sessionStorage.removeItem(UNDO_KEY);
}

/** The Hide sheet's question and body, with pronouns by sex (Design, Confirm before hiding). */
export function hideQuestion(name: string, words: Pronouns): { title: string; body: string } {
  return {
    title: `Hide ${name} from the family record?`,
    body: `${capitalize(words.subject)} and ${words.possessive} family links disappear for everyone. You can restore ${words.object} from Hidden people.`,
  };
}
