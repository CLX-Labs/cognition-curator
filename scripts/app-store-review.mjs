import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, writeFile, rm, appendFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';
import { readReleaseHistory } from './release-policy.mjs';
import { validLocalRuntimeProof } from './local-ios-release.mjs';
import { localBuildDiagnostics } from './release-delivery.mjs';
import auth from './app-store-auth.cjs';

const { APP_STORE_TARGET, loadManagedCredentials, createAppleGet } = auth;
const exec = promisify(execFile);
const appPath = `/v1/apps/${APP_STORE_TARGET.appId}`;
const root = fileURLToPath(new URL('../', import.meta.url));
const submittedStates = new Set(['WAITING_FOR_REVIEW', 'IN_REVIEW', 'PENDING_APPLE_RELEASE',
  'PENDING_DEVELOPER_RELEASE', 'ACCEPTED', 'PROCESSING_FOR_DISTRIBUTION', 'PROCESSING_FOR_APP_STORE',
  'READY_FOR_DISTRIBUTION', 'READY_FOR_SALE']);
const approvedStates = new Set(['READY_FOR_SALE', 'READY_FOR_DISTRIBUTION']);
const editableStates = new Set(['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW', 'DEVELOPER_REJECTED',
  'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY']);
const listingFields = ['description', 'keywords', 'marketingUrl', 'promotionalText', 'supportUrl'];
const reviewFields = ['contactFirstName', 'contactLastName', 'contactPhone', 'contactEmail',
  'demoAccountRequired', 'demoAccountName', 'demoAccountPassword', 'notes'];
const state = (version) => version?.attributes?.appVersionState ?? version?.attributes?.appStoreState;
const assert = (condition, message) => { if (!condition) throw new Error(message); };

export function requireReviewCi(env) {
  assert(env.GITHUB_ACTIONS === 'true' && env.GITHUB_REF === 'refs/heads/main' &&
    env.GITHUB_REPOSITORY === 'CLX-Labs/cognition-curator',
  'App Store review automation must run from main in this repository’s GitHub Actions.');
  assert(['true', 'false'].includes(env.APP_STORE_SUBMIT_FOR_REVIEW), 'Choose an explicit review submission mode.');
}

export function selectRelease(records, tag) {
  assert(/^recollect\/v\d+\.\d+\.\d+$/.test(tag ?? ''), 'Choose an exact Recollect release tag.');
  const record = records.find((item) => item.tag === tag);
  assert(record && record.kind === 'native' && validLocalRuntimeProof(record.localRuntime, record),
    'The requested tag must contain a verified, successfully uploaded native build.');
  assert(records.find((item) => item.kind === 'native')?.tag === tag,
    'Refusing to submit a superseded native release.');
  return record;
}

export function selectBuild(response, record) {
  const versions = new Map((response.included ?? []).filter((item) => item.type === 'preReleaseVersions')
    .map((item) => [item.id, item.attributes]));
  const matches = (response.data ?? []).filter((build) => {
    const version = versions.get(build.relationships?.preReleaseVersion?.data?.id);
    return build.attributes?.version === record.localRuntime.buildNumber &&
      version?.version === record.nativeVersion && version?.platform === 'IOS';
  });
  assert(matches.length <= 1, 'Apple returned ambiguous matching builds.');
  const build = matches[0];
  if (!build) return null;
  assert(build.attributes.expired === false, 'The verified build has expired in App Store Connect.');
  assert(!['FAILED', 'INVALID'].includes(build.attributes.processingState), 'Apple rejected processing of the verified build.');
  if (build.attributes.processingState !== 'VALID') return null;
  assert(build.attributes.usesNonExemptEncryption === false, 'The verified build needs export-compliance resolution.');
  return build;
}

export async function waitForBuild(get, record, { pause = sleep, attempts = 90 } = {}) {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const response = await get('/v1/builds', {
      'filter[app]': APP_STORE_TARGET.appId,
      'filter[version]': record.localRuntime.buildNumber,
      include: 'preReleaseVersion', limit: 200,
    });
    const build = selectBuild(response, record);
    if (build) return build;
    if (attempt + 1 < attempts) await pause(30_000);
  }
  throw new Error('Apple has not finished processing the exact uploaded build; rerun this workflow after processing completes.');
}

function versionNumber(version) { return version.attributes.versionString.split('.').map(Number); }
function newest(left, right) {
  const a = versionNumber(left), b = versionNumber(right);
  return b[0] - a[0] || b[1] - a[1] || b[2] - a[2];
}

export function chooseVersions(versions, version) {
  const ios = versions.filter((item) => item.attributes.platform === 'IOS');
  const targets = ios.filter((item) => item.attributes.versionString === version);
  assert(targets.length <= 1, 'More than one target App Store version exists.');
  const target = targets[0];
  const active = ios.filter((item) => item.id !== target?.id && !approvedStates.has(state(item)) &&
    !['REPLACED_WITH_NEW_VERSION', 'REMOVED_FROM_SALE', 'DEVELOPER_REMOVED_FROM_SALE'].includes(state(item)));
  assert(active.length === 0, 'An unrelated App Store draft or review is active; it was preserved.');
  const baseline = ios.filter((item) => approvedStates.has(state(item))).sort(newest)[0];
  assert(baseline, 'An approved App Store baseline is required to preserve the listing.');
  if (target) assert(submittedStates.has(state(target)) || editableStates.has(state(target)), 'The target version cannot be submitted in its current state.');
  return { baseline, target };
}

