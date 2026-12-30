import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { useIsFocused } from 'expo-router/react-navigation';
import type { TokenWallet } from '@recollect/contracts';
import { useStore } from './store';
import { useAppActive } from './polling';
import { fetchTokenWallet, onTokenWalletChanged } from './tokens';
import { Button, Panel, Row, s, Text } from './ui';
import { plural } from './forecast';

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

type Wallet = TokenWallet | null;

/** The balance beside a title. Absent unless tokens are switched on for this account. */
export function TokenCount({ wallet }: { wallet: Wallet }) {
  if (!wallet?.enabled) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={plural(wallet.available, 'token') + ' available. Open your tokens'}
      onPress={() => router.push('/tokens')}
      style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center' }, pressed && s.pressed]}
    >
      <Text style={s.body}>{plural(wallet.available, 'token')}</Text>
    </Pressable>
  );
}

export function GenerationTokenNotice({ refreshKey }: { refreshKey?: string | number | boolean }) {
  const { wallet } = useTokenWallet(refreshKey);
  if (!wallet?.enabled) return null;
  return (
    <View style={{ gap: 2 }}>
      <TokenCount wallet={wallet} />
      <Text style={s.caption}>
        One token when you accept a generation. A set of cards counts as one generation. Failed or
        dismissed suggestions are free.
      </Text>
    </View>
  );
}

export default function TokenBalancePanel() {
  const { wallet, error, loading, refresh } = useTokenWallet();
  if (!wallet?.enabled) return null;
  return (
    <Panel>
      <View style={s.list}>
        <Row
          icon="spark"
          title="Your tokens"
          detail="Spend one when you keep an AI generation. Your own cards and practice are free."
          value={String(wallet.available)}
          label="Manage tokens"
          onPress={() => router.push('/tokens')}
        />
      </View>
      {error && (
        <>
          <Text style={s.caption}>Connect to see your current balance.</Text>
          <Button
            title="Check balance"
            variant="secondary"
            size="compact"
            loading={loading}
            onPress={refresh}
          />
        </>
      )}
    </Panel>
  );
}
