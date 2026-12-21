'use client';

import * as stylex from '@stylexjs/stylex';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { space } from '@/app/tokens.stylex';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { FormField, inputStyles } from '@/components/FormField';
import { OfflinePage } from '@/components/OfflinePage';
import { DuplicateBanner } from '@/modules/person/components/DuplicateBanner';
import { PartialDateInput } from '@/modules/person/components/PartialDateInput';
import { PhotoPicker } from '@/modules/person/components/PhotoPicker';
import { type SaveResult, savePerson } from '@/modules/person/services/actions';
import type { PersonFormValues } from '@/modules/person/services/personForm';
import type { PhotoReason } from '@/modules/person/services/photoCheck';
import { useLeaveWarning } from './useLeaveWarning';

type PersonFormProps = {
  mode: 'add' | 'self' | 'edit';
  personId?: string;
  initialValues: PersonFormValues;
  currentPhotoUrl?: string;
  photoRefused?: PhotoReason;
};

const TITLES: Record<PersonFormProps['mode'], string> = { add: 'Add a person', self: 'Add yourself', edit: 'Edit person' };

const styles = stylex.create({
  actions: { display: 'flex', gap: space.xs, marginBlockStart: space.sm },
});

/** All profile fields, partial dates and a photo (E01-REQ-09 to E01-REQ-15). */
export function PersonForm({ mode, personId, initialValues, currentPhotoUrl, photoRefused }: PersonFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(initialValues);
  const [result, setResult] = useState<SaveResult | undefined>();
  const [isDirty, setIsDirty] = useState(false);
  const [isPending, startTransition] = useTransition();
  useLeaveWarning(isDirty && !isPending);

  const set = <K extends keyof PersonFormValues>(key: K, value: PersonFormValues[K]) => {
    setValues((current) => {
      const next = { ...current, [key]: value };
      // Entering a death date sets the person to deceased (E01-REQ-11).
      if (key === 'deathYear' && value) {
        next.livingStatus = 'deceased';
      }
      return next;
    });
    setIsDirty(true);
  };
  const text = (key: keyof PersonFormValues) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    set(key, event.target.value as PersonFormValues[typeof key]);

  const submit = (acknowledgeWarnings: boolean) => {
    const form = formRef.current;
    if (!form || !form.reportValidity()) {
      return;
    }
    const data = new FormData(form);
    data.set('acknowledgeWarnings', String(acknowledgeWarnings));
    startTransition(async () => {
      const reply = await savePerson(data);
      setResult(reply);
      if (reply.kind !== 'offline') {
        window.scrollTo({ top: 0 });
      }
    });
  };
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit(false);
  };
  const handleKeepAdding = () => submit(true);
  const handleCancel = () => {
    if (isDirty && !window.confirm('Leave without saving?')) {
      return;
    }
    router.back();
  };
  const handlePhotoChange = () => setIsDirty(true);

  if (result?.kind === 'offline') {
    return <OfflinePage />;
  }
  const badFields = result?.kind === 'refused' ? result.fields : [];
  const isBad = (field: string) => badFields.some((bad) => bad === field || bad.startsWith(`${field}.`));

  return (
    <Card title={TITLES[mode]}>
      {result?.kind === 'refused' ? <Banner tone="refusal">{result.message}</Banner> : null}
      {result?.kind === 'notFound' ? <Banner tone="refusal">This person is no longer in the family record.</Banner> : null}
      {result?.kind === 'duplicate' ? <DuplicateBanner matches={result.matches} onKeepAdding={handleKeepAdding} /> : null}
      <form ref={formRef} onSubmit={handleSubmit} noValidate={false}>
        <input type="hidden" name="mode" value={mode} />
        {personId ? <input type="hidden" name="personId" value={personId} /> : null}
        <PhotoPicker currentUrl={currentPhotoUrl} refusedReason={photoRefused} onChange={handlePhotoChange} />
        <FormField label="First name" htmlFor="firstName">
          <input
            id="firstName"
            name="firstName"
            required
            autoComplete="off"
            aria-invalid={isBad('firstName')}
            value={values.firstName}
            onChange={text('firstName')}
            {...stylex.props(inputStyles.input, isBad('firstName') && inputStyles.bad)}
          />
        </FormField>
        <FormField label="Middle name" htmlFor="middleName">
          <input id="middleName" name="middleName" autoComplete="off" value={values.middleName} onChange={text('middleName')} {...stylex.props(inputStyles.input)} />
        </FormField>
        <FormField label="Last name" htmlFor="lastName">
          <input id="lastName" name="lastName" autoComplete="off" value={values.lastName} onChange={text('lastName')} {...stylex.props(inputStyles.input)} />
        </FormField>
        <FormField label="Nickname" htmlFor="nickname" hint='What the family calls them, like "Lola Medy"'>
          <input id="nickname" name="nickname" autoComplete="off" value={values.nickname} onChange={text('nickname')} {...stylex.props(inputStyles.input)} />
        </FormField>
        <FormField label="Sex" htmlFor="sex" hint="Used for family labels like Mother or Son.">
          <select id="sex" name="sex" value={values.sex} onChange={text('sex')} {...stylex.props(inputStyles.input, isBad('sex') && inputStyles.bad)}>
            <option value="male">Male</option>
            <option value="female">Female</option>
            <option value="unknown">Unknown</option>
          </select>
        </FormField>
        <PartialDateInput
          name="birth"
          label="Birth date"
          hint="Only the year is needed. Add month and day if you know them."
          isInvalid={isBad('birth')}
          value={{ year: values.birthYear, month: values.birthMonth, day: values.birthDay, about: values.birthAbout }}
          onChange={(date) => {
            set('birthYear', date.year);
            set('birthMonth', date.month);
            set('birthDay', date.day);
            set('birthAbout', date.about);
          }}
        />
        <FormField label="Living?" htmlFor="livingStatus" hint='"Not sure" counts as living unless born more than 110 years ago.'>
          <select id="livingStatus" name="livingStatus" value={values.livingStatus} onChange={text('livingStatus')} {...stylex.props(inputStyles.input)}>
            <option value="living">Living</option>
            <option value="deceased">Deceased</option>
            <option value="unknown">Not sure</option>
          </select>
        </FormField>
        <PartialDateInput
          name="death"
          label="Death date"
          isInvalid={isBad('death')}
          value={{ year: values.deathYear, month: values.deathMonth, day: values.deathDay, about: values.deathAbout }}
          onChange={(date) => {
            set('deathYear', date.year);
            set('deathMonth', date.month);
            set('deathDay', date.day);
            set('deathAbout', date.about);
          }}
        />
        <FormField label="Address" hint="Relatives see only the city and country.">
          <input name="addressLine" aria-label="Street address" placeholder="Street" autoComplete="off" value={values.addressLine} onChange={text('addressLine')} {...stylex.props(inputStyles.input)} />
          <input name="city" aria-label="City" placeholder="City" autoComplete="off" value={values.city} onChange={text('city')} {...stylex.props(inputStyles.input, inputStyles.stacked)} />
          <input name="country" aria-label="Country" placeholder="Country" autoComplete="off" value={values.country} onChange={text('country')} {...stylex.props(inputStyles.input, inputStyles.stacked)} />
        </FormField>
        <div {...stylex.props(styles.actions)}>
          <Button variant="secondary" onClick={handleCancel}>
            Cancel
          </Button>
          <Button type="submit" isPending={isPending} pendingLabel="Saving…">
            Save
          </Button>
        </div>
      </form>
    </Card>
  );
}
