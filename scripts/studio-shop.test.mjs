import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ADMIN_API_VERSION,
  REQUIRED_SCOPES,
  localIdeaFolders,
  parseEnv,
  readShopEnv,
  requestToken,
  shopFetch,
  shopSettings,
} from './studio-shop-lib.mjs';

const SECRET = 'test-secret-do-not-print';

describe('the shop settings in .env (never printed)', () => {
  it('reads KEY=VALUE lines, without comments and quotes', () => {
    expect(
      parseEnv('# Shop\nSHOPIFY_STORE="my-shop.myshopify.com"\n\nSHOPIFY_STUDIO_CLIENT_ID=abc\n'),
    ).toEqual({ SHOPIFY_STORE: 'my-shop.myshopify.com', SHOPIFY_STUDIO_CLIENT_ID: 'abc' });
  });

  it('needs the store and the app credentials, and names a missing one without any value', () => {
    expect(
      shopSettings({
        SHOPIFY_STORE: 'my-shop.myshopify.com',
        SHOPIFY_STUDIO_CLIENT_ID: 'abc',
        SHOPIFY_STUDIO_CLIENT_SECRET: SECRET,
      }),
    ).toEqual({ store: 'my-shop.myshopify.com', clientId: 'abc', clientSecret: SECRET });
    expect(() => shopSettings({ SHOPIFY_STORE: 'my-shop.myshopify.com' })).toThrow(
      /SHOPIFY_STUDIO_CLIENT_ID/,
    );
    expect(() =>
      shopSettings({
        SHOPIFY_STORE: 'https://evil.example',
        SHOPIFY_STUDIO_CLIENT_ID: 'abc',
        SHOPIFY_STUDIO_CLIENT_SECRET: SECRET,
      }),
    ).toThrow(/SHOPIFY_STORE.*myshopify\.com/);
  });
});

describe('readShopEnv (the settings file outside the repository)', () => {
  let dir;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'studio-shop-env-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("reads the file; the environment's own values come first", () => {
    const file = join(dir, 'shop.env');
    writeFileSync(file, 'SHOPIFY_STORE=a.myshopify.com\nSHOPIFY_STUDIO_CLIENT_ID=abc\n');
    chmodSync(file, 0o600);
    expect(readShopEnv(file, { SHOPIFY_STORE: 'b.myshopify.com', PATH: '/bin' })).toEqual({
      values: { SHOPIFY_STORE: 'b.myshopify.com', SHOPIFY_STUDIO_CLIENT_ID: 'abc' },
      warning: null,
    });
  });

  it('warns when other users can read the file, and works without one', () => {
    const file = join(dir, 'shop.env');
    writeFileSync(file, `SHOPIFY_STUDIO_CLIENT_SECRET=${SECRET}\n`);
    chmodSync(file, 0o644);
    const { warning } = readShopEnv(file, {});
    expect(warning).toBe(
      `${file} can be read by other users of this computer: run "chmod 600 ${file}".`,
    );
    expect(readShopEnv(join(dir, 'missing.env'), { SHOPIFY_STORE: 'a.myshopify.com' })).toEqual({
      values: { SHOPIFY_STORE: 'a.myshopify.com' },
      warning: null,
    });
  });
});

/** A fetch that answers with this response and records the calls. */
function fakeFetch(status, body) {
  const calls = [];
  const fetch = (url, init) => {
    calls.push({ url, init });
    return Promise.resolve(new Response(JSON.stringify(body), { status }));
  };
  return { fetch, calls };
}

const settings = { store: 'my-shop.myshopify.com', clientId: 'abc', clientSecret: SECRET };

