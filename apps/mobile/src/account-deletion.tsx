import React, { useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { shareJSON } from './export';
import { ActionRow, FieldRow, FormBody, Note, Section, ValueRow, WebRow } from './form';
import { Sheet } from './sheet';
import { useStore } from './store';
import { Button, Text } from './ui';
import PublicLinks, { SUPPORT_URL } from './public-links';
import { services } from './services';
import { useSharedStyles } from './shared-styles';
import { useColors } from './theme';

export function AccountDeletionForm() {
  const { session, repository, data, requestAccountDeletion, deletionBusy } = useStore();
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  async function exportFirst() {
    if (!repository || exporting) return;
    setExporting(true);
    setError(null);
    try {
      await shareJSON('recollect-before-deletion', await repository.exportData());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The export could not finish.');
    } finally {
      setExporting(false);
    }
  }
  async function submit() {
    if (!session || confirmation !== 'DELETE' || deletionBusy) return;
    setError(null);
    try {
      await requestAccountDeletion(session.user.id);
    } catch (cause) {
      if ((cause as { code?: string }).code !== 'ERR_REQUEST_CANCELED')
        setError(cause instanceof Error ? cause.message : 'The request could not be confirmed.');
    }
  }
  if (!services.appleAccount)
    return (
      <Section
        title="On your iPhone or iPad"
        footer="Deleting an account needs a fresh confirmation from Sign in with Apple, which this phone does not have. Support can help if you no longer have an Apple device."
      >
        <Note>Open Recollect there and choose You, then Delete account.</Note>
        <WebRow title="Support" url={SUPPORT_URL} />
      </Section>
    );
  return (
    <>
      <Section
        title="Permanent"
        footer="After acceptance, this signed-in account’s current cards, drafts, profile cache and widget data are removed from this device. Permanent server deletion may remain pending while it is processed. This cannot be undone."
      >
        <Note>
          Request permanent deletion of this Recollect account and its library. Access is disabled
          when the server accepts the request. Friends lose shared recall access; independent deck
          copies they already imported remain theirs.
        </Note>
      </Section>
      <Section footer="Deleting your Recollect account does not cancel an Apple subscription. Cancel it in your Apple account settings before deleting this account. Unused tokens are removed with your account.">
        <WebRow
          title="Manage Apple subscriptions"
          url="https://apps.apple.com/account/subscriptions"
        />
      </Section>
      <Section footer="Files you exported and original legacy recovery stores are separate. They are not automatically erased because they may contain another account’s data. Contact support if you need help removing them.">
        {!!data.pending && (
          <Note tone="danger">
            {data.pending +
              ' unsynced changes will be removed from this device. Export a copy before continuing if you want to keep them.'}
          </Note>
        )}
        <ActionRow
          title="Export my library first"
          icon="share"
          loading={exporting}
          disabled={deletionBusy || exporting}
          onPress={() => void exportFirst()}
        />
      </Section>
      <Section title="Type DELETE to confirm">
        <FieldRow
          label="Type DELETE to confirm"
          placeholder="DELETE"
          value={confirmation}
          onChangeText={setConfirmation}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!deletionBusy}
          maxLength={6}
        />
        {!!error && <Note tone="danger">{error}</Note>}
        <ActionRow
          title="Confirm with Apple & request deletion"
          destructive
          loading={deletionBusy}
          disabled={confirmation !== 'DELETE' || deletionBusy || exporting}
          onPress={() => void submit()}
        />
      </Section>
    </>
  );
}

export function AccountDeletionRecoveryScreen() {
  const colors = useColors();
  const {
    deletionRecovery: record,
    deletionError,
    deletionBusy,
    retryAccountDeletion,
  } = useStore();
  if (!record) return null;
  const receipt = record.receipt;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.surface }}>
      <FormBody>
        <Section
          title={receipt ? 'Deletion request received' : 'Check your deletion request'}
          footer="Your other accounts and their local libraries are not removed."
        >
          <Note>
            {receipt
              ? receipt.status === 'completed'
                ? 'The server confirmed permanent account deletion. Finish removing its data from this device.'
                : 'Your account is disabled and permanent deletion is pending. We are removing its data from this device.'
              : 'The connection ended before the deletion request could be confirmed. Confirm with Apple to safely check or retry the same request. This screen will not guess whether deletion completed.'}
          </Note>
          {!!deletionError && <Note tone="danger">{deletionError}</Note>}
          <ActionRow
            title={receipt ? 'Finish removing local data' : 'Confirm with Apple & check request'}
            strong
            loading={deletionBusy}
            disabled={deletionBusy}
            onPress={() => void retryAccountDeletion()}
          />
          <ValueRow title="Reference" value={record.receipt?.requestId ?? record.operationId} />
        </Section>
        <Section>
          <PublicLinks />
        </Section>
      </FormBody>
    </SafeAreaView>
  );
}

/** What happened to a deleted account, one tap away on the welcome screen. */
export function DeletionReceiptNotice() {
  const colors = useColors();
  const s = useSharedStyles();
  const {
    deletionRecovery: record,
    deletionError,
    deletionBusy,
    retryAccountDeletion,
  } = useStore();
  const [open, setOpen] = useState(false);
  if (!record?.receipt || !record.localCleared) return null;
  const receipt = record.receipt;
  const completed = receipt.status === 'completed';
  return (
    <>
      <Button
        fit
        size="compact"
        variant="onDeep"
        icon="info"
        title={completed ? 'Account deleted' : 'Account deletion requested'}
        onPress={() => setOpen(true)}
      />
      <Sheet
        open={open}
        title={completed ? 'Your account was deleted' : 'Account deletion requested'}
        onClose={() => setOpen(false)}
      >
        <Text style={s.body}>
          {completed
            ? 'Permanent server deletion is complete. Its current Recollect library, sign-in and widget data were removed from this device.'
            : 'Your account is disabled. Its current Recollect library, sign-in and widget data were removed from this device. Permanent server deletion is still pending.'}
        </Text>
        <Text style={s.caption}>
          User-exported files and original legacy recovery stores are separate and may remain on
          this device. Support can help with those files.
        </Text>
        {!completed && (
          <>
            <Text style={s.caption}>
              {receipt.actionRequired === 'contact_support'
                ? 'Support needs to help finish this request. Use the support link on the welcome screen and include your request reference.'
                : receipt.actionRequired === 'reauthenticate'
                  ? 'Confirm with Apple again to help finish deletion of your Sign in with Apple connection.'
                  : 'The server will process this request. You can check its status with Apple.'}
            </Text>
            {receipt.estimatedCompletionDays !== null && (
              <Text style={s.caption}>
                Estimated completion: within {receipt.estimatedCompletionDays} days.
              </Text>
            )}
            <Button
              title="Check deletion status with Apple"
              variant="secondary"
              loading={deletionBusy}
              disabled={deletionBusy}
              onPress={() => void retryAccountDeletion()}
            />
          </>
        )}
        {!!deletionError && (
          <Text accessibilityRole="alert" style={[s.caption, { color: colors.danger }]}>
            {deletionError}
          </Text>
        )}
        <Text selectable style={s.caption}>
          Request reference: {receipt.requestId}
        </Text>
      </Sheet>
    </>
  );
}
