import React, { useRef, useState } from 'react';
import { router } from 'expo-router';
import type { DeckShare } from '@recollect/contracts';
import {
  communityApi,
  otherParticipant,
  progressVisible,
  useCommunityResource,
} from './community-api';
import { DeckCover } from './deck-cover';
import {
  ActionRow,
  LinkRow,
  PickerRow,
  Section,
  Showcase,
  StatusRows,
  TextRow,
  ToggleRow,
  ValueRow,
} from './form';
import { FormCover } from './marketplace-ui';
import { downloadSharedDeck, publishSyncedDeck } from './shared-deck-sync';
import { useStore } from './store';

export function RecallConsent({
  value,
  onChange,
  disabled = false,
  name,
}: {
  value: boolean;
  onChange(value: boolean): void;
  disabled?: boolean;
  name: string;
}) {
  return (
    <Section footer="This shares past and future recall on the shared cards: remembered or unsure, answers, and review timelines. Your other decks stay private. You can turn this off at any time.">
      <ToggleRow
        title={'Share my detailed recall with ' + name}
        value={value}
        onChange={onChange}
        disabled={disabled}
      />
    </Section>
  );
}

/** Opens a shared deck. Its value says what is left to do. */
export function SharedDeckRow({ share, ownerId }: { share: DeckShare; ownerId: string }) {
  const outgoing = share.sender.id === ownerId;
  const person = otherParticipant(share, ownerId);
  return (
    <LinkRow
      title={share.deck.name}
      detail={(outgoing ? 'To ' : 'From ') + person.name}
      media={<DeckCover deck={share.deck} width={36} />}
      value={share.acceptedAt ? undefined : outgoing ? 'Waiting' : 'New'}
      label={
        'View shared deck ' +
        share.deck.name +
        ', ' +
        (outgoing ? 'to ' : 'from ') +
        person.name +
        ', ' +
        (share.acceptedAt ? 'accepted' : outgoing ? 'waiting for your friend' : 'new')
      }
      onPress={() => router.push({ pathname: '/shares/[id]', params: { id: share.id } })}
    />
  );
}

/** Sends a friend a copy of a deck. Content of a form page. */
export default function DeckSharing({ deckId }: { deckId: string }) {
  const { repository, sync } = useStore();
  const [friendId, setFriendId] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const operation = useRef<{ key: string; id: string } | null>(null);
  const community = useCommunityResource('share-deck:' + deckId, communityApi.overview);
  const friend = community.data?.friends.find((person) => person.id === friendId);
  const shares =
    community.data?.shares.filter(
      (share) => share.sourceDeckId === deckId || share.recipientDeckId === deckId,
    ) ?? [];
  async function submit() {
    if (!friend || !repository || community.busy) return;
    const key = deckId + ':' + friend.id + ':' + consent;
    if (operation.current?.key !== key) operation.current = { key, id: repository.newId() };
    const operationId = operation.current.id;
    const result = await community.run('share', async (ownerId) => {
      if (repository.ownerId !== ownerId) throw new Error('The signed-in account changed.');
      return publishSyncedDeck(repository, sync, () =>
        communityApi.createShare(ownerId, {
          operationId,
          friendId: friend.id,
          deckId,
          shareProgress: consent,
        }),
      );
    });
    if (result) {
      operation.current = null;
      setFriendId(null);
      setConsent(false);
      router.replace({ pathname: '/shares/[id]', params: { id: result.id } });
    }
  }
  return (
    <>
      <StatusRows
        loading={community.loading}
        error={community.error}
        retry={() => void community.refresh()}
      />
      {!!community.data && (
        <>
          <Section footer="Your friend gets their own copy. Their cards and review schedule are independent; later edits do not update either copy.">
            {community.data.friends.length ? (
              <PickerRow<string | null>
                title="Share with"
                options={[
                  { value: null, title: 'Choose a friend' },
                  ...community.data.friends.map((person) => ({
                    value: person.id,
                    title: person.name,
                  })),
                ]}
                selected={friendId}
                disabled={community.busy !== null}
                onSelect={(id) => {
                  setFriendId(id);
                  setConsent(false);
                }}
              />
            ) : (
              <LinkRow
                title="Invite a friend"
                icon="people"
                onPress={() => router.push('/friends')}
              />
            )}
          </Section>
          {!!friend && (
            <>
              <RecallConsent
                value={consent}
                onChange={setConsent}
                name={friend.name}
                disabled={community.busy !== null}
              />
              <Section>
                <ActionRow
                  title={'Share with ' + friend.name}
                  icon="share"
                  strong
                  loading={community.busy === 'share'}
                  disabled={community.busy !== null}
                  onPress={() => void submit()}
                />
              </Section>
            </>
          )}
          {!!shares.length && (
            <Section title="Shared copies">
              {shares.map((share) => (
                <SharedDeckRow key={share.id} share={share} ownerId={community.ownerId!} />
              ))}
            </Section>
          )}
        </>
      )}
    </>
  );
}

