import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { edgeCacheKey, purgeEntryCache, purgeEntryCacheFromWorkers } from './edgeCache';
import { MAX_QUERY_LENGTH } from './search';
import { createPlugin, siteSeo } from '../plugins/site-seo';

const workerEnv = vi.hoisted(() => ({
	CF_API_TOKEN: 'worker-secret',
	CF_ZONE_ID: 'zone-id'
}));

vi.mock('cloudflare:workers', () => ({ env: workerEnv }));

// The real middleware is exercised below; Astro's virtual module only exists
// inside a build, so it is mocked down to the identity `defineMiddleware`
// wrapper it is at runtime.
vi.mock('astro:middleware', () => ({
	defineMiddleware: (handler: unknown) => handler
}));

import { ADMIN_PERMISSIONS_POLICY, isPublicMediaPath, onRequest, owningSite } from '../middleware';

describe('edgeCacheKey', () => {
	it('keeps image transformation parameters distinct', () => {
		const first = edgeCacheKey(
			new URL('https://seanbehan.ca/_image?href=%2Fmedia%2Fphoto.jpg&w=640&f=webp')
		);
		const second = edgeCacheKey(
			new URL('https://seanbehan.ca/_image?href=%2Fmedia%2Fother.jpg&w=1280&f=webp')
		);
		const cropped = edgeCacheKey(
			new URL(
				'https://seanbehan.ca/_image?href=%2Fmedia%2Fphoto.jpg&w=640&f=webp&position=top&background=fff'
			)
		);

		expect(first.url).not.toBe(second.url);
		expect(first.url).toContain('w=640');
		expect(cropped.url).not.toBe(first.url);
		expect(cropped.url).toContain('position=top');
		expect(cropped.url).toContain('background=fff');
	});

	it('keeps search queries that change the response', () => {
		const key = edgeCacheKey(new URL('https://seanbehan.ca/search.json?q=nixos'));

		expect(key.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/search.json?q=nixos');
	});

	it('drops irrelevant query strings from page keys', () => {
		const key = edgeCacheKey(new URL('https://seanbehan.ca/posts/example?nonce=1'));

		expect(key.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/posts/example');
	});

	it('keys the archive on its search term', () => {
		const searched = edgeCacheKey(new URL('https://seanbehan.ca/posts?q=nixos'));
		const plain = edgeCacheKey(new URL('https://seanbehan.ca/posts'));

		expect(searched.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/posts?q=nixos');
		expect(plain.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/posts');
		expect(searched.url).not.toBe(plain.url);
	});

	it('normalises the query it keys the archive on, and ignores the rest of the URL', () => {
		const noisy = edgeCacheKey(
			new URL('https://seanbehan.ca/posts?utm_source=x&nonce=7&q=%20NixOS%20%20Flakes%20')
		);

		expect(noisy.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/posts?q=NixOS%20Flakes');
	});

	it('keys /search.json on the normalised term and drops cache-busters', () => {
		const spaced = edgeCacheKey(
			new URL('https://seanbehan.ca/search.json?q=Hello%20World&nonce=1')
		);
		const plus = edgeCacheKey(new URL('https://seanbehan.ca/search.json?q=Hello+World&nonce=2'));

		expect(spaced.url).toBe(plus.url);
		expect(spaced.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/search.json?q=Hello%20World');
	});

	it('caps a /search.json key at the same length as the archive key', () => {
		const long = edgeCacheKey(
			new URL(`https://seanbehan.ca/search.json?q=${'b'.repeat(500)}&nonce=1`)
		);

		expect(new URL(long.url).searchParams.get('q')).toHaveLength(MAX_QUERY_LENGTH);
	});

	it('leaves the /posts key behavior unchanged', () => {
		const key = edgeCacheKey(new URL('https://seanbehan.ca/posts?q=Hello%20World&nonce=1'));

		expect(key.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/posts?q=Hello%20World');
	});

	it('drops cache-busters from image transform keys', () => {
		const first = edgeCacheKey(
			new URL('https://seanbehan.ca/_image?href=%2Fmedia%2Fphoto.jpg&w=100&nonce=1')
		);
		const second = edgeCacheKey(
			new URL('https://seanbehan.ca/_image?href=%2Fmedia%2Fphoto.jpg&w=100&nonce=2')
		);

		expect(first.url).toBe(second.url);
		expect(first.url).toBe(
			'https://seanbehan.ca/__host/seanbehan.ca/_image?href=%2Fmedia%2Fphoto.jpg&w=100'
		);
	});

	it('keeps transform parameters that change the image distinct', () => {
		const small = edgeCacheKey(new URL('https://seanbehan.ca/_image?href=x&w=100'));
		const large = edgeCacheKey(new URL('https://seanbehan.ca/_image?href=x&w=200'));

		expect(small.url).not.toBe(large.url);
	});

	it('canonicalizes image keys to the endpoint parameters in a fixed order', () => {
		const key = edgeCacheKey(
			new URL('https://seanbehan.ca/_image?q=80&nonce=1&fit=cover&w=640&href=%2Fmedia%2Fphoto.jpg')
		);

		expect(key.url).toBe(
			'https://seanbehan.ca/__host/seanbehan.ca/_image?href=%2Fmedia%2Fphoto.jpg&w=640&fit=cover&q=80'
		);
	});

	it('keeps an href-less image key stable across cache-busters', () => {
		const first = edgeCacheKey(new URL('https://seanbehan.ca/_image?nonce=1'));
		const second = edgeCacheKey(new URL('https://seanbehan.ca/_image?nonce=2'));

		expect(first.url).toBe(second.url);
		expect(first.url).toBe('https://seanbehan.ca/__host/seanbehan.ca/_image');
	});

	it('cannot let an apex key answer a www request', () => {
		const apex = edgeCacheKey(new URL('https://seanbehan.ca/posts'));
		const www = edgeCacheKey(new URL('https://www.seanbehan.ca/posts'));

		expect(apex.url).not.toBe(www.url);
		expect(apex.url).toContain('/__host/seanbehan.ca/posts');
		expect(www.url).toContain('/__host/www.seanbehan.ca/posts');
	});

	it('caps the length of a search key so a flood cannot multiply entries', () => {
		const long = edgeCacheKey(new URL(`https://seanbehan.ca/posts?q=${'a'.repeat(500)}`));

		expect(new URL(long.url).searchParams.get('q')).toHaveLength(MAX_QUERY_LENGTH);
	});
});

describe('owningSite', () => {
	it('sends every résumé artifact from codebam to the hiring origin', () => {
		for (const pathname of ['/resume', '/resume.md', '/resume.pdf', '/resume.txt']) {
			expect(owningSite(pathname, 'codebam')).toBe('seanbehan');
			// The hiring origin already owns them; no redirect is another 200.
			expect(owningSite(pathname, 'seanbehan')).toBeNull();
		}
	});

	it('keeps writing and services on the legal-name origin, projects on the handle', () => {
		expect(owningSite('/posts/silverblue', 'codebam')).toBe('seanbehan');
		expect(owningSite('/rss.xml', 'codebam')).toBe('seanbehan');
		expect(owningSite('/posts', 'seanbehan')).toBeNull();
		expect(owningSite('/links', 'codebam')).toBe('seanbehan');
		expect(owningSite('/links', 'seanbehan')).toBeNull();
		expect(owningSite('/services', 'codebam')).toBe('seanbehan');
		expect(owningSite('/services', 'seanbehan')).toBeNull();
		expect(owningSite('/legal/privacy', 'codebam')).toBe('seanbehan');
		expect(owningSite('/legal/privacy', 'seanbehan')).toBeNull();
		expect(owningSite('/projects/viewport', 'seanbehan')).toBe('codebam');
		expect(owningSite('/projects', 'codebam')).toBeNull();
		expect(owningSite('/product', 'seanbehan')).toBeNull();
		// Removed commerce routes 404 on either origin rather than redirecting.
		expect(owningSite('/products/cloudflare-workers-production-kit', 'codebam')).toBeNull();
		expect(owningSite('/checkout/download', 'codebam')).toBeNull();
		expect(owningSite('/checkout/download', 'seanbehan')).toBeNull();
		expect(owningSite('/api/stripe/webhook', 'codebam')).toBeNull();
	});
});

/**
 * The middleware reads `import.meta.env.DEV` to stay out of the way during
 * `astro dev`; the tests flip it off to exercise the cache path, and the
 * Cache API is not in Node, so a Map stands in for `caches.default`.
 */
const makeContext = (
	pathname: string,
	locals: Record<string, unknown> = {},
	origin = 'https://seanbehan.ca',
	headers: Record<string, string> = {}
) =>
	({
		url: new URL(`${origin}${pathname}`),
		request: new Request(`${origin}${pathname}`, {
			headers: { Accept: 'text/html', ...headers }
		}),
		locals
	}) as unknown as Parameters<typeof onRequest>[0];

const respondWith =
	(headers: Record<string, string> = {}) =>
	async () =>
		new Response('ok', { headers });

/**
 * `onRequest` is typed as returning `Response | void` because a middleware may
 * rewrite the page instead of answering it; these tests always expect the
 * response and assert on its headers.
 */
async function runMiddleware(
	context: Parameters<typeof onRequest>[0],
	next: () => Promise<Response>
) {
	const response = await onRequest(context, next);
	if (!(response instanceof Response)) throw new Error('middleware returned no response');
	return response;
}

function installFakeCache() {
	const store = new Map<string, Response>();
	const cache = {
		async match(key: Request) {
			return store.get(key.url)?.clone();
		},
		async put(key: Request, response: Response) {
			store.set(key.url, response.clone());
		}
	};
	Object.defineProperty(globalThis, 'caches', {
		value: { default: cache },
		configurable: true,
		writable: true
	});
}

describe('security headers', () => {
	it('re-enables WebAuthn on /_emdash and keeps the other hardening', async () => {
		installFakeCache();
		const response = await runMiddleware(
			makeContext('/_emdash/admin/login'),
			respondWith({ 'Content-Security-Policy': "default-src 'self'" })
		);

		expect(response.headers.get('Permissions-Policy')).toBe(ADMIN_PERMISSIONS_POLICY);
		expect(response.headers.get('Permissions-Policy')).toContain(
			'publickey-credentials-get=(self)'
		);
		expect(response.headers.get('Permissions-Policy')).not.toContain(
			'publickey-credentials-get=()'
		);
		// The admin carries its own CSP; the site's is deliberately removed.
		expect(response.headers.has('Content-Security-Policy')).toBe(false);
		expect(response.headers.get('Cache-Control')).toBe('private, no-store');
		expect(response.headers.get('X-Frame-Options')).toBe('DENY');
		expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
		expect(response.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
		expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
	});

	it('leaves the WebAuthn block in place on public pages', async () => {
		installFakeCache();
		const response = await runMiddleware(makeContext('/about'), respondWith());

		expect(response.headers.get('Permissions-Policy')).toContain('publickey-credentials-get=()');
		expect(response.headers.get('Cache-Control')).toBe('private, max-age=0, must-revalidate');
		expect(response.headers.get('Cross-Origin-Opener-Policy')).toBe('same-origin');
		expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
	});

	it('serves public post media outside the admin branch with its own cache policy and sandbox CSP', async () => {
		installFakeCache();
		const sandboxCsp = "sandbox; default-src 'none'; img-src 'self'; style-src 'unsafe-inline'";
		const response = await runMiddleware(
			makeContext('/_emdash/api/media/file/01M2CC3Z965YHFVQZ4Y7X3SFFN.png'),
			respondWith({
				'Content-Type': 'image/png',
				'Cache-Control': 'public, max-age=0, must-revalidate',
				'Content-Security-Policy': sandboxCsp,
				ETag: 'W/"10040-1700000000000"'
			})
		);

		expect(isPublicMediaPath('/_emdash/api/media/file/key.webp')).toBe(true);
		expect(isPublicMediaPath('/_emdash/api/media/file/')).toBe(false);
		expect(isPublicMediaPath('/_emdash/admin')).toBe(false);
		expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
		expect(response.headers.get('Content-Security-Policy')).toBe(sandboxCsp);
		expect(response.headers.get('ETag')).toBe('W/"10040-1700000000000"');
		expect(response.headers.get('X-Frame-Options')).toBe('DENY');
		expect(response.headers.get('Cross-Origin-Resource-Policy')).toBe('same-origin');
		expect(response.headers.get('Permissions-Policy')).toContain('publickey-credentials-get=()');
		expect(response.headers.has('X-Edge-Cache')).toBe(false);
	});

	it('fills a public fallback policy for media responses that arrived without one', async () => {
		installFakeCache();
		const response = await runMiddleware(
			makeContext('/_emdash/api/media/file/key.webp'),
			respondWith({ 'Content-Type': 'image/webp' })
		);

		expect(response.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
		expect(response.headers.get('Content-Security-Policy')).toBe(
			"default-src 'none'; frame-ancestors 'none'"
		);
	});

	it('gives non-HTML data responses a default-deny CSP so the configured DENY cannot be downgraded', async () => {
		installFakeCache();
		const cases = [
			['/robots.txt', 'text/plain; charset=utf-8'],
			['/rss.xml', 'application/rss+xml'],
			['/resume.pdf', 'application/pdf']
		] as const;
		for (const [path, type] of cases) {
			const response = await runMiddleware(
				makeContext(path),
				respondWith({ 'Content-Type': type })
			);
			expect(response.headers.get('Content-Type')).toBe(type);
			expect(response.headers.get('X-Frame-Options')).toBe('DENY');
			expect(response.headers.get('Content-Security-Policy')).toBe(
				"default-src 'none'; frame-ancestors 'none'"
			);
		}
	});

	it('leaves Astro’s document CSP untouched on HTML responses', async () => {
		installFakeCache();
		const astroCsp = "default-src 'self'; script-src 'self' 'sha256-abc'";
		const response = await runMiddleware(
			makeContext('/about'),
			respondWith({
				'Content-Type': 'text/html; charset=utf-8',
				'Content-Security-Policy': astroCsp
			})
		);

		expect(response.headers.get('Content-Security-Policy')).toBe(astroCsp);
		expect(response.headers.get('X-Frame-Options')).toBe('DENY');
	});
});

describe('canonical redirects', () => {
	beforeEach(() => {
		installFakeCache();
		vi.stubEnv('DEV', false);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		delete (globalThis as { caches?: unknown }).caches;
	});

	it.each(['localhost', '127.0.0.1', '[::1]'])(
		'serves HTTP %s without redirecting to HTTPS',
		async (hostname) => {
			const next = vi.fn(async () => new Response('ok'));
			const response = await runMiddleware(
				makeContext('/about', {}, `http://${hostname}:4321`),
				next
			);

			expect(response.status).toBe(200);
			expect(next).toHaveBeenCalledOnce();
		}
	);

	it('keeps cross-origin canonical routes on loopback', async () => {
		const next = vi.fn(async () => new Response('ok'));
		const response = await runMiddleware(
			makeContext('/projects/viewport', {}, 'http://localhost:4321'),
			next
		);

		expect(response.status).toBe(200);
		expect(next).toHaveBeenCalledOnce();
	});

	it('still redirects public HTTP requests to HTTPS', async () => {
		const next = vi.fn(async () => new Response('ok'));
		const response = await runMiddleware(makeContext('/about', {}, 'http://seanbehan.ca'), next);

		expect(response.status).toBe(301);
		expect(response.headers.get('Location')).toBe('https://seanbehan.ca/about');
		expect(next).not.toHaveBeenCalled();
	});
});

describe('development image responses', () => {
	beforeEach(() => {
		installFakeCache();
		vi.stubEnv('DEV', false);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		delete (globalThis as { caches?: unknown }).caches;
	});

	it.each(['localhost', '127.0.0.1', '[::1]'])(
		'corrects the Astro image MIME type on loopback when bundled DEV is false: %s',
		async (hostname) => {
			const response = await runMiddleware(
				makeContext('/_image?f=png', {}, `http://${hostname}:4321`),
				respondWith({ 'Content-Type': 'text/html' })
			);

			expect(response.headers.get('Content-Type')).toBe('image/png');
		}
	);

	it('leaves production image responses unchanged', async () => {
		const response = await runMiddleware(
			makeContext('/_image?f=png'),
			respondWith({ 'Content-Type': 'text/html' })
		);

		expect(response.headers.get('Content-Type')).toBe('text/html');
	});
});

describe('edge cache policy', () => {
	it.each(['localhost', '127.0.0.1', '[::1]'])(
		'does not cache loopback dev renders when bundled DEV is false: %s',
		async (hostname) => {
			installFakeCache();
			vi.stubEnv('DEV', false);
			try {
				const next = vi
					.fn()
					.mockResolvedValueOnce(new Response('first render'))
					.mockResolvedValueOnce(new Response('second render'));
				const context = makeContext('/about', {}, `http://${hostname}:4321`);
				const first = await runMiddleware(context, next);
				const second = await runMiddleware(context, next);

				expect(await first.text()).toBe('first render');
				expect(await second.text()).toBe('second render');
				expect(next).toHaveBeenCalledTimes(2);
				expect(first.headers.has('X-Edge-Cache')).toBe(false);
				expect(second.headers.has('X-Edge-Cache')).toBe(false);
			} finally {
				vi.unstubAllEnvs();
				delete (globalThis as { caches?: unknown }).caches;
			}
		}
	);

	it.each(['subscribed=done', 'subscribe_error=rate'])(
		'keeps newsletter result %s out of both caches',
		async (query) => {
			installFakeCache();
			vi.stubEnv('DEV', false);
			try {
				const bannerNext = vi.fn(async () => new Response('newsletter banner'));
				const cleanNext = vi.fn(async () => new Response('clean page'));
				const banner = await runMiddleware(makeContext(`/about?${query}`), bannerNext);
				const clean = await runMiddleware(makeContext('/about'), cleanNext);

				expect(banner.headers.get('Cache-Control')).toBe('private, no-store');
				expect(banner.headers.has('X-Edge-Cache')).toBe(false);
				expect(await clean.text()).toBe('clean page');
				expect(cleanNext).toHaveBeenCalledOnce();
				expect(clean.headers.get('X-Edge-Cache')).toBe('MISS');
			} finally {
				vi.unstubAllEnvs();
				delete (globalThis as { caches?: unknown }).caches;
			}
		}
	);

	it('does not let an arbitrary Authorization header bypass the Worker cache', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const first = await runMiddleware(
				makeContext('/about', {}, 'https://seanbehan.ca', {
					Authorization: 'Bearer not-a-real-token'
				}),
				respondWith()
			);
			const second = await runMiddleware(
				makeContext('/about', {}, 'https://seanbehan.ca', {
					Authorization: 'Bearer another-bogus-token'
				}),
				respondWith()
			);

			expect(first.headers.get('X-Edge-Cache')).toBe('MISS');
			expect(second.headers.get('X-Edge-Cache')).toBe('HIT');
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('ignores newsletter result parameters on non-HTML routes', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const first = await runMiddleware(
				makeContext('/og/site.png?subscribed=done'),
				respondWith({ 'Cache-Control': 'public, max-age=2592000' })
			);
			expect(first.headers.get('X-Edge-Cache')).toBe('MISS');
			expect(first.headers.get('Cache-Control')).toBe('public, max-age=2592000');

			const plain = await runMiddleware(
				makeContext('/og/site.png'),
				respondWith({ 'Cache-Control': 'public, max-age=2592000' })
			);
			expect(plain.headers.get('X-Edge-Cache')).toBe('HIT');
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('strips a public Cloudflare-CDN-Cache-Control set by the cache provider', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const response = await runMiddleware(
				makeContext('/about'),
				respondWith({ 'Cloudflare-CDN-Cache-Control': 'public' })
			);
			expect(response.headers.has('Cloudflare-CDN-Cache-Control')).toBe(false);
			expect(response.headers.get('Cache-Control')).toBe('private, max-age=0, must-revalidate');
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('does not give a 404 on a long-lived path a 30-day cache policy', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const response = await runMiddleware(
				makeContext('/og/does-not-exist.png'),
				async () => new Response('not found', { status: 404 })
			);
			expect(response.headers.get('Cache-Control')).toBe('private, no-store');
			expect(response.headers.has('X-Edge-Cache')).toBe(false);
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it.each(['astro-session=abc', '__Host-astro-session=abc'])(
		'treats a %s cookie as a live session and skips the Worker cache',
		async (cookie) => {
			installFakeCache();
			vi.stubEnv('DEV', false);
			try {
				const session = { get: vi.fn(async () => ({ id: 'user-1' })) };
				const context = {
					...makeContext('/about', {}, 'https://seanbehan.ca', { Cookie: cookie }),
					session
				} as unknown as Parameters<typeof onRequest>[0];
				const next = vi.fn(async () => new Response('editor render'));

				const first = await runMiddleware(context, next);
				const second = await runMiddleware(context, next);

				expect(session.get).toHaveBeenCalledWith('user');
				expect(session.get).toHaveBeenCalledTimes(2);
				expect(first.headers.has('X-Edge-Cache')).toBe(false);
				expect(second.headers.has('X-Edge-Cache')).toBe(false);
				expect(next).toHaveBeenCalledTimes(2);
			} finally {
				vi.unstubAllEnvs();
				delete (globalThis as { caches?: unknown }).caches;
			}
		}
	);

	it('does not read the session store for a cookie that is not the session', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const session = { get: vi.fn(async () => ({ id: 'user-1' })) };
			const context = {
				...makeContext('/about', {}, 'https://seanbehan.ca', {
					Cookie: 'xastro-session=abc; session-note=1'
				}),
				session
			} as unknown as Parameters<typeof onRequest>[0];

			const first = await runMiddleware(context, respondWith());
			const second = await runMiddleware(context, respondWith());

			expect(session.get).not.toHaveBeenCalled();
			expect(first.headers.get('X-Edge-Cache')).toBe('MISS');
			expect(second.headers.get('X-Edge-Cache')).toBe('HIT');
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('stores anonymous HTML for the Worker window and restores the browser policy on a hit', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const first = await runMiddleware(makeContext('/about'), respondWith());
			// Stored for the 60s Worker window; the MISS still serves the reader
			// the private revalidate policy, with no contradictory CDN header.
			expect(first.headers.get('X-Edge-Cache')).toBe('MISS');
			expect(first.headers.get('Cache-Control')).toBe('private, max-age=0, must-revalidate');
			expect(first.headers.has('CDN-Cache-Control')).toBe(false);
			expect(first.headers.get('ETag')).toMatch(/^"[0-9a-f]{32}"$/);

			const second = await runMiddleware(makeContext('/about'), respondWith());
			// The stored copy's public window is never handed to the browser:
			// the HIT restores `private, max-age=0, must-revalidate` and drops
			// the internal marker, so a warm HIT cannot outlive the window
			// under a day-long policy.
			expect(second.headers.get('X-Edge-Cache')).toBe('HIT');
			expect(second.headers.get('Cache-Control')).toBe('private, max-age=0, must-revalidate');
			expect(second.headers.has('X-Edge-Browser-Cache-Control')).toBe(false);
			expect(second.headers.has('CDN-Cache-Control')).toBe(false);
			expect(second.headers.get('ETag')).toBe(first.headers.get('ETag'));
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('answers a matching If-None-Match with an empty 304 and a stable ETag', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const first = await runMiddleware(makeContext('/about'), respondWith());
			const etag = first.headers.get('ETag');
			expect(etag).toMatch(/^"[0-9a-f]{32}"$/);

			// Warm the Worker cache, then revalidate against it.
			await runMiddleware(makeContext('/about'), respondWith());
			const warm = await runMiddleware(
				makeContext('/about', {}, 'https://seanbehan.ca', { 'If-None-Match': etag! }),
				respondWith()
			);
			expect(warm.status).toBe(304);
			expect(await warm.text()).toBe('');
			expect(warm.headers.get('ETag')).toBe(etag);
			expect(warm.headers.get('Cache-Control')).toBe('private, max-age=0, must-revalidate');
			expect(warm.headers.get('X-Edge-Cache')).toBe('HIT');

			// Weak comparison and a tag list both match.
			const weak = await runMiddleware(
				makeContext('/about', {}, 'https://seanbehan.ca', {
					'If-None-Match': `"other", W/${etag}`
				}),
				respondWith()
			);
			expect(weak.status).toBe(304);

			// A cold render with a conditional request is stored and answered 304 too.
			const cold = await runMiddleware(
				makeContext('/contact', {}, 'https://seanbehan.ca', { 'If-None-Match': '*' }),
				respondWith()
			);
			expect(cold.status).toBe(304);
			expect(cold.headers.get('X-Edge-Cache')).toBe('MISS');
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('gives different HTML bodies different ETags', async () => {
		installFakeCache();
		try {
			const first = await runMiddleware(
				makeContext('/about'),
				async () => new Response('first render', { headers: { 'Content-Type': 'text/html' } })
			);
			const second = await runMiddleware(
				makeContext('/about'),
				async () => new Response('second render', { headers: { 'Content-Type': 'text/html' } })
			);
			expect(first.headers.get('ETag')).toBeTruthy();
			expect(second.headers.get('ETag')).toBeTruthy();
			expect(first.headers.get('ETag')).not.toBe(second.headers.get('ETag'));
		} finally {
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('keeps anonymous HTML with a Set-Cookie out of the Worker cache', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const first = await runMiddleware(
				makeContext('/about'),
				respondWith({ 'Set-Cookie': 'probe=1' })
			);
			const second = await runMiddleware(makeContext('/about'), respondWith());

			// A cookie on the render means the bytes are not the shared copy,
			// so the put is refused; the clean follow-up stores normally.
			expect(first.headers.has('X-Edge-Cache')).toBe(false);
			expect(second.headers.get('X-Edge-Cache')).toBe('MISS');
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('keeps a token-bearing preview out of both caches', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const response = await runMiddleware(
				makeContext('/about?_preview=revoked-token'),
				respondWith({ 'Cache-Control': 'public, max-age=3600' })
			);

			// no-store is the one value the zone rule cannot override, and the
			// returned policy is what a browser receiving it directly must see.
			expect(response.headers.get('Cache-Control')).toBe('private, no-store');
			expect(response.headers.has('X-Edge-Cache')).toBe(false);
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('keeps an editor render out of both caches, route policy or not', async () => {
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const response = await runMiddleware(
				makeContext('/about', { user: { role: 30 } }),
				respondWith({ 'Cache-Control': 'public, max-age=3600' })
			);

			// The toolbar and inline-allowing CSP only exist for this browser;
			// the zone rule would otherwise hold the render for its TTL.
			expect(response.headers.get('Cache-Control')).toBe('private, no-store');
			expect(response.headers.get('Content-Security-Policy')).toContain(
				"script-src 'self' 'unsafe-inline'"
			);
			expect(response.headers.has('X-Edge-Cache')).toBe(false);
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});

	it('still caches a route that asks for a public policy', async () => {
		const browserPolicy = 'public, max-age=3600';
		installFakeCache();
		vi.stubEnv('DEV', false);
		try {
			const miss = await runMiddleware(
				makeContext('/rss.xml'),
				respondWith({ 'Cache-Control': browserPolicy })
			);
			expect(miss.headers.get('X-Edge-Cache')).toBe('MISS');
			expect(miss.headers.get('Cache-Control')).toBe(browserPolicy);

			const hit = await runMiddleware(
				makeContext('/rss.xml'),
				respondWith({ 'Cache-Control': browserPolicy })
			);
			expect(hit.headers.get('X-Edge-Cache')).toBe('HIT');
			expect(hit.headers.get('Cache-Control')).toBe(browserPolicy);
			expect(hit.headers.has('X-Edge-Browser-Cache-Control')).toBe(false);
		} finally {
			vi.unstubAllEnvs();
			delete (globalThis as { caches?: unknown }).caches;
		}
	});
});

const ENTRY_ID = '01M12ZDR0A68MZMHFSHAR1EZK';
const PURGE_WARNING = 'Edge cache purge failed; publication was not affected.';
const SEO_OPTIONS: Parameters<typeof createPlugin>[0] = {
	authorName: 'Sean Behan',
	authorHandle: 'codebam',
	authorUrl: 'https://seanbehan.ca',
	githubUrl: 'https://github.com/codebam',
	mastodonUrl: 'https://mstdn.ca/@codebam',
	linkedinUrl: 'https://www.linkedin.com/in/sean-behan',
	jobTitle: 'Senior full-stack developer',
	homeLocation: { '@type': 'PostalAddress', addressRegion: 'Ontario', addressCountry: 'CA' },
	knowsAbout: ['TypeScript']
};

describe('purge on publish', () => {
	beforeEach(() => {
		workerEnv.CF_API_TOKEN = 'worker-secret';
		workerEnv.CF_ZONE_ID = 'zone-id';
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it('purges only the entry tag with the token and zone from env', async () => {
		const fetchMock = vi.fn(
			async (_input: string | URL | Request, _init?: RequestInit) =>
				new Response('{"success":true}', { status: 200 })
		);
		const warn = vi.fn();

		await purgeEntryCache(
			ENTRY_ID,
			{ CF_API_TOKEN: 'env-secret', CF_ZONE_ID: 'zone-id' },
			fetchMock,
			warn
		);

		expect(fetchMock).toHaveBeenCalledOnce();
		const [input, init] = fetchMock.mock.calls[0]!;
		expect(input).toBe('https://api.cloudflare.com/client/v4/zones/zone-id/purge_cache');
		expect(init?.method).toBe('POST');
		const headers = new Headers(init?.headers);
		expect(headers.get('Authorization')).toBe('Bearer env-secret');
		expect(headers.get('Content-Type')).toBe('application/json');
		expect(JSON.parse(String(init?.body))).toEqual({ tags: [ENTRY_ID] });
		expect(warn).not.toHaveBeenCalled();
	});

	it('does not make a request without a token', async () => {
		const fetchMock = vi.fn(
			async (_input: string | URL | Request, _init?: RequestInit) =>
				new Response(null, { status: 200 })
		);
		const warn = vi.fn();

		await purgeEntryCache(ENTRY_ID, { CF_ZONE_ID: 'zone-id' }, fetchMock, warn);

		expect(fetchMock).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledWith(PURGE_WARNING);
	});

	it('swallows an HTTP failure with a generic warning and no token material', async () => {
		const fetchMock = vi.fn(
			async (_input: string | URL | Request, _init?: RequestInit) =>
				new Response('secret upstream detail', { status: 503 })
		);
		const warn = vi.fn();

		await expect(
			purgeEntryCache(
				ENTRY_ID,
				{ CF_API_TOKEN: 'env-secret', CF_ZONE_ID: 'zone-id' },
				fetchMock,
				warn
			)
		).resolves.toBeUndefined();

		expect(warn).toHaveBeenCalledWith(PURGE_WARNING);
		expect(warn.mock.calls.flat().join(' ')).not.toContain('env-secret');
		expect(warn.mock.calls.flat().join(' ')).not.toContain('secret upstream detail');
	});

	it('swallows a rejected fetch with a generic warning', async () => {
		const fetchMock = vi.fn(async (_input: string | URL | Request, _init?: RequestInit) => {
			throw new Error('network detail with env-secret');
		});
		const warn = vi.fn();

		await expect(
			purgeEntryCache(
				ENTRY_ID,
				{ CF_API_TOKEN: 'env-secret', CF_ZONE_ID: 'zone-id' },
				fetchMock,
				warn
			)
		).resolves.toBeUndefined();

		expect(warn).toHaveBeenCalledWith(PURGE_WARNING);
		expect(warn.mock.calls.flat().join(' ')).not.toContain('env-secret');
	});

	it('reads the Worker env when purging from the publish integration', async () => {
		const fetchMock = vi.fn(
			async (_input: string | URL | Request, _init?: RequestInit) =>
				new Response('{"success":true}', { status: 200 })
		);
		vi.stubGlobal('fetch', fetchMock);
		vi.spyOn(console, 'warn').mockImplementation(() => {});

		await purgeEntryCacheFromWorkers(ENTRY_ID);

		const [, init] = fetchMock.mock.calls[0]!;
		expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer worker-secret');
	});

	it('declares the capability EmDash requires to register the hook', () => {
		expect(createPlugin(SEO_OPTIONS).capabilities).toContain('content:read');
		expect(siteSeo(SEO_OPTIONS).capabilities).toContain('content:read');
	});

	it('lets publication succeed when the purge request fails', async () => {
		const fetchMock = vi.fn(
			async (_input: string | URL | Request, _init?: RequestInit) =>
				new Response('upstream failure', { status: 500 })
		);
		vi.stubGlobal('fetch', fetchMock);
		const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const plugin = createPlugin(SEO_OPTIONS);
		const hook = plugin.hooks['content:afterPublish'];
		expect(hook).toBeDefined();
		expect(hook?.errorPolicy).toBe('continue');
		if (!hook) throw new Error('afterPublish hook was not registered');

		let status = 'draft';
		const publish = async () => {
			status = 'published';
			await hook.handler({ content: { id: ENTRY_ID }, collection: 'posts' }, {} as never);
			return status;
		};

		await expect(publish()).resolves.toBe('published');
		expect(warning).toHaveBeenCalledWith(PURGE_WARNING);
		expect(warning.mock.calls.flat().join(' ')).not.toContain('worker-secret');
	});
});
