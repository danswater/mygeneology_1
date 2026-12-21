/** How many initials-avatar colours there are; Avatar holds the colours. */
export const AVATAR_COLOR_COUNT = 10;

/**
 * Index of the person's initials-avatar colour. The same person always gets
 * the same colour, picked from their id (DESIGN.md, Initials avatar).
 */
export function avatarColor(id: string): number {
  let hash = 0;
  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash % AVATAR_COLOR_COUNT;
}

/** Two initials, from the first and last names. */
export function initials(firstName: string, lastName?: string): string {
  return `${firstName.charAt(0)}${(lastName ?? '').charAt(0)}`.toUpperCase();
}

/** First, middle and last names joined. */
export function fullName(person: { firstName: string; middleName?: string; lastName?: string }): string {
  return [person.firstName, person.middleName, person.lastName].filter(Boolean).join(' ');
}
