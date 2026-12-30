import React, { useState } from 'react';

import { ActionRow, FormScreen, Note, Section, TextRow } from '../../src/form';
import type { LocalIssue } from '../../src/repository';
import { useStore } from '../../src/store';
import { reportError } from '../../src/ui';
import { Alert } from '../../src/alert';

/** Changes the server could not apply, each waiting for a choice. */
export default function SyncIssues() {
  const { data, mutate } = useStore();
  const [busy, setBusy] = useState(false);
  function resolve(issue: LocalIssue, action: 'server' | 'retry') {
    const title = action === 'server' ? 'Use the server version?' : 'Submit your version again?';
    const detail =
      action === 'server'
        ? 'This replaces the visible local version and its queued edits with the server version. A recovery copy of every replaced change remains in your export.'
        : 'This creates a new command based on the latest server version. The previous attempt stays in your recovery export. If another device changes the record again, you will be asked to resolve it.';
    Alert.alert(title, detail, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: action === 'server' ? 'Use server' : 'Retry my version',
        onPress: () => void settle(issue.id, action),
      },
    ]);
  }
  async function settle(id: LocalIssue['id'], action: 'server' | 'retry') {
    setBusy(true);
    try {
      await mutate((repo) => repo.resolveIssue(id, action));
    } catch (cause) {
      reportError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <FormScreen title="Needs attention">
      {!data.issues.length && <Section title="Nothing to resolve" />}
      {data.issues.map((issue) => {
        const { canonical, operation } = issue;
        const content = operation.payload;
        return (
          <Section
            key={issue.id}
            title={operation.type.replace('.', ' · ')}
            footer="Using the server version keeps a recovery copy of yours in your export."
          >
            <Note>{issue.message}</Note>
            {'name' in content && <TextRow title="Yours" detail={content.name} />}
            {'front' in content && (
              <TextRow title="Yours" detail={content.front + '\n' + content.back} />
            )}
            {canonical && (
              <TextRow
                title={canonical.deletedAt ? 'Server (deleted)' : 'Server'}
                detail={
                  'name' in canonical
                    ? canonical.name
                    : 'front' in canonical
                      ? canonical.front + '\n' + canonical.back
                      : 'Review rules and categories'
                }
              />
            )}
            <ActionRow
              title="Retry my version"
              icon="sync"
              disabled={busy}
              onPress={() => resolve(issue, 'retry')}
            />
            <ActionRow
              title="Use server version"
              icon="download"
              disabled={busy}
              onPress={() => resolve(issue, 'server')}
            />
          </Section>
        );
      })}
    </FormScreen>
  );
}
