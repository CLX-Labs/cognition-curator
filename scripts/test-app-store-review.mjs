import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readdir, readFile, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { parse } from 'yaml';
import { iosIdentity } from './local-ios-release.mjs';
import { requireReviewCi, selectRelease, selectBuild, chooseVersions, assertPrepared, safeDiagnostics, runReview } from './app-store-review.mjs';

const env = { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/main',
  GITHUB_REPOSITORY: 'CLX-Labs/cognition-curator', APP_STORE_SUBMIT_FOR_REVIEW: 'true',
  APP_STORE_RELEASE_TAG: 'recollect/v9.0.0', EXPO_TOKEN: 'private-expo-value' };
const commit = 'a'.repeat(40);
const record = { tag: env.APP_STORE_RELEASE_TAG, version: '9.0.0', nativeVersion: '9.0.0', kind: 'native', commit,
  localRuntime: { ...iosIdentity, schema: 1, delivery: 'local-ios-store-upload', commit, nativeVersion: '9.0.0',
    runtimeVersion: 'b'.repeat(40), archiveSha256: 'c'.repeat(64), buildNumber: '12', uploadedAt: '2026-11-28T08:00:00Z' } };
const build = { id: 'build-12', type: 'builds', attributes: { version: '12', expired: false,
  processingState: 'VALID', usesNonExemptEncryption: false }, relationships: { preReleaseVersion: { data: { id: 'pre-9' } } } };
const buildResponse = () => ({ data: [structuredClone(build)], included: [{ id: 'pre-9', type: 'preReleaseVersions', attributes: { version: '9.0.0', platform: 'IOS' } }] });
const version = (id, versionString, appStoreState, buildId) => ({ id, type: 'appStoreVersions',
  attributes: { platform: 'IOS', versionString, appStoreState, releaseType: 'AFTER_APPROVAL', copyright: '2026 Collect Software' },
  relationships: { build: { data: { id: buildId } } } });
const live = version('live', '7.0.0', 'READY_FOR_SALE', 'build-10');
const review = { contactFirstName: 'Fictional', contactLastName: 'Reviewer', contactEmail: 'private@example.test',
  contactPhone: '1234567890', demoAccountRequired: false, notes: 'private review instructions' };
const notes = JSON.parse(await readFile(new URL('./app-store/release-notes.json', import.meta.url), 'utf8'))['9.0.0'];

test('only this repository main workflow can invoke review automation', () => {
  assert.doesNotThrow(() => requireReviewCi(env));
  for (const [key, value] of [['GITHUB_ACTIONS', 'false'], ['GITHUB_REF', 'refs/heads/feature/test'],
    ['GITHUB_REPOSITORY', 'another/app'], ['APP_STORE_SUBMIT_FOR_REVIEW', 'yes']])
    assert.throws(() => requireReviewCi({ ...env, [key]: value }));
});

test('only the latest native tag with exact signed-upload proof can be submitted', () => {
  assert.equal(selectRelease([record], record.tag), record);
  assert.throws(() => selectRelease([record], 'main'));
  assert.throws(() => selectRelease([{ ...record, kind: 'ota' }], record.tag));
  assert.throws(() => selectRelease([{ ...record, localRuntime: undefined }], record.tag));
  assert.throws(() => selectRelease([{ ...record, localRuntime: { ...record.localRuntime, teamId: 'OTHER' } }], record.tag));
  assert.throws(() => selectRelease([{ ...record, tag: 'recollect/v10.0.0' }, record], record.tag));
});

