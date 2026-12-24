'use client';

import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, radii, sizes, space } from '@/app/tokens.stylex';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Icon } from '@/components/Icon';
import { OfflinePage } from '@/components/OfflinePage';
import { PersonRow, PersonRowSkeleton } from '@/components/PersonRow';
import { useSearch } from './useSearch';

const styles = stylex.create({
  bar: { backgroundColor: colors.card, paddingBlock: space.xs, paddingInline: space.sm },
  field: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.hairline,
    borderRadius: radii.sm,
    borderStyle: 'solid',
    borderWidth: sizes.hairline,
    color: colors.inkMuted,
    display: 'flex',
    gap: space.xs,
    minHeight: space.touch,
    paddingInline: space.sm,
  },
  input: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    color: colors.ink,
    flexGrow: 1,
    fontFamily: 'inherit',
    fontSize: fontSize.body,
    minHeight: space.touch,
    minWidth: 0,
    outlineStyle: 'none',
  },
  count: { color: colors.inkMuted, fontSize: fontSize.small, marginBlock: 0, paddingBlockEnd: space.xxs, paddingBlockStart: space.xs, paddingInline: space.md },
  list: { listStyle: 'none', margin: 0, padding: 0 },
});

/** Search: find a shown person by any part of a name or nickname (E01-REQ-40 to E01-REQ-42). */
export function SearchPage() {
  const { query, state, search } = useSearch();
  const name = query.trim();

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => search(event.target.value);

  return (
    <>
      <div {...stylex.props(styles.bar)}>
        <label {...stylex.props(styles.field)}>
          <Icon name="search" size={22} />
          <input
            type="search"
            aria-label="Search people by name"
            placeholder="Search by name or nickname"
            autoComplete="off"
            autoFocus
            value={query}
            onChange={handleChange}
            {...stylex.props(styles.input)}
          />
        </label>
      </div>
      <Results name={name} state={state} />
    </>
  );
}

// Helpers

function Results({ name, state }: { name: string; state: ReturnType<typeof useSearch>['state'] }) {
  if (state.kind === 'loading') {
    return <PersonRowSkeleton />;
  }
  if (state.kind === 'offline') {
    return <OfflinePage />;
  }
  if (state.kind === 'failed') {
    return <CenteredMessage title="We couldn't look that name up">Try again in a moment.</CenteredMessage>;
  }
  if (state.kind === 'idle') {
    return null;
  }
  if (state.people.length === 0) {
    return <CenteredMessage title={`Nobody matches “${name}”`}>Try a first name, last name or nickname.</CenteredMessage>;
  }
  return (
    <>
      <p role="status" {...stylex.props(styles.count)}>
        {state.people.length === 1 ? `1 person matches “${name}”` : `${state.people.length} people match “${name}”`}
      </p>
      <ul aria-label="Matching people" {...stylex.props(styles.list)}>
        {state.people.map((person) => (
          <li key={person.id}>
            <PersonRow person={person} />
          </li>
        ))}
      </ul>
    </>
  );
}