export async function versionSnapshot(get, versionId) {
  const version = (await get(`/v1/appStoreVersions/${versionId}`, { include: 'build' })).data;
  const localizations = await get.list(`/v1/appStoreVersions/${versionId}/appStoreVersionLocalizations`);
  const locales = {};
  for (const localization of localizations) {
    const assets = {};
    const sets = await get.list(`/v1/appStoreVersionLocalizations/${localization.id}/appScreenshotSets`);
    for (const set of sets) {
      const screenshots = await get.list(`/v1/appScreenshotSets/${set.id}/appScreenshots`);
      if (!screenshots.length) continue;
      assert(screenshots.every((shot) => shot.attributes.assetDeliveryState?.state === 'COMPLETE' &&
        shot.attributes.sourceFileChecksum), 'Approved screenshots must be fully processed and verifiable.');
      assets[set.attributes.screenshotDisplayType] = screenshots.map((shot) => ({
        checksum: shot.attributes.sourceFileChecksum,
        name: shot.attributes.fileName,
        size: shot.attributes.fileSize,
      }));
    }
    locales[localization.attributes.locale] = { attributes: localization.attributes, assets };
  }
  const review = (await get(`/v1/appStoreVersions/${versionId}/appStoreReviewDetail`, {}, { optional: true }))?.data ?? null;
  return { version, locales, review: review?.attributes ?? null };
}

export function assertPrepared(baseline, target, context) {
  assert(target.version.attributes.versionString === context.version && target.version.attributes.platform === 'IOS' &&
    target.version.relationships?.build?.data?.id === context.buildId, 'The draft does not select the exact verified version and build.');
  assert(target.version.attributes.releaseType === context.releaseType, 'The existing automatic release policy was not preserved.');
  assert(target.version.attributes.copyright === baseline.version.attributes.copyright, 'Approved copyright metadata changed.');
  const locales = Object.keys(baseline.locales).sort();
  assert(JSON.stringify(locales) === JSON.stringify(Object.keys(target.locales).sort()), 'Approved listing locales changed.');
  for (const locale of locales) {
    const source = baseline.locales[locale], destination = target.locales[locale];
    assert(listingFields.every((field) => source.attributes[field] === destination.attributes[field]), 'Approved listing text changed.');
    const types = Object.keys(source.assets);
    assert(types.some((type) => type.includes('IPHONE')) && types.some((type) => type.includes('IPAD')),
      'Approved iPhone and iPad screenshots are required.');
    const ordered = (assets) => Object.entries(assets).sort(([a], [b]) => a.localeCompare(b));
    assert(JSON.stringify(ordered(source.assets)) === JSON.stringify(ordered(destination.assets)), 'Approved screenshot assets or order changed.');
    assert(destination.attributes.whatsNew === context.releaseNotes[locale], 'Release notes do not match this release.');
  }
  assert(baseline.review && target.review && reviewFields.every((field) =>
    (baseline.review[field] ?? null) === (target.review[field] ?? null)), 'Private App Review details were not preserved.');
  assert(['contactFirstName', 'contactLastName', 'contactEmail', 'contactPhone'].every((field) =>
    typeof target.review[field] === 'string' && target.review[field].trim()), 'App Review contact details are incomplete.');
}

export function safeDiagnostics(error, env, credentials, review = {}) {
  const privateValues = { ...env, PRIVATE_API_KEY: credentials?.keyP8 ?? '' };
  for (const [field, value] of Object.entries(review))
    if (typeof value === 'string') privateValues[`PRIVATE_REVIEW_${field}`] = value;
  return localBuildDiagnostics(error, privateValues).map((line) => line
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[email redacted]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[token redacted]')
    .replace(/\b[A-Za-z0-9+/_=-]{50,}\b/g, '[data redacted]'));
}