describe("requestToken (the client credentials grant, for a store in the app's organization)", () => {
  it('posts the credentials as a form to the store and returns the 24-hour token', async () => {
    const { fetch, calls } = fakeFetch(200, {
      access_token: 'token-1',
      scope: REQUIRED_SCOPES.join(','),
      expires_in: 86399,
    });
    expect(await requestToken(settings, fetch)).toBe('token-1');
    expect(calls[0].url).toBe('https://my-shop.myshopify.com/admin/oauth/access_token');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers['Content-Type']).toBe('application/x-www-form-urlencoded');
    expect(Object.fromEntries(new URLSearchParams(calls[0].init.body))).toEqual({
      grant_type: 'client_credentials',
      client_id: 'abc',
      client_secret: SECRET,
    });
  });

  it('counts a write scope for its read scope, which Shopify leaves out of the list', async () => {
    // As Shopify answered for the owner's development store on 2026-12-17.
    const { fetch } = fakeFetch(200, {
      access_token: 'token-1',
      scope: 'write_metaobjects,read_metaobject_definitions',
      expires_in: 86399,
    });
    expect(await requestToken(settings, fetch)).toBe('token-1');
  });

  it('refuses a token without every scope it needs, naming the missing ones', async () => {
    const { fetch } = fakeFetch(200, { access_token: 't', scope: 'read_metaobjects' });
    await expect(requestToken(settings, fetch)).rejects.toThrow(
      /write_metaobjects, read_metaobject_definitions/,
    );
  });

  it('explains a store outside the organization, and never repeats the secret', async () => {
    const { fetch } = fakeFetch(400, { error: 'shop_not_permitted' });
    const error = await requestToken(settings, fetch).catch((reason) => reason);
    expect(error.message).toMatch(/same organization/);
    expect(error.message).not.toContain(SECRET);
    const other = fakeFetch(401, { error: 'invalid_client', secret: SECRET });
    const refused = await requestToken(settings, other.fetch).catch((reason) => reason);
    expect(refused.message).toMatch(/401.*invalid_client/);
    expect(refused.message).not.toContain(SECRET);
  });
});

describe("shopFetch (the admin page's Admin API calls, sent to the store with the token)", () => {
  it("sends 'shopify:admin/api/graphql.json' to the store's Admin API with the token", async () => {
    const { fetch, calls } = fakeFetch(200, { data: {} });
    await shopFetch(
      settings,
      'token-1',
      fetch,
    )('shopify:admin/api/graphql.json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(calls[0].url).toBe(
      `https://my-shop.myshopify.com/admin/api/${ADMIN_API_VERSION}/graphql.json`,
    );
    expect(calls[0].init.headers).toEqual({
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': 'token-1',
    });
  });

  it('refuses any other address', async () => {
    const { fetch } = fakeFetch(200, {});
    expect(() => shopFetch(settings, 't', fetch)('https://evil.example', {})).toThrow();
  });
});

describe('localIdeaFolders (the ideas Claude Code made, in design-studio/shop/ideas)', () => {
  let root;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'studio-shop-'));
  });
  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('lists each version folder with its files, report and whether it was sent', () => {
    const dir = join(root, 'design-studio/shop/ideas/request-1/quiet-gold/v1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'design.json'), '{"format":"x"}');
    writeFileSync(join(dir, 'candidate.json'), '{"id":"quiet-gold"}');
    writeFileSync(join(dir, 'report.json'), '{"checksum":"c","passed":true,"issues":[]}');
    const sent = join(root, 'design-studio/shop/ideas/request-1/botanical/v2');
    mkdirSync(sent, { recursive: true });
    writeFileSync(join(sent, 'design.json'), '{}');
    writeFileSync(join(sent, 'candidate.json'), '{}');
    writeFileSync(join(sent, 'pushed.json'), '{"entryId":"gid://shopify/Metaobject/9"}');
    mkdirSync(join(root, 'design-studio/shop/ideas/request-1/unfinished/v1'), { recursive: true });

    expect(localIdeaFolders(root)).toEqual([
      {
        dir: 'design-studio/shop/ideas/request-1/botanical/v2',
        requestHandle: 'request-1',
        design: {},
        candidate: {},
        report: null,
        pushed: true,
      },
      {
        dir: 'design-studio/shop/ideas/request-1/quiet-gold/v1',
        requestHandle: 'request-1',
        design: { format: 'x' },
        candidate: { id: 'quiet-gold' },
        report: { checksum: 'c', passed: true, issues: [] },
        pushed: false,
      },
    ]);
  });

  it('is empty without any ideas', () => {
    expect(localIdeaFolders(root)).toEqual([]);
  });
});
