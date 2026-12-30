import React from 'react';
import { router } from 'expo-router';
import { categoryForDeck } from '@recollect/contracts';
import { useStore } from './store';
import type { CadenceDraft } from './category-model';
import { ActionRow, FieldRow, Note, PickerRow, Section, ToggleRow } from './form';
import { reportError } from './ui';
import { useActionScope } from './use-action-scope';

const fields = [
  ['againDays', 'Not sure'],
  ['hardDays', 'Hard'],
  ['goodDays', 'I remember'],
  ['easyDays', 'Easy'],
  ['maxIntervalDays', 'Longest interval'],
] as const;

/** Days before a card returns after each response. */
export function CadenceEditor({
  value,
  onChange,
  valid,
  disabled = false,
}: {
  value: CadenceDraft;
  onChange(value: CadenceDraft): void;
  valid: boolean;
  disabled?: boolean;
}) {
  return (
    <>
      <Section
        title="Days until a card returns"
        footer="Use whole days from 1 to 3,650. Keep Not sure ≤ Hard ≤ I remember ≤ Easy ≤ Longest interval. Spacing changes apply after the next review. Cards already scheduled keep their due dates."
      >
        {fields.map(([key, label]) => (
          <FieldRow
            key={key}
            inline
            label={label}
            value={value[key]}
            keyboardType="number-pad"
            maxLength={4}
            editable={!disabled}
            onChangeText={(text) => onChange({ ...value, [key]: text.replace(/[^0-9]/g, '') })}
          />
        ))}
        {!valid && (
          <Note tone="danger">Check the spacing: use whole days in increasing order.</Note>
        )}
      </Section>
      <Section footer="Increase intervals as recall improves, up to your longest interval. Turn off to use the same number of days every time.">
        <ToggleRow
          title="Space out familiar cards"
          icon="progress"
          value={value.growIntervals}
          disabled={disabled}
          onChange={(growIntervals) => onChange({ ...value, growIntervals })}
        />
      </Section>
    </>
  );
}

/** A deck's category, saved as soon as it is chosen. */
export function DeckCategoryPicker({ deckId }: { deckId: string }) {
  return <DeckCategoryPickerSession key={deckId} deckId={deckId} />;
}

function DeckCategoryPickerSession({ deckId }: { deckId: string }) {
  const { data, repository, mutate } = useStore();
  const actionScope = useActionScope(repository?.ownerId);
  const [busy, setBusy] = React.useState(false);
  const saving = React.useRef(false);
  const category = categoryForDeck(data.reviewSettings, deckId);
  async function select(id: string | null) {
    const live = actionScope();
    if (!live() || !repository || saving.current) return;
    saving.current = true;
    setBusy(true);
    const owner = repository.ownerId;
    try {
      await mutate((repo) => {
        if (!live() || repo.ownerId !== owner) throw new Error('The signed-in account changed.');
        return repo.setDeckCategory(deckId, id);
      });
    } catch (error) {
      if (live()) reportError(error);
    } finally {
      if (live()) {
        saving.current = false;
        setBusy(false);
      }
    }
  }
  return (
    <Section>
      <PickerRow<string | null>
        title="Category"
        options={[
          { value: null, title: 'Uncategorized' },
          ...(data.reviewSettings?.categories ?? []).map(({ id, name }) => ({
            value: id,
            title: name,
          })),
        ]}
        selected={category?.id ?? null}
        onSelect={(id) => void select(id)}
        disabled={busy}
      />
      <ActionRow
        title="Manage categories"
        icon="sliders"
        onPress={() => router.push('/categories')}
      />
    </Section>
  );
}
