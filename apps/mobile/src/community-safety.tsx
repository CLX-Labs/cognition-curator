import { Alert } from 'react-native';
import { router } from 'expo-router';
import { blockedUsersSchema } from '@recollect/contracts';
import { api } from './api';
import { useCommunityResource } from './community-api';
import { ActionRow, Section, StatusRows } from './form';

/** Report or block a person, for their page's menu. */
export function useFriendSafety({ userId, name }: { userId: string; name: string }) {
  const action = useCommunityResource('safety:' + userId, async () => true, false);
  const report = () => router.push({ pathname: '/report', params: { userId, name } });
  function block() {
    Alert.alert(
      'Block ' + name + '?',
      'This removes your connection, stops shared recall access, and prevents new invites or shares between you. Imported deck copies stay in your libraries. Unblocking will not restore the friendship.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () =>
            void action
              .run('block', async (ownerId) => {
                await api.request('/v1/community/blocks/' + encodeURIComponent(userId), {
                  ownerId,
                  method: 'POST',
                });
                return true;
              })
              .then((done) => {
                if (done) router.dismissTo('/friends');
              }),
        },
      ],
    );
  }
  return { report, block, error: action.error };
}

export function BlockedPeople() {
  const blocked = useCommunityResource('blocked-people', async (ownerId) =>
    blockedUsersSchema.parse(await api.request('/v1/community/blocks', { ownerId })),
  );
  async function unblock(id: string) {
    const result = await blocked.run(id, async (ownerId) => {
      await api.request('/v1/community/blocks/' + encodeURIComponent(id), {
        ownerId,
        method: 'DELETE',
      });
      return true;
    });
    if (result) await blocked.refresh();
  }
  return (
    <>
      <StatusRows
        loading={blocked.loading}
        error={blocked.error}
        retry={() => void blocked.refresh()}
      />
      <Section
        title={blocked.data?.users.length === 0 ? 'You have not blocked anyone' : undefined}
        footer="Unblocking allows a new invite. Previous friendships and sharing permissions stay removed."
      >
        {blocked.data?.users.map((user) => (
          <ActionRow
            key={user.id}
            title={'Unblock ' + user.name}
            icon="people"
            loading={blocked.busy === user.id}
            disabled={blocked.busy !== null}
            onPress={() => void unblock(user.id)}
          />
        ))}
      </Section>
    </>
  );
}
