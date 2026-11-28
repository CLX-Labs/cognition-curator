import assert from 'node:assert/strict';
import test from 'node:test';
import { generateKeyPairSync, verify } from 'node:crypto';
import auth from './app-store-auth.cjs';

const { APP_STORE_TARGET: target, loadManagedCredentials, createAppleGet } = auth;
const issuer = '00000000-0000-4000-8000-000000000001';
const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const pem = privateKey.export({ format: 'pem', type: 'pkcs8' });
const values = { keyId: 'TESTKEY123', issuerId: issuer, keyP8: pem };

function fixture(edit = () => {}) {
  const documents = [];
  let secretReads = 0;
  const project = { id: target.projectId, slug: target.expoProject,
    fullName: `@${target.expoAccount}/${target.expoProject}`, ownerAccount: { name: target.expoAccount } };
  const identifiers = [{ id: 'apple-app-identifier', bundleIdentifier: target.bundleIdentifier }];
  const key = { id: 'assigned-key', keyIdentifier: values.keyId, issuerIdentifier: issuer, roles: ['ADMIN'],
    appleTeam: { appleTeamIdentifier: target.appleTeamId } };
  const assigned = { appleTeam: { appleTeamIdentifier: target.appleTeamId },
    appleAppIdentifier: { bundleIdentifier: target.bundleIdentifier }, appStoreConnectApiKeyForSubmissions: key };
  const metadata = { id: target.projectId, iosAppCredentials: [assigned] };
  edit({ project, identifiers, key, assigned, metadata });
  return {
    get secretReads() { return secretReads; }, documents,
    dependencies: {
      async query(document, variables) {
        documents.push({ document, variables });
        if (document.includes('RecollectReviewProject')) return { app: { byId: project } };
        if (document.includes('RecollectReviewIdentifier')) return { account: { byName: { appleAppIdentifiers: identifiers } } };
        if (document.includes('RecollectReviewAssignedKey')) return { app: { byFullName: metadata } };
        throw new Error('Unexpected query');
      },
      async getKey(id) {
        assert.equal(id, 'assigned-key'); ++secretReads;
        return { keyIdentifier: values.keyId, issuerIdentifier: issuer, keyP8: pem };
      },
    },
  };
}

test('loads only the exact project assigned review-capable key after identity checks', async () => {
  const f = fixture();
  assert.deepEqual(await loadManagedCredentials({ dependencies: f.dependencies }), { ...values, roles: ['ADMIN'] });
  assert.equal(f.secretReads, 1);
  assert.equal(f.documents[0].variables.appId, target.projectId);
  assert.equal(f.documents[1].variables.accountName, target.expoAccount);
  assert.equal(f.documents[1].variables.bundleIdentifier, target.bundleIdentifier);
  assert.equal(f.documents[2].variables.projectFullName, `@${target.expoAccount}/${target.expoProject}`);
  assert.ok(f.documents.every(({ document }) => !/mutation|distributionCertificate|provisioningProfile|keyP8/.test(document)));
});

test('App Manager is an allowed review role', async () => {
  const f = fixture(({ key }) => { key.roles = ['APP_MANAGER']; });
  assert.equal((await loadManagedCredentials({ dependencies: f.dependencies })).roles[0], 'APP_MANAGER');
});

for (const [name, edit] of [
  ['project UUID', ({ project }) => { project.id = 'another'; }],
  ['account', ({ project }) => { project.ownerAccount.name = 'work'; }],
  ['project slug', ({ project }) => { project.slug = 'another'; }],
  ['full project name', ({ project }) => { project.fullName = '@work/recollect-ai'; }],
  ['identifier ambiguity', ({ identifiers }) => { identifiers.push({ ...identifiers[0] }); }],
  ['bundle', ({ assigned }) => { assigned.appleAppIdentifier.bundleIdentifier = 'another.bundle'; }],
  ['credential ambiguity', ({ metadata }) => { metadata.iosAppCredentials.push(metadata.iosAppCredentials[0]); }],
  ['credential team', ({ assigned }) => { assigned.appleTeam.appleTeamIdentifier = 'ANOTHERTEAM'; }],
  ['key team', ({ key }) => { key.appleTeam.appleTeamIdentifier = 'ANOTHERTEAM'; }],
  ['individual key without issuer', ({ key }) => { key.issuerIdentifier = null; }],
  ['upload-only role', ({ key }) => { key.roles = ['DEVELOPER']; }],
  ['unknown role', ({ key }) => { key.roles = ['UNKNOWN']; }],
]) test(`rejects mismatched ${name} before private key retrieval`, async () => {
  const f = fixture(edit);
  await assert.rejects(loadManagedCredentials({ dependencies: f.dependencies }), { name: 'AppStoreAuthError' });
  assert.equal(f.secretReads, 0);
});

test('fails closed when the returned private-key record differs from the assigned metadata', async () => {
  const f = fixture();
  f.dependencies.getKey = async () => ({ keyIdentifier: 'OTHERKEY', issuerIdentifier: issuer, keyP8: pem });
  await assert.rejects(loadManagedCredentials({ dependencies: f.dependencies }), { code: 'ASSIGNED_KEY_DATA_MISMATCH' });
});