export async function runReview(env, {
  history = readReleaseHistory,
  credentialsLoader = loadManagedCredentials,
  clientFactory = createAppleGet,
  command = exec,
  pause = sleep,
  log = console.log,
} = {}) {
  requireReviewCi(env);
  const record = selectRelease(await history(), env.APP_STORE_RELEASE_TAG);
  await command('git', ['merge-base', '--is-ancestor', record.commit, 'HEAD'], { cwd: root });
  const notes = JSON.parse(await readFile(new URL('./app-store/release-notes.json', import.meta.url), 'utf8'))[record.nativeVersion];
  assert(notes && Object.values(notes).every((value) => typeof value === 'string' && value.trim() && value.length <= 4000),
    'Reviewed release notes must be committed for this exact native version.');
  const credentials = await credentialsLoader({ easCliRoot: env.EAS_CLI_ROOT, env });
  const get = clientFactory(credentials);
  const app = (await get(appPath)).data;
  assert(app?.id === APP_STORE_TARGET.appId && app.attributes.bundleId === APP_STORE_TARGET.bundleIdentifier,
    'Apple app identity does not match the verified release.');
  const build = await waitForBuild(get, record, { pause });
  const versions = await get.list(`${appPath}/appStoreVersions`);
  const { baseline, target } = chooseVersions(versions, record.nativeVersion);
  if (target && submittedStates.has(state(target))) {
    const existing = await versionSnapshot(get, target.id);
    assert(existing.version.relationships?.build?.data?.id === build.id, 'An already-submitted version selects another build.');
    log(`Confirmed ${record.nativeVersion} (${record.localRuntime.buildNumber}): ${state(target)}.`);
    return { version: record.nativeVersion, buildNumber: record.localRuntime.buildNumber, state: state(target) };
  }
  const approved = await versionSnapshot(get, baseline.id);
  assert(Object.keys(approved.locales).every((locale) => notes[locale]) &&
    Object.keys(notes).every((locale) => approved.locales[locale]), 'Release notes must cover exactly the approved listing locales.');
  assert(baseline.attributes.releaseType === 'AFTER_APPROVAL', 'The approved release policy needs explicit handling before automation.');
  const context = { appId: APP_STORE_TARGET.appId, bundleIdentifier: APP_STORE_TARGET.bundleIdentifier,
    version: record.nativeVersion, buildId: build.id, buildNumber: record.localRuntime.buildNumber,
    baselineVersionId: baseline.id, releaseType: 'AFTER_APPROVAL', releaseNotes: notes };
  if (env.APP_STORE_SUBMIT_FOR_REVIEW === 'false') {
    log(`Preflight passed for ${context.version} (${context.buildNumber}); no Apple data changed.`);
    return { ...context, state: 'PREFLIGHT_ONLY' };
  }
  const directory = await mkdtemp(join(env.RUNNER_TEMP || tmpdir(), 'recollect-app-review-'));
  try {
    const keyPath = join(directory, 'apple-api-key.json'), contextPath = join(directory, 'review-context.json');
    await writeFile(keyPath, JSON.stringify({ key_id: credentials.keyId, issuer_id: credentials.issuerId,
      key: credentials.keyP8, duration: 300, in_house: false }), { mode: 0o600 });
    await writeFile(contextPath, JSON.stringify(context), { mode: 0o600 });
    const childEnv = { ...env };
    delete childEnv.EXPO_TOKEN;
    const options = { cwd: join(root, 'scripts/app-store'), maxBuffer: 32 * 1024 * 1024, timeout: 15 * 60_000,
      env: { ...childEnv, APP_STORE_API_KEY_PATH: keyPath, APP_STORE_CONTEXT_PATH: contextPath,
        FASTLANE_SKIP_UPDATE_CHECK: '1', FASTLANE_HIDE_CHANGELOG: '1', FASTLANE_DISABLE_COLORS: '1',
        FASTLANE_OPT_OUT_USAGE: '1', FASTLANE_HIDE_TIMESTAMP: '1' } };
    async function lane(name) {
      try { await command('bundle', ['exec', 'fastlane', 'ios', name], options); }
      catch (error) {
        for (const line of safeDiagnostics(error, env, credentials, approved.review)) log(line);
        throw new Error(`App Store ${name} failed. No success was recorded; inspect the sanitized diagnostics.`);
      }
    }
    await lane('prepare_review');
    const drafts = await get.list(`${appPath}/appStoreVersions`);
    const prepared = chooseVersions(drafts, context.version).target;
    assert(prepared, 'Apple did not create the exact target draft.');
    assertPrepared(approved, await versionSnapshot(get, prepared.id), context);
    log(`Verified exact ${context.version} (${context.buildNumber}) draft and preserved approved listing assets.`);
    await lane('submit_review');
    for (let attempt = 0; attempt < 24; attempt++) {
      const final = (await get(`/v1/appStoreVersions/${prepared.id}`, { include: 'build' })).data;
      assert(final.relationships?.build?.data?.id === context.buildId, 'Submitted version no longer selects the exact build.');
      if (submittedStates.has(state(final))) {
        const result = { version: context.version, buildNumber: context.buildNumber, state: state(final), versionId: final.id };
        log(`Confirmed ${result.version} (${result.buildNumber}): ${result.state}.`);
        if (env.GITHUB_STEP_SUMMARY) await appendFile(env.GITHUB_STEP_SUMMARY,
          `\nApp Store **${result.version} (${result.buildNumber})**: **${result.state}**. Exact native release \`${record.tag}\`, commit \`${record.commit}\`. Approved listing assets preserved.\n`);
        return result;
      }
      await pause(10_000);
    }
    throw new Error('Apple has not confirmed Waiting for Review; check the exact version before retrying.');
  } finally { await rm(directory, { recursive: true, force: true }); }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runReview(process.env).catch((error) => {
    const code = error instanceof auth.AppStoreAuthError ? `${error.code}${error.status ? ` (HTTP ${error.status})` : ''}` : error.message;
    console.error(`App Store automation: ${code}`);
    process.exitCode = 1;
  });
}
