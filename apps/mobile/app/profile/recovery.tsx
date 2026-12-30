import React, { useEffect, useState } from 'react';

import {
  importResponseSchema,
  type ImportRequest,
  type ImportResponse,
} from '@recollect/contracts';
import {
  exportLegacyStore,
  inspectLegacyStore,
  type LegacyExport,
  type LegacyInspection,
} from '../../modules/legacy-storage';
import { api, ApiError } from '../../src/api';
import { shareExistingFile } from '../../src/export';
import { ActionRow, FormScreen, Note, Section, ValueRow } from '../../src/form';
import { planMigration, type MigrationPlan } from '../../src/migration';
import { useStore } from '../../src/store';
import { reportError } from '../../src/ui';
import { Alert } from '../../src/alert';

type ImportWorkflow = {
  legacy: LegacyExport;
  plan: MigrationPlan;
  request: ImportRequest | null;
  result: ImportResponse | null;
};
const IMPORT_KEY = 'legacyImport';
/** Bringing cards over from the original app. Nothing is sent before it is confirmed. */
export default function RecoverLibrary() {
  const { session, repository, sync, refresh } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [inspection, setInspection] = useState<LegacyInspection | null>(null);
  const [workflow, setWorkflow] = useState<ImportWorkflow | null>(null);
  const [migrationError, setMigrationError] = useState<string | null>(null);
  const [recoveryBackup, setRecoveryBackup] = useState<string | null>(null);
  const [freshAuthRequired, setFreshAuthRequired] = useState(false);
  useEffect(() => {
    let active = true;
    void inspectLegacyStore()
      .then((result) => {
        if (active) setInspection(result);
      })
      .catch((cause) => {
        if (active) reportError(cause);
      });
    if (repository)
      void repository
        .getState<ImportWorkflow>(IMPORT_KEY)
        .then((saved) => {
          if (active) setWorkflow(saved);
        })
        .catch((cause) => {
          if (active) reportError(cause);
        });
    return () => {
      active = false;
    };
  }, [repository]);
  async function run(label: string, action: () => Promise<unknown>) {
    setBusy(label);
    try {
      await action();
    } catch (cause) {
      reportError(cause);
    } finally {
      setBusy(null);
    }
  }
  async function inspectAndExport() {
    if (!repository || !session) return;
    const legacy = await exportLegacyStore();
    if (legacy.status !== 'exported') {
      setMigrationError(legacy.message);
      setRecoveryBackup(legacy.backupFileUri ?? null);
      return;
    }
    const plan = planMigration(legacy, session.user.id, repository.newId());
    const next: ImportWorkflow = { legacy, plan, request: null, result: null };
    await repository.setState(IMPORT_KEY, next);
    setWorkflow(next);
    setMigrationError(null);
  }
  async function submitImport() {
    if (!repository || !workflow?.plan.request) return;
    setBusy('import');
    setMigrationError(null);
    try {
      const request = workflow.request ?? {
        ...workflow.plan.request,
        ownershipConfirmed: true,
      };
      const pending = { ...workflow, request };
      await repository.setState(IMPORT_KEY, pending);
      setWorkflow(pending);
      const result = importResponseSchema.parse(
        await api.request('/v1/imports', {
          method: 'POST',
          body: request,
          ownerId: repository.ownerId,
        }),
      );
      const complete = { ...pending, result };
      await repository.setState(IMPORT_KEY, complete);
      setWorkflow(complete);
      setFreshAuthRequired(false);
      await sync();
      await refresh();
    } catch (cause) {
      setMigrationError(
        cause instanceof Error
          ? cause.message
          : 'The import could not be completed. Your export and request are saved.',
      );
      if (
        cause instanceof ApiError &&
        (cause.code === 'reauthentication_required' ||
          cause.code === 'fresh_auth_required' ||
          cause.code === 'FRESH_AUTH_REQUIRED')
      )
        setFreshAuthRequired(true);
    } finally {
      setBusy(null);
    }
  }
  function confirmImport() {
    Alert.alert(
      'Is this your library?',
      'Import ' +
        workflow?.legacy.cards.length +
        ' cards into ' +
        (session?.user.email ?? session?.user.name ?? 'this signed-in account') +
        '? The device’s old account hints are not proof of ownership. Confirm only if these are your cards and you have reviewed the migration notes.',
      [
        { text: 'Review again', style: 'cancel' },
        { text: 'This is my library', onPress: () => void submitImport() },
      ],
    );
  }
  return (
    <FormScreen title="Old library">
      <Section footer="Recovery reads a protected copy of the original SwiftData store. It does not erase the original. You can export the copy and review ownership before any upload. An approved import sends the cards and their non-secret recovery archive, including original reviews, preferences, and pending sync records, to your configured server.">
        <Note>{inspection?.message ?? 'Checking for the original iOS library…'}</Note>
        {(inspection?.status === 'found' || inspection?.status === 'needs_recovery') &&
          !workflow && (
            <ActionRow
              title="Prepare a local recovery copy"
              icon="download"
              loading={busy === 'recovery'}
              onPress={() => void run('recovery', inspectAndExport)}
            />
          )}
        {!!migrationError && <Note tone="danger">{migrationError}</Note>}
        {!!recoveryBackup && (
          <ActionRow
            title="Export preserved database snapshot"
            icon="share"
            onPress={() => void run('backup', () => shareExistingFile(recoveryBackup))}
          />
        )}
      </Section>
      {!!workflow && (
        <>
          <Section>
            <ValueRow title="Original decks" value={String(workflow.legacy.decks.length)} />
            <ValueRow title="Original cards" value={String(workflow.legacy.cards.length)} />
            <ActionRow
              title="Export original library as JSON"
              icon="share"
              onPress={() =>
                void run('legacy-export', () =>
                  shareExistingFile(workflow.legacy.manifest.exportFileUri),
                )
              }
            />
            <ActionRow
              title="Export protected database snapshot"
              icon="share"
              onPress={() =>
                void run('legacy-backup', () =>
                  shareExistingFile(workflow.legacy.manifest.backupFileUri),
                )
              }
            />
          </Section>
          {(workflow.plan.notes.length > 0 || workflow.plan.problems.length > 0) && (
            <Section title="Migration notes">
              {workflow.plan.notes.map((note, index) => (
                <Note key={index} tone="quiet">
                  {note}
                </Note>
              ))}
              {workflow.plan.problems.map((problem, index) => (
                <Note key={'problem' + index} tone="danger">
                  {problem}
                </Note>
              ))}
            </Section>
          )}
          <Section
            footer={
              !workflow.plan.request &&
              'The source is preserved. Resolve these account or data issues before importing; this screen will not guess, discard records, or clamp your schedule.'
            }
          >
            {!workflow.result && workflow.plan.request && (
              <ActionRow
                title={workflow.request ? 'Retry the saved import' : 'Review ownership & import'}
                strong
                loading={busy === 'import'}
                disabled={busy !== null && busy !== 'import'}
                onPress={() => (workflow.request ? void submitImport() : confirmImport())}
              />
            )}
            {!workflow.request && !workflow.result && (
              <ActionRow
                title="Recheck the original library"
                icon="sync"
                disabled={busy !== null}
                onPress={() =>
                  void run('recheck', async () => {
                    if (repository) await repository.archive({ previousMigrationPlan: workflow });
                    await inspectAndExport();
                  })
                }
              />
            )}
            {freshAuthRequired && (
              <ActionRow
                title="Confirm your Apple sign-in again"
                onPress={() =>
                  void run('reauth', async () => {
                    await api.signInApple();
                    setFreshAuthRequired(false);
                  })
                }
              />
            )}
          </Section>
          {!!workflow.result && (
            <Section
              title={
                workflow.result.conflicts.length
                  ? 'Imported with records to reconcile'
                  : 'Import recorded by the server'
              }
              footer="Your original files and complete migration receipt remain available here and in your export. Synchronize to load the imported cards."
            >
              <Note>
                {workflow.result.importedDeckIds.length +
                  ' decks and ' +
                  workflow.result.importedCardIds.length +
                  ' cards imported. ' +
                  workflow.result.conflicts.length +
                  ' existing records were preserved without overwrite.'}
              </Note>
              {workflow.result.conflicts.map((conflict) => (
                <Note key={conflict.entity + conflict.id} tone="danger">
                  {conflict.entity + ' ' + conflict.id + ': ' + conflict.reason}
                </Note>
              ))}
            </Section>
          )}
        </>
      )}
    </FormScreen>
  );
}