test('sanitizes CLI lookup failures rather than forwarding credentials in error diagnostics', async () => {
  const f = fixture();
  f.dependencies.query = async () => { throw new Error(`Bearer private-token ${pem}`); };
  await assert.rejects(loadManagedCredentials({ dependencies: f.dependencies }), error => {
    assert.equal(error.message, 'MANAGED_CREDENTIAL_LOOKUP_FAILED');
    assert.ok(!String(error.stack).includes('private-token'));
    assert.equal(error.cause, undefined);
    return true;
  });
});

test('GET signs a valid short-lived ES256 token and has no mutation/redirect option', async () => {
  const now = Date.parse('2026-11-28T12:00:00Z');
  let calls = 0;
  const get = createAppleGet(values, { now: () => now, fetcher: async (url, options) => {
    calls++;
    assert.equal(url.origin, 'https://api.appstoreconnect.apple.com');
    assert.equal(url.pathname, `/v1/apps/${target.appId}`);
    assert.equal(url.searchParams.get('include'), 'appStoreVersions');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.body, undefined);
    const [header, payload, signature] = options.headers.Authorization.slice(7).split('.');
    assert.deepEqual(JSON.parse(Buffer.from(header, 'base64url')), { alg: 'ES256', kid: values.keyId, typ: 'JWT' });
    const claims = JSON.parse(Buffer.from(payload, 'base64url'));
    assert.equal(claims.iss, issuer);
    assert.equal(claims.aud, 'appstoreconnect-v1');
    assert.equal(claims.iat, now / 1000 - 10);
    assert.equal(claims.exp, now / 1000 + 300);
    assert.ok(verify('sha256', Buffer.from(`${header}.${payload}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
    return { ok: true, status: 200, json: async () => ({ data: { id: target.appId } }) };
  } });
  assert.deepEqual(await get(`/v1/apps/${target.appId}`, { include: 'appStoreVersions' }), { data: { id: target.appId } });
  assert.equal(calls, 1);
});

test('rejects off-origin, credential-bearing and non-v1 paths before sending authorization', async () => {
  let calls = 0;
  const get = createAppleGet(values, { fetcher: async () => { calls++; throw new Error('Unexpected fetch'); } });
  for (const path of ['https://example.com/v1/apps', 'http://api.appstoreconnect.apple.com/v1/apps',
    'https://user:password@api.appstoreconnect.apple.com/v1/apps', '/v2/apps', '/v1/apps#fragment'])
    await assert.rejects(get(path), { code: 'APPLE_API_URL_REJECTED' });
  assert.equal(calls, 0);
});

test('pagination cannot forward the bearer token to an external next link', async () => {
  let calls = 0;
  const get = createAppleGet(values, { fetcher: async () => {
    calls++; return { ok: true, status: 200, json: async () => ({ data: [], links: { next: 'https://example.com/v1/leak' } }) };
  } });
  await assert.rejects(get.list('/v1/apps'), { code: 'APPLE_API_URL_REJECTED' });
  assert.equal(calls, 1);
});

test('pagination follows only bounded Apple pages and preserves initial query parameters', async () => {
  let calls = 0;
  const get = createAppleGet(values, { fetcher: async (url) => {
    calls++;
    if (calls === 1) assert.equal(url.searchParams.get('filter[app]'), target.appId);
    else assert.equal(url.searchParams.get('cursor'), 'next');
    return { ok: true, status: 200, json: async () => ({ data: [{ id: String(calls) }],
      links: { next: calls === 1 ? 'https://api.appstoreconnect.apple.com/v1/builds?cursor=next' : null } }) };
  } });
  assert.deepEqual(await get.list('/v1/builds', { 'filter[app]': target.appId }), [{ id: '1' }, { id: '2' }]);
});

test('HTTP failures expose only status and sanitized Apple error codes', async () => {
  const get = createAppleGet(values, { fetcher: async () => ({ ok: false, status: 403,
    json: async () => ({ errors: [{ code: 'FORBIDDEN', title: `Private ${pem}`, detail: 'secret' }, { code: 'Bearer secret' }] }) }) });
  await assert.rejects(get('/v1/apps'), error => {
    assert.equal(error.code, 'APPLE_API_READ_FAILED');
    assert.equal(error.status, 403);
    assert.deepEqual(error.appleErrorCodes, ['FORBIDDEN', 'UNSPECIFIED']);
    assert.ok(!JSON.stringify(error).includes('secret'));
    return true;
  });
});

test('optional absent resources return null and network failures are sanitized', async () => {
  const absent = createAppleGet(values, { fetcher: async () => ({ ok: false, status: 404 }) });
  assert.equal(await absent('/v1/apps/absent', {}, { optional: true }), null);
  const failed = createAppleGet(values, { fetcher: async () => { throw new Error(`Bearer private-token ${pem}`); } });
  await assert.rejects(failed('/v1/apps'), { code: 'APPLE_API_READ_FAILED', message: 'APPLE_API_READ_FAILED' });
});

test('invalid or non-ES256 key material never starts a request', () => {
  assert.throws(() => createAppleGet({ ...values, keyP8: 'not-a-key' }), { code: 'APPLE_API_CREDENTIALS_INVALID' });
  const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey.export({ format: 'pem', type: 'pkcs8' });
  assert.throws(() => createAppleGet({ ...values, keyP8: rsa }), { code: 'APPLE_API_CREDENTIALS_INVALID' });
});
