// The label studio's shop mode, for scripts/studio-shop.mjs (docs/specs/design-studio.md, "Shop
// mode"; AGENTS.md, "Template ideas"): the shop's settings from .env, a 24-hour access token from
// the shop owner's own Dev Dashboard app (client credentials grant: only for a store in the app's
// organization), the admin page's Admin API calls sent to that store, and the local idea folders.
// Secrets are never printed: errors name a setting, never its value.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** The Admin API version of the Shopify app (wine-label-app, shopify.app.toml). */
export const ADMIN_API_VERSION = '2027-01';
/** Metaobject access only (AGENTS.md, "Template ideas"). */
export const REQUIRED_SCOPES = [
  'read_metaobjects',
  'write_metaobjects',
  'read_metaobject_definitions',
];
/** The admin page's address for the Admin API (src/admin/api.ts, ADMIN_GRAPHQL_URL). */
const ADMIN_GRAPHQL_URL = 'shopify:admin/api/graphql.json';
const IDEAS_DIR = 'design-studio/shop/ideas';

/** KEY=VALUE lines of a .env file; comments, empty lines and surrounding quotes left out. */
export function parseEnv(text) {
  const values = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line);
    if (!match || line.trimStart().startsWith('#')) continue;
    values[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  return values;
}

const SETTINGS = ['SHOPIFY_STORE', 'SHOPIFY_STUDIO_CLIENT_ID', 'SHOPIFY_STUDIO_CLIENT_SECRET'];

/**
 * The shop's settings from the file at `path` (outside the repository), with the environment's
 * own values first; a warning if other users of the computer can read the file.
 */
export function readShopEnv(path, env) {
  const values = existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
  for (const key of SETTINGS) if (env[key]) values[key] = env[key];
  const open = existsSync(path) && (statSync(path).mode & 0o077) !== 0;
  return {
    values,
    warning: open
      ? `${path} can be read by other users of this computer: run "chmod 600 ${path}".`
      : null,
  };
}

/** The store and the app's credentials; throws naming a missing or wrong setting (no values). */
export function shopSettings(env) {
  for (const key of SETTINGS) {
    if (!env[key])
      throw new Error(`${key} is missing in the shop settings (design-studio/SHOP-SETUP.md).`);
  }
  if (!/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(env.SHOPIFY_STORE)) {
    throw new Error('SHOPIFY_STORE must be the shop\'s address like "your-shop.myshopify.com".');
  }
  return {
    store: env.SHOPIFY_STORE,
    clientId: env.SHOPIFY_STUDIO_CLIENT_ID,
    clientSecret: env.SHOPIFY_STUDIO_CLIENT_SECRET,
  };
}

/** A 24-hour access token (client credentials grant), with every scope the studio needs. */
export async function requestToken({ store, clientId, clientSecret }, fetchFn = fetch) {
  const response = await fetchFn(`https://${store}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: clientId,
      client_secret: clientSecret,
    }).toString(),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok || typeof body.access_token !== 'string') {
    // Only Shopify's error code: the answer is never printed whole.
    const code = typeof body.error === 'string' ? body.error : 'no error code';
    if (code === 'shop_not_permitted') {
      throw new Error(
        'Shopify refused the token: the store is not in the same organization as the app ' +
          '(it must be listed under "Dev stores" in the Dev Dashboard; see design-studio/SHOP-SETUP.md).',
      );
    }
    throw new Error(`Shopify refused the token request (${String(response.status)}: ${code}).`);
  }
  const granted = String(body.scope ?? '')
    .split(',')
    .map((scope) => scope.trim());
  // Shopify leaves a read scope out of the list when its write scope is granted (write includes
  // read), so write_metaobjects counts for read_metaobjects.
  const has = (scope) =>
    granted.includes(scope) || granted.includes(scope.replace(/^read_/, 'write_'));
  const missing = REQUIRED_SCOPES.filter((scope) => !has(scope));
  if (missing.length > 0) {
    throw new Error(
      `The app's access lacks ${missing.join(', ')}: add the scopes in the Dev Dashboard, release a version and approve it in the shop.`,
    );
  }
  return body.access_token;
}

/** A fetch for src/admin/api.ts that sends its Admin API calls to the store, with the token. */
export function shopFetch({ store }, token, fetchFn = fetch) {
  return (url, init = {}) => {
    if (url !== ADMIN_GRAPHQL_URL) throw new Error(`Not the Admin API: ${String(url)}`);
    return fetchFn(`https://${store}/admin/api/${ADMIN_API_VERSION}/graphql.json`, {
      ...init,
      headers: { ...init.headers, 'X-Shopify-Access-Token': token },
    });
  };
}

const readJson = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : null);
const folders = (path) =>
  existsSync(path)
    ? readdirSync(path, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort()
    : [];

/**
 * Every version folder of the local ideas (`<request handle>/<idea id>/v<n>/`) that has both
 * design.json and candidate.json, with its report.json (or null) and whether it was sent to the
 * shop (pushed.json).
 */
export function localIdeaFolders(root) {
  const ideas = [];
  for (const requestHandle of folders(join(root, IDEAS_DIR))) {
    for (const id of folders(join(root, IDEAS_DIR, requestHandle))) {
      for (const version of folders(join(root, IDEAS_DIR, requestHandle, id))) {
        const dir = `${IDEAS_DIR}/${requestHandle}/${id}/${version}`;
        const design = readJson(join(root, dir, 'design.json'));
        const candidate = readJson(join(root, dir, 'candidate.json'));
        if (design === null || candidate === null) continue;
        ideas.push({
          dir,
          requestHandle,
          design,
          candidate,
          report: readJson(join(root, dir, 'report.json')),
          pushed: existsSync(join(root, dir, 'pushed.json')),
        });
      }
    }
  }
  return ideas;
}
