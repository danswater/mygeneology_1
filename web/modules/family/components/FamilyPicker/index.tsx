'use client';

import * as stylex from '@stylexjs/stylex';
import { colors, fontSize, fontWeight, radii, sizes, space } from '@/app/tokens.stylex';
import { Avatar } from '@/components/Avatar';
import { Button } from '@/components/Button';
import { FormField, inputStyles } from '@/components/FormField';
import type { FoundPerson } from '@/modules/family/services';
import { useFamilyPicker } from './useFamilyPicker';

type FamilyPickerProps = {
  /** The person whose family is being linked; never listed. */
  personId: string;
  chosen?: FoundPerson;
  onChoose: (person: FoundPerson | undefined) => void;
  onOffline: () => void;
  disabled?: boolean;
};

const styles = stylex.create({
  results: { listStyle: 'none', marginBlock: space.xs, marginInline: 0, padding: 0 },
  result: {
    alignItems: 'center',
    backgroundColor: { default: 'transparent', ':hover': colors.hover },
    borderRadius: radii.sm,
    borderWidth: 0,
    color: colors.ink,
    cursor: 'pointer',
    display: 'flex',
    fontFamily: 'inherit',
    fontSize: fontSize.body,
    gap: space.sm,
    minHeight: space.touch,
    paddingBlock: space.xxs,
    paddingInline: space.xxs,
    textAlign: 'start',
    width: '100%',
    outlineColor: colors.primary,
    outlineOffset: sizes.focusOffset,
    outlineStyle: { default: 'none', ':focus-visible': 'solid' },
    outlineWidth: sizes.focusRing,
  },
  name: { display: 'block', fontWeight: fontWeight.strong },
  detail: { color: colors.inkMuted, display: 'block', fontSize: fontSize.small },
  none: { color: colors.inkMuted, fontSize: fontSize.small, marginBlock: space.xs },
  chosen: { alignItems: 'center', display: 'flex', gap: space.sm },
  chosenText: { flexGrow: 1 },
  change: { flexGrow: 0 },
});

/** Finds a person by name from the second letter, for the Link family screen (Design, Pick by name). */
export function FamilyPicker({ personId, chosen, onChoose, onOffline, disabled }: FamilyPickerProps) {
  const picker = useFamilyPicker(personId, onOffline);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    void picker.search(event.target.value);
  };
  const handleChoose = (person: FoundPerson) => {
    onChoose(person);
    picker.clear();
  };
  const handleClear = () => onChoose(undefined);

  if (chosen) {
    return (
      <FormField label="Person">
        <div {...stylex.props(styles.chosen)}>
          <Avatar person={{ id: chosen.id, firstName: chosen.firstName, lastName: chosen.lastName }} photoUrl={chosen.photo?.thumb} alt={chosen.name} size="row" />
          <span {...stylex.props(styles.chosenText)}>
            <span {...stylex.props(styles.name)}>{chosen.name}</span>
            {detail(chosen) ? <span {...stylex.props(styles.detail)}>{detail(chosen)}</span> : null}
          </span>
          <Button variant="secondary" onClick={handleClear} disabled={disabled} sx={styles.change}>
            Change
          </Button>
        </div>
      </FormField>
    );
  }

  return (
    <FormField label="Person" htmlFor="familyPicker" hint="Type two or more letters of a name or nickname.">
      <input
        id="familyPicker"
        type="search"
        autoComplete="off"
        value={picker.query}
        onChange={handleChange}
        disabled={disabled}
        {...stylex.props(inputStyles.input)}
      />
      {picker.results.length > 0 ? (
        <ul aria-label="Matching people" {...stylex.props(styles.results)}>
          {picker.results.map((person) => (
            <li key={person.id}>
              <button type="button" onClick={() => handleChoose(person)} disabled={disabled} {...stylex.props(styles.result)}>
                <Avatar person={{ id: person.id, firstName: person.firstName, lastName: person.lastName }} photoUrl={person.photo?.thumb} alt="" size="row" />
                <span>
                  <span {...stylex.props(styles.name)}>{person.name}</span>
                  {detail(person) ? <span {...stylex.props(styles.detail)}>{detail(person)}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {picker.showNone ? <p {...stylex.props(styles.none)}>Nobody matches &ldquo;{picker.query.trim()}&rdquo;</p> : null}
      {picker.hasFailed ? <p {...stylex.props(styles.none)}>We couldn&rsquo;t look that name up. Try again.</p> : null}
    </FormField>
  );
}

// Helpers

function detail(person: FoundPerson): string {
  return [person.nickname ? `“${person.nickname}”` : '', person.birthYear ? `Born ${person.birthYear}` : ''].filter(Boolean).join(' · ');
}
