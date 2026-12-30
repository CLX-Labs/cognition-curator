import React, { useRef, useState } from 'react';
import { router } from 'expo-router';
import { useStore } from '../../src/store';
import { categorySummary } from '../../src/category-model';
import { ActionRow, FieldRow, FormScreen, LinkRow, Section } from '../../src/form';
import { reportError } from '../../src/ui';
import { plural } from '../../src/forecast';
import { useActionScope } from '../../src/use-action-scope';

/** Required by the category record; the interface does not display it. */
const CATEGORY_COLOR = '#DDD9E8';

export default function Categories() {
  const { repository, data, mutate } = useStore();
  const actionScope = useActionScope(repository?.ownerId);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const uncategorized = categorySummary(data, null);
  async function create() {
    const live = actionScope();
    if (!live() || !repository || !name.trim() || saving.current) return;
    const owner = repository.ownerId;
    const id = repository.newId();
    saving.current = true;
    setBusy(true);
    try {
      await mutate((repo) => {
        if (!live() || repo.ownerId !== owner) throw new Error('The signed-in account changed.');
        return repo.saveCategory({
          id,
          name: name.trim(),
          color: CATEGORY_COLOR,
          reviewEnabled: true,
          cadence: null,
        });
      });
      if (!live()) return;
      setName('');
      router.push({ pathname: '/categories/[id]', params: { id } });
    } catch (error) {
      if (live()) reportError(error);
    } finally {
      if (live()) {
        saving.current = false;
        setBusy(false);
      }
    }
  }
  const paused = data.reviewSettings?.reviewEnabled === false;
  return (
    <FormScreen title="Categories">
      {!!data.reviewSettings?.categories.length && (
        <Section>
          {data.reviewSettings.categories.map((category) => {
            const summary = categorySummary(data, category.id);
            const off = paused || !category.reviewEnabled;
            return (
              <LinkRow
                key={category.id}
                title={category.name}
                icon="library"
                value={
                  off
                    ? 'Paused'
                    : summary.due.length
                      ? summary.due.length + ' due'
                      : String(summary.decks.length)
                }
                label={
                  'Open ' +
                  category.name +
                  ', ' +
                  plural(summary.decks.length, 'deck') +
                  (off ? ', paused' : ', ' + summary.due.length + ' due')
                }
                onPress={() =>
                  router.push({ pathname: '/categories/[id]', params: { id: category.id } })
                }
              />
            );
          })}
        </Section>
      )}
      <Section>
        <LinkRow
          title="Uncategorized"
          icon="library"
          value={String(uncategorized.decks.length)}
          label={'View uncategorized decks, ' + plural(uncategorized.decks.length, 'deck')}
          onPress={() =>
            router.push({ pathname: '/categories/[id]', params: { id: 'uncategorized' } })
          }
        />
        <LinkRow
          title="Review rules"
          icon="sliders"
          value={paused ? 'Paused' : undefined}
          onPress={() => router.push('/review-settings')}
        />
      </Section>
      <Section title="New category">
        <FieldRow
          label="Category name"
          placeholder="Jeopardy trivia"
          maxLength={100}
          value={name}
          onChangeText={setName}
          editable={!busy}
          onSubmitEditing={() => void create()}
        />
        <ActionRow
          title="Create category"
          icon="plus"
          disabled={!name.trim() || busy}
          loading={busy}
          onPress={() => void create()}
        />
      </Section>
    </FormScreen>
  );
}
