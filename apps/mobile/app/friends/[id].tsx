import React, { useEffect } from 'react';
import { Alert } from '../../src/alert';
import { router, useLocalSearchParams } from 'expo-router';
import {
  communityApi,
  progressVisible,
  sharesWith,
  useCommunityResource,
} from '../../src/community-api';
import { SharedDeckRow } from '../../src/deck-sharing';
import Avatar from '../../src/avatar';
import { FormScreen, LinkRow, Section, Showcase, StatusRows, ValueRow } from '../../src/form';
import { useFriendSafety } from '../../src/community-safety';

export default function FriendScreen() {
  const { id, shareId } = useLocalSearchParams<{ id: string; shareId?: string }>();
  const community = useCommunityResource('friend:' + id, communityApi.overview);
  // Links to one shared deck open it over its person.
  useEffect(() => {
    if (!shareId) return;
    router.setParams({ shareId: undefined });
    router.push({ pathname: '/shares/[id]', params: { id: shareId } });
  }, [shareId]);
  const friend = community.data?.friends.find((person) => person.id === id);
  const safety = useFriendSafety({ userId: id, name: friend?.name ?? 'this person' });
  const shares =
    community.data && community.ownerId ? sharesWith(community.data, community.ownerId, id) : [];
  const visibleRecall = shares.some((share) => share.acceptedAt && progressVisible(share, id));
  function remove() {
    if (!friend) return;
    Alert.alert(
      'Remove ' + friend.name + '?',
      'This stops access to all shared recall between you. Imported deck copies remain in each library. You can connect again with a new invite.',
      [
        { text: 'Keep friend', style: 'cancel' },
        {
          text: 'Remove friend',
          style: 'destructive',
          onPress: () =>
            void community
              .run('remove', async (ownerId) => {
                await communityApi.removeFriend(ownerId, id);
                return true;
              })
              .then((removed) => {
                if (removed) router.dismissTo('/friends');
              }),
        },
      ],
    );
  }
  return (
    <FormScreen
      title={friend?.name ?? 'Friend'}
      refresh={community.refresh}
      right={
        friend && [
          {
            label: 'More',
            icon: 'more',
            menu: [
              {
                items: [
                  { title: 'Report a concern', icon: 'alert', onPress: safety.report },
                  {
                    title: 'Remove friend',
                    icon: 'trash',
                    destructive: true,
                    onPress: remove,
                  },
                  {
                    title: 'Block ' + friend.name,
                    icon: 'close',
                    destructive: true,
                    onPress: safety.block,
                  },
                ],
              },
            ],
          },
        ]
      }
    >
      {!!friend && (
        <Showcase>
          <Avatar name={friend.name} photoDataUrl={friend.photoDataUrl} size={96} />
        </Showcase>
      )}
      <StatusRows
        loading={community.loading && !community.data}
        error={community.error ?? safety.error}
        retry={() => void community.refresh()}
      />
      {!!community.data && !friend && (
        <Section
          title="This connection is unavailable"
          footer="You may no longer be connected. Invite your friend again to share decks."
        >
          <LinkRow title="Friends" icon="people" onPress={() => router.dismissTo('/friends')} />
        </Section>
      )}
      {!!friend && (
        <>
          <Section
            footer={
              visibleRecall
                ? 'Recall reflects their own “I remember” and “Not sure” responses.'
                : friend.name + ' can enable detailed recall separately for each shared deck.'
            }
          >
            {visibleRecall ? (
              <LinkRow
                title="Recall"
                icon="progress"
                label={'View ' + friend.name + '’s recall'}
                onPress={() =>
                  router.push({
                    pathname: '/insights',
                    params: { friendId: id, name: friend.name },
                  })
                }
              />
            ) : (
              <ValueRow title="Recall" value="Private" />
            )}
          </Section>
          <Section
            title="Shared decks"
            footer="You each control your recall visibility. Turning it off removes your friend’s access to past and future reviews immediately. Editing a copied card makes its new content private."
          >
            {shares.map((share) => (
              <SharedDeckRow key={share.id} share={share} ownerId={community.ownerId!} />
            ))}
            {!shares.length && (
              <LinkRow
                title="Choose a deck to share"
                icon="library"
                onPress={() => router.dismissTo('/decks')}
              />
            )}
          </Section>
        </>
      )}
    </FormScreen>
  );
}
