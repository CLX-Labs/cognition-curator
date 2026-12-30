import React, { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import type { Deck } from '@recollect/contracts';
import { useStore } from './store';
import { reportError } from './ui';
import { AUTOMATIC_ICON, coverFor } from './covers';
import { CoverEditor } from './cover-editor';
import { chooseDeckPhoto } from './deck-photo';
import {
  ActionRow,
  FieldRow,
  FormScreen,
  Note,
  PickerRow,
  ReactNativeRow,
  Section,
  Showcase,
} from './form';
import { FormCover } from './marketplace-ui';
import { DeckCategoryPicker } from './review-settings-ui';
import { categoryForDeck } from '@recollect/contracts';

/** Name and cover of a new or existing deck, as a sheet. */
export default function DeckForm({ deck, categoryId }: { deck?: Deck; categoryId?: string }) {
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
      if (deck) router.back();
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
    <FormScreen
      title={deck ? 'Edit deck' : 'New deck'}
      left={[{ label: 'Cancel', icon: 'close', onPress: () => router.back() }]}
      right={[
        {
          label: deck ? 'Save changes' : 'Create deck',
          title: deck ? 'Save' : 'Create',
          prominent: true,
          disabled: !name.trim() || !id || busy !== null,
          onPress: () => void save(),
        },
      ]}
    >
      <Showcase>
        <FormCover deck={{ ...cover, name: cover.name || 'Your deck', imageDataUrl }} />
      </Showcase>
      <Section>
        <FieldRow
          label="Deck name"
          value={name}
          maxLength={200}
          autoFocus={!deck}
          editable={busy === null}
          onChangeText={setName}
        />
      </Section>
      <Section
        title="Cover"
        footer={
          !!deck &&
          'Shared copies use the cover from the snapshot you send. To change a published cover, choose “Update published copy” in Marketplace.'
        }
      >
        <ReactNativeRow>
          <CoverEditor
            deck={cover}
            disabled={busy !== null}
            onColor={setColor}
            onIcon={(value) => {
              setIcon(value);
              setImageDataUrl((current) => (current ? null : current));
            }}
          />
        </ReactNativeRow>
        <ActionRow
          title={imageDataUrl ? 'Change image' : 'Choose image'}
          icon="image"
          loading={busy === 'image'}
          disabled={busy !== null}
          onPress={() => void pickImage()}
        />
        {!!imageDataUrl && (
          <ActionRow
            title="Use drawing"
            icon="palette"
            disabled={busy !== null}
            onPress={() => {
              setImageDataUrl(null);
              setImageError(null);
            }}
          />
        )}
        {!!imageError && <Note tone="danger">{imageError}</Note>}
      </Section>
      {deck ? (
        <DeckCategoryPicker deckId={deck.id} />
      ) : (
        !!data?.reviewSettings?.categories.length && (
          <Section>
            <PickerRow<string | null>
              title="Category"
              options={[
                { value: null, title: 'Uncategorized' },
                ...data.reviewSettings.categories.map((item) => ({
                  value: item.id,
                  title: item.name,
                })),
              ]}
              selected={category}
              onSelect={setCategory}
              disabled={busy !== null}
            />
          </Section>
        )
      )}
      <Section title="Description">
        <FieldRow
          label="Description"
          placeholder="Optional"
          multiline
          maxLength={10000}
          value={description}
          editable={busy === null}
          onChangeText={setDescription}
        />
      </Section>
    </FormScreen>
  );
}