test('Apple build matching pins marketing version, platform, build number, processing and compliance', () => {
  assert.equal(selectBuild(buildResponse(), record).id, build.id);
  const wrongVersion = buildResponse(); wrongVersion.included[0].attributes.version = '8.0.0';
  assert.equal(selectBuild(wrongVersion, record), null);
  const processing = buildResponse(); processing.data[0].attributes.processingState = 'PROCESSING';
  assert.equal(selectBuild(processing, record), null);
  for (const [key, value] of [['expired', true], ['processingState', 'INVALID'], ['usesNonExemptEncryption', null]]) {
    const invalid = buildResponse(); invalid.data[0].attributes[key] = value;
    assert.throws(() => selectBuild(invalid, record));
  }
  const ambiguous = buildResponse(); ambiguous.data.push(structuredClone(build));
  assert.throws(() => selectBuild(ambiguous, record));
});

test('an unrelated editable or in-review version is preserved rather than renamed', () => {
  assert.equal(chooseVersions([live], '9.0.0').baseline.id, 'live');
  for (const status of ['PREPARE_FOR_SUBMISSION', 'READY_FOR_REVIEW', 'WAITING_FOR_REVIEW'])
    assert.throws(() => chooseVersions([live, version('other', '8.0.0', status, 'build-11')], '9.0.0'));
});

function rig({ corruptAssets = false, alreadySubmitted = false, prepareFailure = false } = {}) {
  let prepared = alreadySubmitted, submitted = alreadySubmitted;
  const commands = [], messages = [];
  const draft = () => version('draft', '9.0.0', submitted ? 'WAITING_FOR_REVIEW' : 'PREPARE_FOR_SUBMISSION', build.id);
  const get = async (path) => {
    if (path === '/v1/builds') return buildResponse();
    if (path === '/v1/apps/6749138102') return { data: { id: '6749138102', attributes: { bundleId: iosIdentity.bundleIdentifier } } };
    if (path === '/v1/appStoreVersions/live') return { data: live };
    if (path === '/v1/appStoreVersions/draft') return { data: draft() };
    if (path.endsWith('/appStoreReviewDetail')) return { data: { attributes: review } };
    throw new Error('Unexpected read');
  };
  get.list = async (path) => {
    if (path.endsWith('/appStoreVersions')) return [live, ...(prepared ? [draft()] : [])];
    if (path.endsWith('/appStoreVersionLocalizations')) {
      const isDraft = path.includes('/draft/');
      return [{ id: isDraft ? 'loc-draft' : 'loc-live', attributes: { locale: 'en-US', description: 'Approved description',
        keywords: 'learning', supportUrl: 'https://example.test/support', marketingUrl: null, promotionalText: null,
        whatsNew: isDraft ? notes['en-US'] : null } }];
    }
    if (path.endsWith('/appScreenshotSets')) return ['APP_IPHONE_67', 'APP_IPAD_PRO_3GEN_129'].map(type => ({
      id: `${path.includes('loc-draft') ? 'draft' : 'live'}-${type}`, attributes: { screenshotDisplayType: type },
    }));
    if (path.endsWith('/appScreenshots')) return [{ attributes: {
      assetDeliveryState: { state: 'COMPLETE' }, sourceFileChecksum: corruptAssets && path.includes('draft') ? 'changed' : 'original',
      fileName: 'approved.png', fileSize: 100,
    } }];
    throw new Error('Unexpected list');
  };
  const credentials = { keyId: 'KEYID', issuerId: 'issuer', keyP8: 'private-key-material' };
  return { commands, messages, get, credentials,
    dependencies: { history: async () => [record], credentialsLoader: async () => credentials,
      clientFactory: () => get, pause: async () => {}, log: message => messages.push(message),
      command: async (name, args, options) => {
        commands.push([name, args]);
        if (name === 'git') return { stdout: '' };
        assert.equal(name, 'bundle');
        assert.equal(options.env.EXPO_TOKEN, undefined);
        assert.equal((await stat(options.env.APP_STORE_API_KEY_PATH)).mode & 0o777, 0o600);
        const context = JSON.parse(await readFile(options.env.APP_STORE_CONTEXT_PATH, 'utf8'));
        assert.equal(context.buildId, build.id);
        assert.equal(context.buildNumber, '12');
        if (args.at(-1) === 'prepare_review') {
          if (prepareFailure) throw { stderr: 'Error: private@example.test private review instructions private-expo-value' };
          prepared = true;
        } else if (args.at(-1) === 'submit_review') submitted = true;
        else throw new Error('Unknown lane');
        return { stdout: '' };
      } },
  };
}

