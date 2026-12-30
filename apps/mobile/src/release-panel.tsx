import React, { useRef, useState } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { ActionRow, Note, Section, ValueRow } from './form';
import { release, releaseLabel } from './release';
import { useAppUpdates } from './app-updates';
import { services } from './services';

/** The running release, for the welcome screen's help sheet. */
export const releaseStamp = releaseLabel(release.id, __DEV__, release.version);

export default function ReleasePanel() {
  const {
    currentlyRunning,
    pending,
    isChecking,
    isDownloading,
    enabled,
    check: checkUpdate,
    restart: applyUpdate,
    restarting,
  } = useAppUpdates();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const development = Platform.OS === 'web' || __DEV__;
  // The installed binary's number is independent of the changeable OTA manifest.
  const build = Constants.platform?.ios?.buildNumber ?? Constants.platform?.android?.versionCode;
  async function check() {
    if (!enabled || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const result = await checkUpdate();
      setMessage(
        result === 'ready'
          ? 'Your update is ready. Restart to use the new version.'
          : result === 'none'
            ? `You’re up to date for this build. New native releases appear in ${services.store}.`
            : 'The update could not be downloaded. Try again when connected.',
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not check for updates. Your running version is unchanged.',
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function restart() {
    if (!enabled || inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      await applyUpdate();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not restart. Close and reopen the app to apply the update.',
      );
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Section
        footer={!enabled && `App updates are available in your installed ${services.store} build.`}
      >
        <ValueRow title="Release" value={releaseLabel(release.id, development, release.version)} />
        {release.commit && <ValueRow title="Commit" value={release.commit.slice(0, 7)} />}
        {currentlyRunning.isEmergencyLaunch && (
          <Note tone="danger">
            An update failed to start. The app has returned to its built-in version.
          </Note>
        )}
        {message && <Note>{message}</Note>}
        {error && <Note tone="danger">{error}</Note>}
        {enabled &&
          (pending ? (
            <ActionRow
              title="Restart to apply update"
              icon="sync"
              strong
              loading={busy || restarting}
              onPress={() => void restart()}
            />
          ) : (
            <ActionRow
              title="Check for updates"
              icon="sync"
              loading={busy || isChecking || isDownloading}
              onPress={() => void check()}
            />
          ))}
      </Section>
      <Section title="Build">
        <ValueRow title="Native" value={Constants.expoConfig?.version ?? 'unknown'} />
        <ValueRow
          title={currentlyRunning.channel === 'testflight' ? 'TestFlight build' : 'Build'}
          value={String(build ?? (development ? 'development' : 'unknown'))}
        />
        <ValueRow
          title="Source"
          value={
            (development
              ? 'Development preview'
              : !Updates.isEnabled || currentlyRunning.isEmbeddedLaunch
                ? 'Included in this build'
                : 'Running an OTA update') +
            (currentlyRunning.channel ? ' · ' + currentlyRunning.channel : '')
          }
        />
        {currentlyRunning.updateId && <ValueRow title="Update" value={currentlyRunning.updateId} />}
      </Section>
    </>
  );
}
