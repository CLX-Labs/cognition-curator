'use strict';

const { createRequire } = require('node:module');
const { createPrivateKey, sign } = require('node:crypto');
const { join } = require('node:path');

const PINNED_EAS_VERSION = '24.12.1';
const APPLE_API_ORIGIN = 'https://api.appstoreconnect.apple.com';
const APP_STORE_TARGET = Object.freeze({
  expoAccount: 'collectsoftware',
  expoProject: 'recollect-ai',
  projectId: '2d6f42f7-8c17-4f27-9c69-7ce868abdb74',
  bundleIdentifier: 'collect.software.cognition-curator',
  appleTeamId: 'KF8643NB33',
  appId: '6749138102',
});

class AppStoreAuthError extends Error {
  constructor(code, { status, appleErrorCodes } = {}) {
    super(code);
    this.name = 'AppStoreAuthError';
    this.code = code;
    if (status !== undefined) this.status = status;
    if (appleErrorCodes) this.appleErrorCodes = appleErrorCodes;
  }
}

const reject = (code) => { throw new AppStoreAuthError(code); };
const filled = (value) => typeof value === 'string' && value.trim().length > 0;
const safeCode = (value) => typeof value === 'string' && /^[A-Z0-9_.-]{1,100}$/.test(value) ? value : 'UNSPECIFIED';
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

// Use the same pinned CLI credential implementation as native delivery. Only the
// app's assigned submission key is read; build certificates are never queried.
function easDependencies(easCliRoot, env) {
  try {
    if (!filled(easCliRoot)) reject('EAS_CLI_ROOT_REQUIRED');
    const requireEas = createRequire(join(easCliRoot, 'package.json'));
    if (requireEas('./package.json').version !== PINNED_EAS_VERSION) reject('EAS_CLI_VERSION_MISMATCH');
    const { getExpoApiBaseUrl } = requireEas('./build/api');
    if (getExpoApiBaseUrl() !== 'https://api.expo.dev') reject('EXPO_API_ORIGIN_MISMATCH');
    const SessionManager = requireEas('./build/user/SessionManager').default;
    const { createGraphqlClient } = requireEas('./build/commandUtils/context/contextUtils/createGraphqlClient');
    const { withErrorHandlingAsync } = requireEas('./build/graphql/client');
    const { AppStoreConnectApiKeyQuery } = requireEas('./build/graphql/queries/AppStoreConnectApiKeyQuery');
    const gql = requireEas('graphql-tag').default;
    const session = new SessionManager({ setActor() {} });
    const accessToken = filled(env.EXPO_TOKEN) ? env.EXPO_TOKEN : null;
    const sessionSecret = accessToken ? null : session.getSessionSecret();
    if (!accessToken && !sessionSecret) reject('EXPO_CLI_NOT_AUTHENTICATED');
    const client = createGraphqlClient({ accessToken, sessionSecret });
    return {
      query: (document, variables) => withErrorHandlingAsync(client.query(gql(document), variables, {
        requestPolicy: 'network-only',
      }).toPromise()),
      getKey: (id) => AppStoreConnectApiKeyQuery.getByIdAsync(client, id),
    };
  } catch (error) {
    if (error instanceof AppStoreAuthError) throw error;
    // CLI exceptions can contain HTTP diagnostics. Never expose their raw data.
    throw new AppStoreAuthError('EAS_CLI_AUTH_INITIALIZATION_FAILED');
  }
}

