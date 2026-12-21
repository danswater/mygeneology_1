import * as stylex from '@stylexjs/stylex';
import { space } from '@/app/tokens.stylex';
import { FormField, inputStyles } from '@/components/FormField';
import { MONTH_NAMES } from '@/utils';

type DateParts = { year: string; month: string; day: string; about: boolean };

type PartialDateInputProps = {
  /** "birth" or "death": prefixes the input names and labels. */
  name: 'birth' | 'death';
  label: string;
  value: DateParts;
  isInvalid: boolean;
  hint?: string;
  onChange: (value: DateParts) => void;
};

const styles = stylex.create({
  row: { display: 'grid', gap: space.xs, gridTemplateColumns: '1.2fr 1fr 0.8fr' },
  check: { alignItems: 'center', display: 'flex', gap: space.xs, minHeight: space.touch },
  box: { height: space.lg, width: space.lg },
});

/** Year, optional month and day, and "About" (AD-5, E01-REQ-10). */
export function PartialDateInput({ name, label, value, isInvalid, hint, onChange }: PartialDateInputProps) {
  const noun = name === 'birth' ? 'Birth' : 'Death';
  const fieldStyle = [inputStyles.input, isInvalid && inputStyles.bad];

  const handleYear = (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, year: event.target.value });
  const handleMonth = (event: React.ChangeEvent<HTMLSelectElement>) => onChange({ ...value, month: event.target.value });
  const handleDay = (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, day: event.target.value });
  const handleAbout = (event: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, about: event.target.checked });

  return (
    <FormField label={label} hint={hint}>
      <div {...stylex.props(styles.row)}>
        <input
          name={`${name}Year`}
          aria-label={`${noun} year`}
          aria-invalid={isInvalid}
          inputMode="numeric"
          placeholder="Year"
          value={value.year}
          onChange={handleYear}
          {...stylex.props(fieldStyle)}
        />
        <select name={`${name}Month`} aria-label={`${noun} month`} aria-invalid={isInvalid} value={value.month} onChange={handleMonth} {...stylex.props(fieldStyle)}>
          <option value="">Month?</option>
          {MONTH_NAMES.map((month, index) => (
            <option key={month} value={String(index + 1)}>
              {month}
            </option>
          ))}
        </select>
        <input
          name={`${name}Day`}
          aria-label={`${noun} day`}
          aria-invalid={isInvalid}
          inputMode="numeric"
          placeholder="Day?"
          value={value.day}
          onChange={handleDay}
          {...stylex.props(fieldStyle)}
        />
      </div>
      <label {...stylex.props(styles.check)}>
        <input type="checkbox" name={`${name}About`} checked={value.about} onChange={handleAbout} {...stylex.props(styles.box)} />
        About — the year is a guess
      </label>
    </FormField>
  );
}
