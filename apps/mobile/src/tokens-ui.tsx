import React, { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import type { TokenWallet } from '@recollect/contracts';
import { useStore } from './store';
import { useAppActive } from './polling';
import { fetchTokenWallet, onTokenWalletChanged } from './tokens';
import { ActionRow, LinkRow, Note } from './form';
import { Text } from './ui';
import { plural } from './forecast';
import { useSharedStyles } from './shared-styles';

export function useTokenWallet(refreshKey?: string | number | boolean) {
  const { repository } = useStore();
  const owner = repository?.ownerId;
  const focused = useIsFocused();
  const active = useAppActive();
  const [snapshot, setSnapshot] = useState<{ owner: string; wallet: TokenWallet } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [revision, setRevision] = useState(0);
  const epoch = useRef(0);
  const refresh = useCallback(() => setRevision((value) => value + 1), []);
  useEffect(
    () =>
      onTokenWalletChanged((changedOwner) => {
        if (changedOwner === owner) refresh();
      }),
    [owner, refresh],
  );
  useEffect(() => {
    const current = ++epoch.current;
    setError(null);
    if (!owner || !focused || !active) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void fetchTokenWallet(owner)
      .then((wallet) => {
        if (epoch.current === current) setSnapshot({ owner, wallet });
      })
      .catch((cause) => {
        if (epoch.current === current)
          setError(cause instanceof Error ? cause.message : 'Connect to check your tokens.');
      })
      .finally(() => {
        if (epoch.current === current) setLoading(false);
      });
    return () => {
      ++epoch.current;
    };
  }, [owner, focused, active, refreshKey, revision]);
  return {
    wallet: snapshot && snapshot.owner === owner ? snapshot.wallet : null,
    error,
    loading,
    refresh,
  };
}

/** What keeping a suggestion costs. Absent unless tokens are switched on for this account. */
export function GenerationTokenNotice({ refreshKey }: { refreshKey?: string | number | boolean }) {
  const s = useSharedStyles();
  const { wallet } = useTokenWallet(refreshKey);
  if (!wallet?.enabled) return null;
  return (
    <Text style={s.caption}>
      {plural(wallet.available, 'token')} left. One token when you accept a generation. A set of
      cards counts as one generation. Failed or dismissed suggestions are free.
    </Text>
  );
}

/** The balance, as a row in You. */
export function TokenRow() {
  const { wallet, error, loading, refresh } = useTokenWallet();
  if (!wallet?.enabled) return null;
  return (
    <>
      <LinkRow
        icon="spark"
        title="Tokens"
        value={String(wallet.available)}
        label={'Manage tokens, ' + wallet.available + ' available'}
        onPress={() => router.push('/tokens')}
      />
      {error && (
        <>
          <Note tone="quiet">Connect to see your current balance.</Note>
          <ActionRow title="Check balance" icon="sync" loading={loading} onPress={refresh} />
        </>
      )}
    </>
  );
}
