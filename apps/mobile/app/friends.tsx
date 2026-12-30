import React, { useEffect, useState } from 'react';
import { Share } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { FriendInvite } from '@recollect/contracts';
import { communityApi, otherParticipant, useCommunityResource } from '../src/community-api';
import { SharedDeckRow } from '../src/deck-sharing';
import Avatar from '../src/avatar';
import { ActionRow, FieldRow, FormScreen, LinkRow, Note, Section, StatusRows } from '../src/form';
import { plural } from '../src/forecast';
import { friendInviteMessage, invitationCode } from '../src/friend-invite';

export default function FriendsScreen() {
  const params = useLocalSearchParams<{ invite?: string | string[] }>();
  const incomingCode = typeof params.invite === 'string' ? invitationCode(params.invite) : '';
  const community = useCommunityResource('community', communityApi.overview);
  const [code, setCode] = useState(incomingCode);
  const [invitation, setInvitation] = useState<{ ownerId: string; value: FriendInvite } | null>(
    null,
  );
  const [connected, setConnected] = useState<{ ownerId: string; name: string } | null>(null);
  useEffect(() => {
    if (params.invite !== undefined) setCode(incomingCode);
  }, [params.invite, incomingCode]);
  const savedInvite = invitation?.ownerId === community.ownerId ? invitation.value : null;
  async function invite() {
    const created = await community.run('invite', communityApi.invite);
    if (created && community.ownerId) {
      setInvitation({ ownerId: community.ownerId, value: created });
      await sendInvite(created);
      await community.refresh();
    }
  }
  async function sendInvite(value: FriendInvite) {
    await community.run('send', () =>
      Share.share({
        title: 'Learn together on Recollect',
        message: friendInviteMessage(value),
      }),
    );
  }
  async function accept() {
    const before = new Set(community.data?.friends.map((friend) => friend.id) ?? []);
    const result = await community.run('accept', (ownerId) =>
      communityApi.acceptInvite(ownerId, invitationCode(code)),
    );
    if (result) {
      setCode('');
      setConnected({
        ownerId: community.ownerId!,
        name: result.friends.find((friend) => !before.has(friend.id))?.name ?? 'Your friend',
      });
      await community.refresh();
    }
  }
  const inbox =
    community.data?.shares.filter((share) => share.recipient.id === community.ownerId) ?? [];
  const outbox =
    community.data?.shares.filter((share) => share.sender.id === community.ownerId) ?? [];
  return (
    <FormScreen
      title="Friends"
      refresh={community.refresh}
      right={[
        {
          label: 'More',
          icon: 'more',
          menu: [
            {
              items: [
                {
                  title: 'Blocked people',
                  icon: 'close',
                  onPress: () => router.push('/friends/blocked'),
                },
              ],
            },
          ],
        },
      ]}
    >
      <Section
        footer={
          savedInvite
            ? 'Expires ' +
              new Date(savedInvite.expiresAt).toLocaleDateString() +
              '. Anyone with this code can connect with you once.'
            : undefined
        }
      >
        <ActionRow
          title="Invite a friend"
          icon="share"
          strong
          loading={community.busy === 'invite' || community.busy === 'send'}
          disabled={community.busy !== null}
          onPress={() => void invite()}
        />
        {!!savedInvite && (
          <>
            <Note selectable>{savedInvite.code}</Note>
            <ActionRow
              title="Share this invite again"
              disabled={community.busy !== null}
              onPress={() => void sendInvite(savedInvite)}
            />
          </>
        )}
      </Section>
      <Section
        title="Have an invite?"
        footer="Accepting connects you as friends. Recall history stays private until you enable it for a shared deck."
      >
        <FieldRow
          label="Invite code or link"
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
          autoCorrect={false}
          editable={community.busy === null}
          maxLength={600}
        />
        {!!invitationCode(code) && (
          <ActionRow
            title="Accept friend invite"
            icon="check"
            loading={community.busy === 'accept'}
            disabled={community.busy !== null}
            onPress={() => void accept()}
          />
        )}
        {!!connected && connected.ownerId === community.ownerId && (
          <Note>{connected.name + ' is now in your friends.'}</Note>
        )}
      </Section>
      <StatusRows
        loading={community.loading && !community.data}
        error={community.error}
        retry={() => void community.refresh()}
      />
      {!!community.data?.friends.length && (
        <Section title="Your friends">
          {community.data.friends.map((friend) => {
            const decks = community.data!.shares.filter(
              (share) => otherParticipant(share, community.ownerId!).id === friend.id,
            ).length;
            return (
              <LinkRow
                key={friend.id}
                title={friend.name}
                label={'View ' + friend.name + ', ' + plural(decks, 'shared deck')}
                value={decks ? String(decks) : undefined}
                media={<Avatar name={friend.name} photoDataUrl={friend.photoDataUrl} size={40} />}
                onPress={() =>
                  router.push({ pathname: '/friends/[id]', params: { id: friend.id } })
                }
              />
            );
          })}
        </Section>
      )}
      {!!inbox.length && (
        <Section title="Shared with you">
          {inbox.map((share) => (
            <SharedDeckRow key={share.id} share={share} ownerId={community.ownerId!} />
          ))}
        </Section>
      )}
      {!!outbox.length && (
        <Section title="Shared by you">
          {outbox.map((share) => (
            <SharedDeckRow key={share.id} share={share} ownerId={community.ownerId!} />
          ))}
        </Section>
      )}
    </FormScreen>
  );
}