/** A deck between two friends: what it is, who sees whose recall, and its cards. */
export function SharedDeckPreview({ shareId, close }: { shareId: string; close(): void }) {
  const { data, repository, sync, refresh } = useStore();
  const detail = useCommunityResource('share:' + shareId, (ownerId) =>
    communityApi.detail(ownerId, shareId),
  );
  const [consent, setConsent] = useState(false);
  const [visible, setVisible] = useState(10);
  const share = detail.data?.share;
  const ownerId = detail.ownerId;
  const person = share && ownerId ? otherParticipant(share, ownerId) : null;
  const localCopy =
    share?.recipient.id === ownerId &&
    !!share.recipientDeckId &&
    data.decks.some((deck) => deck.id === share.recipientDeckId);
  async function accept() {
    const result = await detail.run('accept', async (owner) => {
      const accepted = await communityApi.acceptShare(owner, shareId, consent);
      await sync();
      await refresh();
      return accepted;
    });
    if (result) await detail.refresh();
  }
  async function toggle(enabled: boolean) {
    const result = await detail.run('permission', (owner) =>
      communityApi.permission(owner, shareId, enabled),
    );
    if (result) await detail.refresh();
  }
  async function download() {
    if (!repository || !share?.recipientDeckId) return;
    const deckId = share.recipientDeckId;
    await detail.run('download', async (owner) => {
      if (repository.ownerId !== owner) throw new Error('The signed-in account changed.');
      await downloadSharedDeck(repository, deckId, sync, refresh);
      return true;
    });
  }
  async function revoke() {
    const result = await detail.run('revoke', async (owner) => {
      await communityApi.revoke(owner, shareId);
      return true;
    });
    if (result) close();
  }
  const accepting = !!share && !share.acceptedAt && share.recipient.id === ownerId;
  return (
    <>
      {!!share && (
        <Showcase>
          <FormCover deck={share.deck} />
        </Showcase>
      )}
      <StatusRows
        loading={detail.loading}
        error={detail.error}
        retry={() => void detail.refresh()}
      />
      {!!share && !!ownerId && !!person && (
        <>
          <Section
            footer={
              (share.deck.description ? share.deck.description + '\n\n' : '') +
              'Snapshot shared ' +
              new Date(share.createdAt).toLocaleDateString() +
              '. Imported cards are independent copies with fresh review schedules. Changes to either library do not propagate.'
            }
          >
            <ValueRow title="Shared by" value={share.sender.name} />
            <ValueRow title="Cards" value={String(share.cardCount)} />
            {!!share.acceptedAt && (
              <ValueRow title="Accepted" value={new Date(share.acceptedAt).toLocaleDateString()} />
            )}
            {!share.acceptedAt && !accepting && <ValueRow title="Accepted" value="Not yet" />}
            {!!localCopy && (
              <LinkRow
                title="Open my copy"
                icon="library"
                onPress={() =>
                  router.push({ pathname: '/decks/[id]', params: { id: share.recipientDeckId! } })
                }
              />
            )}
          </Section>
          {!!share.acceptedAt &&
            share.recipient.id === ownerId &&
            !!share.recipientDeckId &&
            !localCopy && (
              <Section footer="If you removed your copy, syncing will keep that deletion. You can ask your friend for a new share.">
                <ActionRow
                  title="Sync to download my copy"
                  icon="sync"
                  disabled={detail.busy !== null}
                  loading={detail.busy === 'download'}
                  onPress={() => void download()}
                />
              </Section>
            )}
          <RecallConsent
            value={accepting ? consent : progressVisible(share, ownerId)}
            onChange={accepting ? setConsent : (value) => void toggle(value)}
            name={person.name}
            disabled={detail.busy !== null}
          />
          {accepting && (
            <Section>
              <ActionRow
                title="Add to my decks"
                icon="plus"
                strong
                loading={detail.busy === 'accept'}
                disabled={detail.busy !== null}
                onPress={() => void accept()}
              />
            </Section>
          )}
          {!!share.acceptedAt && (
            <Section
              title="Recall"
              footer={
                !progressVisible(share, person.id) &&
                person.name + ' is keeping their recall private for this deck.'
              }
            >
              <LinkRow
                title="Mine"
                icon="progress"
                label="My recall on these cards"
                onPress={() =>
                  router.push({ pathname: '/insights', params: { shareId, userId: ownerId } })
                }
              />
              {progressVisible(share, person.id) && (
                <LinkRow
                  title={person.name}
                  icon="people"
                  label={'View ' + person.name + '’s recall'}
                  onPress={() =>
                    router.push({
                      pathname: '/insights',
                      params: { shareId, userId: person.id, name: person.name },
                    })
                  }
                />
              )}
            </Section>
          )}
          <Section title="Cards">
            {detail.data!.cards.slice(0, visible).map((card) => (
              <TextRow
                key={card.id}
                title={card.front}
                detail={card.back + (card.hint ? '\nHint: ' + card.hint : '')}
              />
            ))}
            {visible < detail.data!.cards.length && (
              <ActionRow
                title={detail.data!.cards.length - visible + ' more'}
                onPress={() => setVisible((count) => count + 20)}
              />
            )}
          </Section>
          <Section footer="Stopping sharing immediately removes recall access for both of you. Imported copies stay in each library.">
            <ActionRow
              title="Stop sharing this deck"
              destructive
              loading={detail.busy === 'revoke'}
              disabled={detail.busy !== null}
              onPress={() => void revoke()}
            />
            {person.id !== ownerId && (
              <ActionRow
                title="Report this shared deck or person"
                destructive
                onPress={() =>
                  router.push({
                    pathname: '/report',
                    params: { userId: person.id, shareId, name: person.name },
                  })
                }
              />
            )}
          </Section>
        </>
      )}
    </>
  );
}