test('submission verifies prepared assets/build before invoking the final lane and confirms Apple state', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'review-test-'));
  try {
    const testRig = rig();
    const result = await runReview({ ...env, RUNNER_TEMP: directory }, testRig.dependencies);
    assert.equal(result.state, 'WAITING_FOR_REVIEW');
    assert.deepEqual(testRig.commands.filter(([name]) => name === 'bundle').map(([, args]) => args.at(-1)), ['prepare_review', 'submit_review']);
    assert.deepEqual(await readdir(directory), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('a changed screenshot blocks submission and cleans up ephemeral credentials', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'review-test-'));
  try {
    const testRig = rig({ corruptAssets: true });
    await assert.rejects(runReview({ ...env, RUNNER_TEMP: directory }, testRig.dependencies), /screenshot assets/);
    assert.equal(testRig.commands.filter(([name]) => name === 'bundle').length, 1);
    assert.deepEqual(await readdir(directory), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('read-only preflight and already submitted builds never invoke mutation lanes', async () => {
  for (const alreadySubmitted of [false, true]) {
    const testRig = rig({ alreadySubmitted });
    const result = await runReview({ ...env, APP_STORE_SUBMIT_FOR_REVIEW: 'false' }, testRig.dependencies);
    assert.equal(result.state, alreadySubmitted ? 'WAITING_FOR_REVIEW' : 'PREFLIGHT_ONLY');
    assert.equal(testRig.commands.filter(([name]) => name === 'bundle').length, 0);
  }
});

test('failed preparation does not submit, leak private diagnostics, or leave a key file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'review-test-'));
  try {
    const testRig = rig({ prepareFailure: true });
    await assert.rejects(runReview({ ...env, RUNNER_TEMP: directory }, testRig.dependencies), /prepare_review failed/);
    const output = testRig.messages.join('\n');
    for (const privateValue of [review.contactEmail, review.notes, env.EXPO_TOKEN]) assert.ok(!output.includes(privateValue));
    assert.equal(testRig.commands.filter(([name]) => name === 'bundle').length, 1);
    assert.deepEqual(await readdir(directory), []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('diagnostics suppress credential-shaped output', () => {
  const result = safeDiagnostics({ stderr: 'Error: bearer abc\nError: private@example.test\nError: eyJabc.def.ghi\nError: archive failed' }, env, {});
  assert.ok(!result.join('\n').includes('private@example.test'));
  assert.ok(!result.join('\n').includes('eyJabc.def.ghi'));
  assert.ok(result.some(line => line.includes('archive failed')));
});

test('workflow is explicit main-only CI using existing Expo auth, pinned tools and no binary upload', async () => {
  const workflow = parse(await readFile(new URL('../.github/workflows/recollect-app-store-review.yml', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(workflow.on), ['workflow_dispatch']);
  assert.equal(workflow.on.workflow_dispatch.inputs.submit_for_review.default, false);
  assert.equal(workflow.jobs.review.if, "github.ref == 'refs/heads/main'");
  assert.equal(workflow.jobs.review.environment, 'main');
  assert.equal(workflow.jobs.review.env.EXPO_TOKEN, undefined);
  assert.equal(workflow.jobs.review.steps.at(-1).env.EXPO_TOKEN, '${{ secrets.EXPO_TOKEN }}');
  assert.equal(workflow.jobs.review.steps.at(-1).run, 'node scripts/app-store-review.mjs');
  assert.ok(workflow.jobs.review.steps.some(step => step.run?.includes('eas-cli@24.12.1')));
});
