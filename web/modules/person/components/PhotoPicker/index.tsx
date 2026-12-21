'use client';

import * as stylex from '@stylexjs/stylex';
import { useEffect, useRef, useState } from 'react';
import { colors, fontSize, radii, sizes, space } from '@/app/tokens.stylex';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { PHOTO_HEAD_BYTES, PHOTO_MESSAGES, type PhotoReason, photoProblem } from '@/modules/person/services/photoCheck';

type PhotoPickerProps = {
  /** The stored photo's thumbnail link, when editing a person who has one. */
  currentUrl?: string;
  /** A refusal from the API after the last save. */
  refusedReason?: PhotoReason;
  onChange: () => void;
};

const styles = stylex.create({
  hidden: { display: 'none' },
  chosen: { alignItems: 'center', display: 'flex', gap: space.sm },
  preview: {
    backgroundColor: colors.cover,
    borderRadius: radii.full,
    flexShrink: 0,
    height: sizes.avatarRow,
    objectFit: 'cover',
    width: sizes.avatarRow,
  },
  actions: { display: 'flex', flexGrow: 1, gap: space.xs },
  reason: { color: colors.danger, fontSize: fontSize.small, marginBlockStart: space.xxs },
});

/** "Choose a photo", a round preview with Change and Remove, and the refusal reason (E01-REQ-14). */
export function PhotoPicker({ currentUrl, refusedReason, onChange }: PhotoPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(currentUrl);
  const [isRemoved, setIsRemoved] = useState(false);
  const [reason, setReason] = useState<PhotoReason | undefined>(refusedReason);

  useEffect(() => {
    if (!previewUrl?.startsWith('blob:')) {
      return undefined;
    }
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleChoose = () => inputRef.current?.click();

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const head = new Uint8Array(await file.slice(0, PHOTO_HEAD_BYTES).arrayBuffer());
    const problem = photoProblem(file.size, head);
    if (problem) {
      event.target.value = '';
      setReason(problem);
      return;
    }
    setReason(undefined);
    setIsRemoved(false);
    setPreviewUrl(URL.createObjectURL(file));
    onChange();
  };

  const handleRemove = () => {
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    setPreviewUrl(undefined);
    setIsRemoved(Boolean(currentUrl));
    onChange();
  };

  return (
    <FormField label="Photo" optional hint="JPEG, PNG or HEIC, up to 20 MB">
      <input
        ref={inputRef}
        type="file"
        name="photo"
        accept="image/jpeg,image/png,image/heic,image/heif,.heic,.heif"
        aria-label="Photo file"
        onChange={handleFile}
        {...stylex.props(styles.hidden)}
      />
      <input type="hidden" name="removePhoto" value={isRemoved ? 'true' : 'false'} />
      {previewUrl ? (
        <div {...stylex.props(styles.chosen)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview or a signed link */}
          <img src={previewUrl} alt="Chosen photo" {...stylex.props(styles.preview)} />
          <div {...stylex.props(styles.actions)}>
            <Button variant="secondary" onClick={handleChoose}>
              Change
            </Button>
            <Button variant="secondary" onClick={handleRemove}>
              Remove
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" onClick={handleChoose}>
          Choose a photo
        </Button>
      )}
      {reason ? (
        <div role="alert" {...stylex.props(styles.reason)}>
          {PHOTO_MESSAGES[reason]}
        </div>
      ) : null}
    </FormField>
  );
}