async function loadManagedCredentials({ easCliRoot, env = process.env, dependencies } = {}) {
  try {
    const { query, getKey } = dependencies ?? easDependencies(easCliRoot, env);
    const projectData = await query(`query RecollectReviewProject($appId: String!) {
      app { byId(appId: $appId) { id slug fullName ownerAccount { id name } } }
    }`, { appId: APP_STORE_TARGET.projectId });
    const app = projectData.app?.byId;
    const fullName = `@${APP_STORE_TARGET.expoAccount}/${APP_STORE_TARGET.expoProject}`;
    if (!app || app.id !== APP_STORE_TARGET.projectId || app.slug !== APP_STORE_TARGET.expoProject ||
        app.fullName !== fullName || app.ownerAccount?.name !== APP_STORE_TARGET.expoAccount)
      reject('EXPO_PROJECT_IDENTITY_MISMATCH');

    const identifierData = await query(`query RecollectReviewIdentifier($accountName: String!, $bundleIdentifier: String!) {
      account { byName(accountName: $accountName) { appleAppIdentifiers(bundleIdentifier: $bundleIdentifier) { id bundleIdentifier } } }
    }`, { accountName: APP_STORE_TARGET.expoAccount, bundleIdentifier: APP_STORE_TARGET.bundleIdentifier });
    const identifiers = identifierData.account?.byName?.appleAppIdentifiers ?? [];
    if (identifiers.length !== 1 || identifiers[0].bundleIdentifier !== APP_STORE_TARGET.bundleIdentifier)
      reject('EXPO_APP_IDENTIFIER_AMBIGUOUS');

    const metadataData = await query(`query RecollectReviewAssignedKey($projectFullName: String!, $appleAppIdentifierId: String!) {
      app { byFullName(fullName: $projectFullName) {
        id
        iosAppCredentials(filter: { appleAppIdentifierId: $appleAppIdentifierId }) {
          appleTeam { appleTeamIdentifier }
          appleAppIdentifier { bundleIdentifier }
          appStoreConnectApiKeyForSubmissions {
            id issuerIdentifier keyIdentifier roles
            appleTeam { appleTeamIdentifier }
          }
        }
      } }
    }`, { projectFullName: fullName, appleAppIdentifierId: identifiers[0].id });
    const credentials = metadataData.app?.byFullName?.iosAppCredentials ?? [];
    if (metadataData.app?.byFullName?.id !== APP_STORE_TARGET.projectId || credentials.length !== 1)
      reject('ASSIGNED_CREDENTIAL_METADATA_AMBIGUOUS');
    const assigned = credentials[0];
    if (assigned.appleTeam?.appleTeamIdentifier !== APP_STORE_TARGET.appleTeamId ||
        assigned.appleAppIdentifier?.bundleIdentifier !== APP_STORE_TARGET.bundleIdentifier)
      reject('ASSIGNED_CREDENTIAL_IDENTITY_MISMATCH');
    const key = assigned.appStoreConnectApiKeyForSubmissions;
    if (!key?.id || !filled(key.keyIdentifier)) reject('NO_ASSIGNED_SUBMISSION_API_KEY');
    if (key.appleTeam && key.appleTeam.appleTeamIdentifier !== APP_STORE_TARGET.appleTeamId)
      reject('SUBMISSION_API_KEY_TEAM_MISMATCH');
    if (!uuid.test(key.issuerIdentifier ?? '')) reject('SUBMISSION_API_KEY_ISSUER_REQUIRED');
    if (!(key.roles ?? []).some(role => ['ADMIN', 'APP_MANAGER'].includes(role)))
      reject('SUBMISSION_API_KEY_REVIEW_ROLE_REQUIRED');

    const privateData = await getKey(key.id);
    if (privateData.keyIdentifier !== key.keyIdentifier || privateData.issuerIdentifier !== key.issuerIdentifier ||
        !filled(privateData.keyP8)) reject('ASSIGNED_KEY_DATA_MISMATCH');
    return { keyId: privateData.keyIdentifier, issuerId: privateData.issuerIdentifier,
      keyP8: privateData.keyP8, roles: [...key.roles] };
  } catch (error) {
    if (error instanceof AppStoreAuthError) throw error;
    throw new AppStoreAuthError('MANAGED_CREDENTIAL_LOOKUP_FAILED');
  }
}

function appleUrl(path, parameters) {
  let url;
  try {
    url = new URL(path, APPLE_API_ORIGIN);
  } catch {
    reject('APPLE_API_URL_REJECTED');
  }
  if (url.origin !== APPLE_API_ORIGIN || !url.pathname.startsWith('/v1/') || url.username || url.password || url.hash)
    reject('APPLE_API_URL_REJECTED');
  for (const [key, value] of Object.entries(parameters ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  return url;
}

/** A GET-only client: credentials and signed tokens are never logged or persisted. */
function createAppleGet(credentials, { fetcher = globalThis.fetch, now = Date.now, timeoutMs = 30_000 } = {}) {
  if (!filled(credentials?.keyId) || !uuid.test(credentials?.issuerId ?? '') || !filled(credentials?.keyP8))
    reject('APPLE_API_CREDENTIALS_INVALID');
  let privateKey;
  try {
    privateKey = createPrivateKey(credentials.keyP8);
    if (privateKey.asymmetricKeyType !== 'ec' || privateKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1')
      reject('APPLE_API_CREDENTIALS_INVALID');
  } catch {
    reject('APPLE_API_CREDENTIALS_INVALID');
  }
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  function authorization() {
    const seconds = Math.floor(now() / 1000);
    const header = encode({ alg: 'ES256', kid: credentials.keyId, typ: 'JWT' });
    const payload = encode({ iss: credentials.issuerId, iat: seconds - 10, exp: seconds + 300, aud: 'appstoreconnect-v1' });
    const input = `${header}.${payload}`;
    const signature = sign('sha256', Buffer.from(input), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
    return `Bearer ${input}.${signature}`;
  }
  async function get(path, parameters = {}, { optional = false } = {}) {
    const url = appleUrl(path, parameters);
    let response;
    try {
      response = await fetcher(url, { method: 'GET', redirect: 'error',
        headers: { Authorization: authorization(), Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      throw new AppStoreAuthError('APPLE_API_READ_FAILED');
    }
    if (optional && response.status === 404) return null;
    let body;
    try {
      body = await response.json();
    } catch {
      throw new AppStoreAuthError('APPLE_API_RESPONSE_INVALID', { status: response.status });
    }
    if (!response.ok) throw new AppStoreAuthError('APPLE_API_READ_FAILED', {
      status: response.status, appleErrorCodes: (Array.isArray(body.errors) ? body.errors : []).map(item => safeCode(item.code)),
    });
    return body;
  }
  get.list = async function list(path, parameters = {}) {
    const items = [];
    let next = path;
    for (let page = 0; next; page++) {
      if (page >= 20) reject('APPLE_API_PAGINATION_LIMIT');
      const body = await get(next, page === 0 ? { limit: '200', ...parameters } : {});
      if (!Array.isArray(body.data)) reject('APPLE_API_LIST_INVALID');
      items.push(...body.data);
      if (items.length > 2000) reject('APPLE_API_PAGINATION_LIMIT');
      next = body.links?.next ?? null;
    }
    return items;
  };
  return get;
}

module.exports = { APP_STORE_TARGET, PINNED_EAS_VERSION, AppStoreAuthError, loadManagedCredentials, createAppleGet };
