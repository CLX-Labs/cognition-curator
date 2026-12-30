import { useEffect, useRef, useState } from 'react';
import type { Repository } from './repository';
import { Note, Section, ToggleRow } from './form';
import { AI_CONSENT_TEXT, aiConsentListeners, hasAIConsent, saveAIConsent } from './ai-consent';

export function useAIConsent(repository: Repository | null) {
  const [state, setState] = useState<{
    ownerId: string;
    allowed: boolean;
    loaded: boolean;
    error: string | null;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const scope = useRef(0);
  const reads = useRef(0);
  const inFlight = useRef(false);
  useEffect(() => {
    const epoch = ++scope.current;
    inFlight.current = false;
    setBusy(false);
    if (!repository) return;
    const refresh = () => {
      const read = ++reads.current;
      void hasAIConsent(repository)
        .then((allowed) => {
          if (scope.current === epoch && reads.current === read)
            setState({ ownerId: repository.ownerId, allowed, loaded: true, error: null });
        })
        .catch((cause) => {
          if (scope.current === epoch && reads.current === read)
            setState({
              ownerId: repository.ownerId,
              allowed: false,
              loaded: true,
              error: cause instanceof Error ? cause.message : 'Your AI permission could not load.',
            });
        });
    };
    const ownerListeners = aiConsentListeners.get(repository.ownerId) ?? new Set();
    ownerListeners.add(refresh);
    aiConsentListeners.set(repository.ownerId, ownerListeners);
    refresh();
    return () => {
      ++scope.current;
      ownerListeners.delete(refresh);
      if (!ownerListeners.size) aiConsentListeners.delete(repository.ownerId);
    };
  }, [repository]);
  async function setAllowed(allowed: boolean) {
    if (!repository || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    const epoch = scope.current;
    try {
      await saveAIConsent(repository, allowed);
    } catch (cause) {
      if (scope.current === epoch)
        setState({
          ownerId: repository.ownerId,
          allowed: false,
          loaded: true,
          error: cause instanceof Error ? cause.message : 'Your AI permission could not save.',
        });
    } finally {
      if (scope.current === epoch) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  }
  const current = state?.ownerId === repository?.ownerId;
  return {
    allowed: current ? (state?.allowed ?? false) : false,
    loaded: current ? (state?.loaded ?? false) : false,
    error: current ? (state?.error ?? null) : null,
    busy,
    setAllowed,
  };
}
/** The same permission in the account's settings, where it can be withdrawn. */
export function AIPermissionSection({ consent }: { consent: ReturnType<typeof useAIConsent> }) {
  return (
    <>
      <Section footer={AI_CONSENT_TEXT.control}>
        <ToggleRow
          title="Allow sharing with Anthropic"
          icon="spark"
          value={consent.allowed}
          disabled={!consent.loaded || consent.busy}
          onChange={(allowed) => void consent.setAllowed(allowed)}
        />
        {!!consent.error && <Note tone="danger">{consent.error}</Note>}
      </Section>
      <Section title="What is sent" footer={AI_CONSENT_TEXT.excluded}>
        <Note>{AI_CONSENT_TEXT.sent}</Note>
      </Section>
    </>
  );
}
