import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { router } from 'expo-router';
import type { Deck } from '@recollect/contracts';
import { useStore } from './store';
import { Button, Field, Row, colors, reportError, s, Text } from './ui';
import { AUTOMATIC_ICON, coverFor } from './covers';
import { CoverEditor } from './cover-editor';
import { DeckCover } from './deck-cover';
import { chooseDeckPhoto } from './deck-photo';
import { CategoryChoices } from './review-settings-ui';
import { categoryForDeck } from '@recollect/contracts';

export default function DeckForm({
  deck,
  complete,
  categoryId,
}: {
  deck?: Deck;
  complete?(): void;
  categoryId?: string;
}) {
  const { repository, data, mutate } = useStore();
  const [baseline] = useState(deck);
  const [formOwner] = useState(repository?.ownerId);
  const [id] = useState(() => deck?.id ?? repository?.newId() ?? '');
  const [name, setName] = useState(deck?.name ?? '');
  const [category, setCategory] = useState<string | null>(
    () =>
      categoryId ?? (deck ? (categoryForDeck(data?.reviewSettings, deck.id)?.id ?? null) : null),
  );
  const [description, setDescription] = useState(deck?.description ?? '');
  const [color, setColor] = useState(deck?.color ?? null);
  const [icon, setIcon] = useState(deck?.icon ?? AUTOMATIC_ICON);
  const [imageDataUrl, setImageDataUrl] = useState(deck?.imageDataUrl);
  const [imageError, setImageError] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [busy, setBusy] = useState<'save' | 'image' | null>(null);
  const inFlight = useRef(false);
  const scope = useRef(0);
  const owner = useRef(repository?.ownerId);
  owner.current = repository?.ownerId;
  useEffect(() => {
    ++scope.current;
    inFlight.current = false;
    setBusy(null);
    return () => {
      ++scope.current;
    };
  }, [repository]);
  const cover = { id, name: name.trim(), color, icon };
  async function pickImage() {
    if (inFlight.current || owner.current !== formOwner) return;
    inFlight.current = true;
    const epoch = scope.current,
      expectedOwner = owner.current;
    setBusy('image');
    setImageError(null);
    try {
      const photo = await chooseDeckPhoto();
      if (photo && scope.current === epoch && owner.current === expectedOwner)
        setImageDataUrl(photo);
    } catch (cause) {
      if (scope.current === epoch && owner.current === expectedOwner)
        setImageError(
          cause instanceof Error ? cause.message : 'This image could not be opened. Try again.',
        );
    } finally {
      if (scope.current === epoch && owner.current === expectedOwner) {
        inFlight.current = false;
        setBusy(null);
      }
    }
  }
  async function save() {
    if (!id || !name.trim() || inFlight.current) return;
    if (owner.current !== formOwner) return;
    inFlight.current = true;
    const epoch = scope.current,
      expectedOwner = owner.current;
    setBusy('save');
    try {
      await mutate((repo) => {
        if (repo.ownerId !== formOwner || (baseline && baseline.ownerId !== repo.ownerId))
          throw new Error('The signed-in account changed. Open this deck again before saving.');
        const input = {
          id,
          name: name.trim(),
          description,
          // An automatic cover is settled when the deck is first saved.
          color: color ?? coverFor(cover).palette.ground,
          icon,
          ...(imageDataUrl === undefined ? {} : { imageDataUrl }),
          isSilenced: baseline?.isSilenced ?? false,
          silencedUntil: baseline?.silencedUntil ?? null,
        };
        // Existing deck categorization has its own immediate control. New deck
        // creation queues its membership in the same local transaction.
        return !deck && category
          ? repo.saveDeckInCategory(input, category, baseline)
          : repo.saveDeck(input, baseline);
      });
      if (scope.current !== epoch || owner.current !== expectedOwner) return;
      if (complete) complete();
      else router.replace({ pathname: '/decks/[id]', params: { id, arrived: 'true' } });
    } catch (error) {
      if (scope.current === epoch && owner.current === expectedOwner) reportError(error);
    } finally {
      if (scope.current === epoch && owner.current === expectedOwner) {
        inFlight.current = false;
        setBusy(null);
      }
    }
  }
  return (
    <View style={{ gap: 24 }}>
      <Field
        label="Deck name"
        placeholder="e.g. Spanish verbs or World history"
        value={name}
        maxLength={200}
        editable={busy === null}
        onChangeText={setName}
      />
      <View style={{ flexDirection: 'row', gap: 18 }}>
        <DeckCover
          deck={{ ...cover, name: cover.name || 'Your deck', imageDataUrl }}
          width={148}
          height={196}
        />
        <View style={{ flex: 1, justifyContent: 'flex-end', gap: 8 }}>
          <Button
            title={imageDataUrl ? 'Change image' : 'Choose image'}
            icon="image"
            variant="secondary"
            size="compact"
            loading={busy === 'image'}
            disabled={busy !== null}
            onPress={() => void pickImage()}
          />
          {!!imageDataUrl && (
            <Button
              title="Use drawing"
              variant="ghost"
              size="compact"
              disabled={busy !== null}
              onPress={() => {
                setImageDataUrl(null);
                setImageError(null);
              }}
            />
          )}
        </View>
      </View>
      {!!imageError && (
        <Text accessibilityRole="alert" style={[s.body, { color: colors.danger }]}>
          {imageError}
        </Text>
      )}
      <CoverEditor
        deck={cover}
        disabled={busy !== null}
        onColor={setColor}
        onIcon={(value) => {
          setIcon(value);
          setImageDataUrl((current) => (current ? null : current));
        }}
      />
      {!!deck && (
        <Text style={s.caption}>
          Shared copies use the cover from the snapshot you send. To change a published cover,
          choose “Update published copy.”
        </Text>
      )}
      {!deck && !!data?.reviewSettings?.categories.length && (
        <View style={{ gap: 8 }}>
          <Text style={s.label}>Category</Text>
          <CategoryChoices
            categories={data.reviewSettings.categories}
            selected={category}
            onSelect={setCategory}
            disabled={busy !== null}
          />
        </View>
      )}
      <View style={s.list}>
        <Row
          title="Description"
          detail={description.trim() ? undefined : 'Optional'}
          expanded={detailsOpen}
          onPress={() => setDetailsOpen((open) => !open)}
        />
      </View>
      {detailsOpen && (
        <Field
          label="Description"
          hideLabel
          placeholder="What do you want to learn?"
          multiline
          maxLength={10000}
          value={description}
          editable={busy === null}
          onChangeText={setDescription}
        />
      )}
      <Button
        title={deck ? 'Save changes' : 'Create deck'}
        disabled={!name.trim() || !id || busy !== null}
        loading={busy === 'save'}
        onPress={() => void save()}
      />
    </View>
  );
}
