import type { Repository } from './repository';

export const AI_CONSENT_KEY = 'anthropicConsent.v1';
type Consent = { provider: 'Anthropic'; version: 1; grantedAt: string };
export const aiConsentListeners = new Map<string, Set<() => void>>();
/** What someone agrees to. Shown before the first request and in You. */
export const AI_CONSENT_TEXT = {
  sent: 'With your permission, Recollect sends your question or deck title, topic and generation prompt to Anthropic to suggest cards or answers. When expanding a deck, up to 40 existing card questions are included as context.',
  excluded:
    'Your profile and Apple sign-in identifiers are not intentionally included in the AI prompt.',
  control:
    'This is optional. Write and practice cards without AI. Permission applies to this signed-in account on this device. You can revoke it from your account screen, You; requests already sent cannot be recalled.',
};
export async function hasAIConsent(repository: Pick<Repository, 'getState'>) {
  const value = await repository.getState<Consent>(AI_CONSENT_KEY);
  return (
    value?.provider === 'Anthropic' && value.version === 1 && typeof value.grantedAt === 'string'
  );
}
export async function requireAIConsent(repository: Pick<Repository, 'getState'>) {
  if (!(await hasAIConsent(repository)))
    throw new Error(
      'Allow sharing with Anthropic before generating. Your cards can still be written and practiced without AI.',
    );
}
export async function saveAIConsent(
  repository: Pick<Repository, 'ownerId' | 'setState'>,
  allowed: boolean,
) {
  await repository.setState(
    AI_CONSENT_KEY,
    allowed
      ? ({
          provider: 'Anthropic',
          version: 1,
          grantedAt: new Date().toISOString(),
        } satisfies Consent)
      : null,
  );
  for (const notify of aiConsentListeners.get(repository.ownerId) ?? []) notify();
}
