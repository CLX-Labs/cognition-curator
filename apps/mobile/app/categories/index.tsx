import React, { useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import { useStore } from '../../src/store';
import { categorySummary } from '../../src/category-model';
import { CategoryReviewRows } from '../../src/review-settings-ui';
import { Back, Button, Field, Panel, Row, Screen, Text, reportError, s } from '../../src/ui';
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
  return (
    <Screen
      title="Categories"
      leading={<Back label="Library" />}
      subtitle="Group your decks and set the pace for each group."
    >
      <CategoryReviewRows />
      <View style={s.list}>
        <Row
          icon="sliders"
          title="Global review rules"
          detail="The spacing every category follows unless it has its own."
          onPress={() => router.push('/review-settings')}
        />
        <Row
          icon="library"
          title="Uncategorized"
          detail="These decks follow your global review rules."
          value={plural(uncategorized.decks.length, 'deck')}
          label="View uncategorized decks"
          onPress={() =>
            router.push({ pathname: '/categories/[id]', params: { id: 'uncategorized' } })
          }
        />
      </View>
      <Panel>
        <Text style={s.sectionTitle}>New category</Text>
        <Field
          label="Category name"
          placeholder="Jeopardy trivia"
          maxLength={100}
          value={name}
          onChangeText={setName}
          editable={!busy}
        />
        <Button
          title="Create category"
          disabled={!name.trim() || busy}
          loading={busy}
          onPress={() => void create()}
        />
      </Panel>
    </Screen>
  );
}
