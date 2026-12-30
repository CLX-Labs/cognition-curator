import React from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { categoryForDeck, type Category } from '@recollect/contracts';
import { useStore } from './store';
import { categorySummary, type CadenceDraft } from './category-model';
import { Button, Field, Panel, Row, Text, colors, reportError, s } from './ui';
import { nextReviewText, plural } from './forecast';
import { Shift } from './motion';
import { useActionScope } from './use-action-scope';

export function ReviewToggle({
  title,
  detail,
  value,
  onChange,
  disabled = false,
}: {
  title: string;
  detail?: string;
  value: boolean;
  onChange(value: boolean): void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      style={[s.between, { minHeight: 56, gap: 16, paddingVertical: 6 }]}
    >
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.label}>{title}</Text>
        {detail && <Text style={s.caption}>{detail}</Text>}
      </View>
      <View
        style={{
          width: 51,
          height: 31,
          borderRadius: 20,
          padding: 3,
          backgroundColor: value ? colors.accent : colors.bar,
        }}
      >
        <Shift on={value} distance={20}>
          <View
            style={{
              width: 25,
              height: 25,
              borderRadius: 13,
              backgroundColor: colors.background,
            }}
          />
        </Shift>
      </View>
    </Pressable>
  );
}
export function CadenceEditor({
  value,
  onChange,
  disabled = false,
}: {
  value: CadenceDraft;
  onChange(value: CadenceDraft): void;
  disabled?: boolean;
}) {
  const fields = [
    ['againDays', 'Not sure'],
    ['hardDays', 'Hard'],
    ['goodDays', 'I remember'],
    ['easyDays', 'Easy'],
    ['maxIntervalDays', 'Longest interval'],
  ] as const;
  return (
    <View style={{ gap: 18 }}>
      <Text style={s.body}>Choose the days before a card returns after each response.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {fields.map(([key, label]) => (
          <View key={key} style={{ width: '46%', flexGrow: 1 }}>
            <Field
              label={label + ' · days'}
              value={value[key]}
              keyboardType="number-pad"
              maxLength={4}
              editable={!disabled}
              onChangeText={(text) => onChange({ ...value, [key]: text.replace(/[^0-9]/g, '') })}
            />
          </View>
        ))}
      </View>
      <ReviewToggle
        title="Space out familiar cards"
        value={value.growIntervals}
        disabled={disabled}
        detail="Increase intervals as recall improves, up to your longest interval. Turn off to use the same number of days every time."
        onChange={(growIntervals) => onChange({ ...value, growIntervals })}
      />
      <Text style={s.caption}>
        Use whole days from 1 to 3,650. Keep Not sure ≤ Hard ≤ I remember ≤ Easy ≤ Longest interval.
      </Text>
      <Text style={s.caption}>
        Spacing changes apply after the next review. Cards already scheduled keep their due dates.
      </Text>
    </View>
  );
}
export function CategoryChoices({
  categories,
  selected,
  onSelect,
  disabled = false,
}: {
  categories: Category[];
  selected: string | null;
  onSelect(id: string | null): void;
  disabled?: boolean;
}) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[{ id: null, name: 'Uncategorized' }, ...categories].map((item) => (
        <Pressable
          key={item.id ?? 'uncategorized'}
          accessibilityRole="button"
          accessibilityLabel={item.name}
          accessibilityState={{ selected: selected === item.id, disabled }}
          disabled={disabled}
          onPress={() => onSelect(item.id)}
          style={{
            minHeight: 44,
            borderRadius: 12,
            paddingVertical: 11,
            paddingHorizontal: 14,
            backgroundColor: selected === item.id ? colors.ink : colors.surface,
          }}
        >
          <Text style={[s.label, selected === item.id && { color: colors.onInk }]}>
            {item.name}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
/** Every category with what is due in it. */
export function CategoryReviewRows() {
  const { data } = useStore();
  const categories = data.reviewSettings?.categories ?? [];
  if (!categories.length)
    return (
      <Text style={s.body}>
        Keep related decks together. Try “Jeopardy trivia” for history, science, and pop culture.
      </Text>
    );
  return (
    <View style={s.list}>
      {categories.map((category) => {
        const summary = categorySummary(data, category.id);
        const paused = data.reviewSettings?.reviewEnabled === false || !category.reviewEnabled;
        return (
          <Row
            key={category.id}
            title={category.name}
            detail={
              `${plural(summary.decks.length, 'deck')}, ${plural(summary.cards.length, 'card')}` +
              (!paused && !summary.due.length && summary.nextDue
                ? '. ' + nextReviewText(summary.nextDue)
                : '')
            }
            value={paused ? 'Paused' : summary.due.length ? summary.due.length + ' due' : undefined}
            label={'Open ' + category.name}
            onPress={() =>
              router.push({ pathname: '/categories/[id]', params: { id: category.id } })
            }
          />
        );
      })}
    </View>
  );
}

export function DeckCategoryPicker({ deckId }: { deckId: string }) {
  return <DeckCategoryPickerSession key={deckId} deckId={deckId} />;
}

function DeckCategoryPickerSession({ deckId }: { deckId: string }) {
  const { data, repository, mutate } = useStore();
  const actionScope = useActionScope(repository?.ownerId);
  const [open, setOpen] = React.useState(false);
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
      if (live()) setOpen(false);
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
    <Panel>
      <View style={s.between}>
        <View style={{ flex: 1 }}>
          <Text style={s.caption}>Category</Text>
          <Text style={s.rowTitle}>{category?.name ?? 'Uncategorized'}</Text>
        </View>
        <Button
          title={open ? 'Done' : 'Change'}
          variant="secondary"
          size="compact"
          disabled={busy}
          onPress={() => setOpen((value) => !value)}
        />
      </View>
      {open && (
        <>
          <CategoryChoices
            categories={data.reviewSettings?.categories ?? []}
            selected={category?.id ?? null}
            onSelect={(id) => void select(id)}
            disabled={busy}
          />
          <Button
            title="Create or manage categories"
            variant="secondary"
            size="compact"
            onPress={() => router.push('/categories')}
          />
        </>
      )}
      {!!category && (
        <Button
          title="Category reviews and spacing"
          variant="secondary"
          size="compact"
          onPress={() => router.push({ pathname: '/categories/[id]', params: { id: category.id } })}
        />
      )}
    </Panel>
  );
}
