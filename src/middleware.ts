/**
 * Security and caching headers.
 *
 * On Cloudflare Pages these lived in `_headers`, a static file the platform
 * read. The site is a Worker now: every response comes through here instead,
 * which also means the rules apply to the CMS's own routes rather than only to
 * the pages the build emitted.
 *
 * Two things are deliberately not blanket-applied. A route that sets its own
 * `Cache-Control` (the feeds, security.txt) keeps it — the equivalent of the
 * `! Cache-Control` lines in the old file. And nothing else under /_emdash is
 * cached at all: the admin, its API and preview responses are per-user by
 * definition. Public post media under /_emdash/api/media/file/ is the one
 * exception — it is public content and keeps the route's own public cache
 * policy and sandbox CSP instead of the admin branch below.
 */

import { defineMiddleware } from 'astro:middleware';
import { isNegotiablePath, negotiatedPath } from './lib/accept';
import { edgeCacheKey } from './lib/edgeCache';
import { SUBSCRIBED_PARAM, SUBSCRIBE_ERROR_PARAM } from './lib/newsletter';
import { SITES, site } from './lib/site';
import { EDITOR_CSP } from './lib/csp.js';

/**
 * The admin panel is a React application EmDash ships and updates; it is
 * excluded rather than pinned to a policy this file would have to chase.
 *
 * Content-Security-Policy is mostly not here: Astro writes the anonymous
 * policy (one source aware of the build) from `security.csp` in
 * astro.config.mjs, and this file used to overwrite it with one that refused
 * the page's own inline scripts. The one exception now sits just below the
 * /_emdash block: an editor browsing the site receives EmDash's inline
 * visual-editing toolbar — injected after Astro hashed the page, so it can
 * carry no hash of its own — and gets the inline-allowing variant from
 * src/lib/csp.js instead.
 */
const SECURITY_HEADERS: Record<string, string> = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
	'X-Frame-Options': 'DENY',
	// Isolation headers are safe on every response: there is no cross-origin
	// opener sharing and no cross-origin subresource embedding on the site.
	// COEP is deliberately absent — require-corp would block Cloudflare's
	// injected Web Analytics beacon, whose CORP support is not something this
	// repo controls.
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Resource-Policy': 'same-origin',
	'Permissions-Policy':
		'accelerometer=(), autoplay=(), camera=(), display-capture=(), encrypted-media=(), fullscreen=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), magnetometer=(), microphone=(), payment=(), picture-in-picture=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()'
};

/**
 * Data responses (robots.txt, feeds, JSON, markdown, cards, PDFs) carry a
 * default-deny policy so they cannot execute even if navigated to directly.
 * It also keeps EmDash's finalizeResponse from replacing the configured
 * `X-Frame-Options: DENY` with `SAMEORIGIN` when it sees no CSP on the
 * response.
 */
const DATA_CSP = "default-src 'none'; frame-ancestors 'none'";

/**
 * Admin routes need one directive back. EmDash's login is built around
 * passkeys, and `publickey-credentials-get=()` disables WebAuthn in the very
 * document that offers it (the CMS cannot call `navigator.credentials.get()`).
 * Only that feature changes, and only for the admin: the panel is already
 * behind authentication and none of the public-page hardening is useful there.
 */
export const ADMIN_PERMISSIONS_POLICY = SECURITY_HEADERS['Permissions-Policy']!.replace(
	'publickey-credentials-get=()',
	'publickey-credentials-get=(self)'
);

/** Adds a header to an existing `Vary` list without discarding the others. */
function addVary(headers: Headers, name: string) {
	const current = headers.get('Vary');
	const values =
		current
			?.split(',')
			.map((value) => value.trim())
			.filter(Boolean) ?? [];
	if (!values.some((value) => value.toLowerCase() === name.toLowerCase())) values.push(name);
	headers.set('Vary', values.join(', '));
}

/**
 * Public post media: EmDash's media file route, which is a public API route
 * (it refuses private storage keys itself). The admin branch below used to
 * catch it because of the `/_emdash` prefix, turning public images into
 * uncacheable `private, no-store` responses and deleting the sandbox CSP the
 * route sets on every uploaded file.
 */
const PUBLIC_MEDIA_PREFIX = '/_emdash/api/media/file/';

export const isPublicMediaPath = (pathname: string) =>
	pathname.startsWith(PUBLIC_MEDIA_PREFIX) && pathname.length > PUBLIC_MEDIA_PREFIX.length;

/**
 * Text-like responses worth hashing for a validator. Images, archives and
 * uploads are large streams with their own ETags or cache policy and are left
 * alone.
 */
const ETAG_CONTENT_TYPE =
	/^(?:text\/html|text\/markdown|text\/plain|text\/xml|application\/json|application\/xml|application\/rss\+xml|application\/manifest\+json)(?:;|$)/i;

/**
 * A stable content-hash validator for rendered responses. Astro/d1 renders are
 * deterministic for the same content, so identical bytes produce the same
 * tag across isolates and deploys. 128 bits keeps the header short while
 * distinguishing every page revision we could plausibly serve.
 */
async function contentEtag(response: Response): Promise<string | null> {
	const type = response.headers.get('Content-Type') ?? '';
	if (!ETAG_CONTENT_TYPE.test(type)) return null;
	const bytes = await response.clone().arrayBuffer();
	const digest = await crypto.subtle.digest('SHA-256', bytes);
	const tag = Array.from(new Uint8Array(digest).slice(0, 16), (byte) =>
		byte.toString(16).padStart(2, '0')
	).join('');
	return `"${tag}"`;
}

/** Weak comparison per RFC 9110 §13.1.2; `*` matches any current tag. */
function etagMatches(ifNoneMatch: string | null, etag: string): boolean {
	if (!ifNoneMatch) return false;
	const strip = (value: string) => value.trim().replace(/^W\//, '');
	const target = strip(etag);
	return ifNoneMatch
		.split(',')
		.some((candidate) => candidate.trim() === '*' || strip(candidate) === target);
}

/** Build the 304 from the headers the 200 would have carried. */
function notModifiedResponse(headers: Headers): Response {
	const out = new Headers(headers);
	out.delete('Content-Length');
	return new Response(null, { status: 304, headers: out });
}

const isHtmlResponse = (response: Response) =>
	(response.headers.get('Content-Type') ?? '').toLowerCase().startsWith('text/html');

/** Assets whose bytes never change under a given URL. */
const IMMUTABLE = /^\/_astro\//;

/**
 * Stable filenames rather than content-hashed ones, for the one dynamic route
 * that still lands here: the generated social cards. Everything else this used
 * to cover — fonts, the favicon set, raster art — is answered by Workers Assets
 * before the Worker runs, so its policy lives in `public/_headers` instead.
 * A month, not a year with `immutable`, so a redrawn card reaches readers
 * within 30 days rather than never.
 */
const LONG_LIVED = /^\/(fonts|og|img|optimized)\/|\.(webp|png|svg|ico)$/;

/**
 * HTML is the revalidate-every-visit policy for the browser, and a 60s hold
 * for the Worker's own cache: anonymous renders are stored under
 * edgeCacheKey's `/__host/<host>` key for a minute, then re-rendered, so an
 * edit in the admin still reaches a reader within a minute without a purge.
 * Personalised renders never enter that cache, because their request is not
 * cacheable at all (`isCacheable` below) or carries NO_STORE.
 *
 * The zone Cache Rule carries an `http.host` clause for the same reason:
 * its cache key does not separate hosts, so a hostless copy of the apex
 * could answer www byte for byte before the www-to-apex 301 below could
 * run. With the rule host-scoped to the apex, www is never eligible and
 * the redirect still comes from the Worker. Live, however, the zone
 * answers `cf-cache-status: BYPASS` for Worker-rendered HTML, cards and
 * feeds (checked 2026-11-12): the Worker overrides the rule on this
 * compatibility date, so the zone hold the CDN header below advertises
 * does not happen. The Worker hold below is therefore the mechanism, and
 * the CDN header is kept for other CDNs and for a future zone pass, not
 * relied on for Cloudflare. Editor and preview renders use NO_STORE
 * instead, which is the value the zone Cache Rule will not override.
 *
 * Feeds, images, the immutable routes and the social cards set public
 * policies and are unaffected — they are still stored on their own TTLs.
 */
const EDGE_SECONDS = 600;
const IMMUTABLE_SECONDS = 31536000;

const HTML_CACHE = 'private, max-age=0, must-revalidate';
/**
 * The TTL written on the anonymous copy stored in the Worker's own Cache API.
 * It is never sent to the browser or advertised as `CDN-Cache-Control`: the
 * browser policy above stays private and the 60s hold is internal to the
 * Worker (a HIT restores HTML_CACHE via EDGE_BROWSER_POLICY).
 */
const HTML_CDN_CACHE = 'public, max-age=60, must-revalidate';

/**
 * The one value Cloudflare's Cache Rule cannot override, and the reason editor
 * and preview responses use it instead of `private`. `private` only tells
 * shared caches that are listening; `no-store` is what actually keeps a copy
 * out of the zone cache, and it also makes the Worker's own `cache.put` skip
 * the response. A browser that receives it directly is told not to store it
 * either, which is the right answer for a personalised or token-bearing page.
 */
const NO_STORE = 'private, no-store';

/**
 * Where a copy stored in the Worker's own cache keeps the browser-facing
 * policy it was written with.
 *
 * The stored copy must carry `max-age=60` (or the route's own TTL) or the
 * Cache API treats the page as unstoreable — but that same copy is what a
 * cache HIT hands back, so without this marker every reader after the first
 * would also be told `max-age=60` instead of the revalidate-every-visit
 * policy the route sent. It is internal to the cache and removed on the way
 * out, so a browser only ever sees the policy the first render wrote.
 */
const EDGE_BROWSER_POLICY = 'X-Edge-Browser-Cache-Control';

/**
 * "Is this per-user?" is the whole caching policy, and the hardest question
 * in the file. A cached copy is shared: whoever renders it first, everyone
 * gets. So the rule in one line is: cache only anonymous renders, and never
 * let a header turn an anonymous request into an uncached one on demand.
 *
 * The previous rule pattern-matched cookie *names* (any `emdash*` or `ec*`
 * cookie counted as signed in) and failed in both directions at once. A real
 * editor carries the session in `astro-session`, which the pattern missed —
 * so a personalised render could be stored under the page's URL and the admin
 * bar reach readers. And a stranger needed nothing: `Cookie: emdash=fake`
 * carried every request past the cache into a full render, which is
 * DDoS as a feature (verified live: that one header flipped the page from
 * HIT to MISS).
 *
 * The signal is whether the session resolves, not the cookie's name. EmDash
 * renamed the session cookie to `__Host-astro-session` in production builds
 * in 1.8; under `astro dev` and during the one-release carry-over it is still
 * `astro-session`. Either name has to reach the same check, or an editor on a
 * production build could be served a shared copy:
 *
 *  - no session cookie → nobody is claiming one → no session read at all
 *    (EmDash #733: reading on every anonymous request turns normal traffic
 *    into a flood of store misses).
 *  - a bogus session cookie → no such session in the store → EmDash renders
 *    a plain anonymous page → safe to share, and a repeat of the same shape
 *    is a cache hit rather than a render.
 *  - a real session cookie → the render carries an editor's context →
 *    never stored, never served from a stored copy to anyone.
 *
 * The read mirrors EmDash's own `resolveSessionUser`: fail-closed with the
 * same 3 s backstop, so a stalled store read can neither hang the request
 * nor grant editor context — it can only drop it.
 */
type MaybeSession = { get(key: string): Promise<unknown> } | undefined;
type WaitUntil = ((promise: Promise<unknown>) => void) | undefined;

/** The Cloudflare request context @astrojs/cloudflare puts on locals. */
const waitUntilFor = (locals: unknown): WaitUntil => {
	const cfContext = (locals as { cfContext?: { waitUntil?: WaitUntil } } | undefined)?.cfContext;
	return cfContext?.waitUntil ? cfContext.waitUntil.bind(cfContext) : undefined;
};

/** Hosts served by local Astro or Wrangler development, never the public zone. */
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/** EmDash 1.8+ prefixes the production session cookie with `__Host-`. */
const SESSION_COOKIE = /(?:^|;\s*)(?:__Host-)?astro-session=/;

async function hasLiveSession(
	request: Request,
	session: MaybeSession,
	waitUntil?: WaitUntil
): Promise<boolean> {
	const cookie = request.headers.get('Cookie') ?? '';
	if (!SESSION_COOKIE.test(cookie) || !session) return false;
	const read = Promise.resolve(session.get('user')).catch(() => undefined);
	// Anchor the read with the request context the way EmDash's own
	// resolveSessionUser does: a cancelled request must not leave a
	// never-settling promise behind in the isolate.
	if (waitUntil)
		waitUntil(
			read.then(
				() => undefined,
				() => undefined
			)
		);
	let timer: ReturnType<typeof setTimeout> | undefined;
	const timeout = new Promise<undefined>((resolve) => {
		timer = setTimeout(() => resolve(undefined), 3000);
	});
	try {
		const user = await Promise.race([read, timeout]);
		return user !== undefined && user !== null;
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}

/** URL state that renders a per-reader result rather than the shared page. */
const PERSONALIZED_QUERY_PARAMS = ['_preview', SUBSCRIBED_PARAM, SUBSCRIBE_ERROR_PARAM];

/**
 * Only an HTML page can render a draft preview or the newsletter result banner.
 * Feeds, JSON, markdown, social cards, the résumé documents and the admin are
 * never personalized by those parameters, so letting them opt out of the
 * cache would turn a query string into a cache-bypass lever.
 */
const HTML_PATH =
	/^(?!\/_emdash(?:\/|$)|\/og\/)(?!.*\.(?:xml|json|md|txt|pdf|png|jpe?g|webp|svg|ico|webmanifest)$).*$/i;

const hasPersonalizedQuery = (url: URL) =>
	HTML_PATH.test(url.pathname) &&
	PERSONALIZED_QUERY_PARAMS.some((param) => url.searchParams.has(param));

/**
 * Request shapes carrying per-person content that no session can explain
 * away: personalized query state. It stays out of the cache. Everything else
 * that is a plain GET of a public path is cacheable unless a live session is
 * attached to it. Bearer credentials are not inspected here: the only bearer
 * surfaces (/mcp and /_emdash) are answered outside this middleware, and an
 * unvalidated Authorization header must never be able to force a render.
 */
const isCacheable = async (context: {
	request: Request;
	url: URL;
	session?: MaybeSession;
	waitUntil?: WaitUntil;
}): Promise<boolean> => {
	const { request, url } = context;
	// Miniflare persists Cache API entries across restarts. The Cloudflare
	// adapter also bundles DEV false under `astro dev`, so loopback needs its
	// own guard or template edits keep appearing stale until the cache expires.
	if (import.meta.env.DEV || LOOPBACK_HOSTS.includes(url.hostname)) return false;
	if (request.method !== 'GET' || url.pathname.startsWith('/_emdash')) return false;
	if (hasPersonalizedQuery(url)) return false;
	return !(await hasLiveSession(request, context.session, context.waitUntil));
};

/**
 * The other origin a path belongs to, or null when this Worker already owns it.
 *
 * seanbehan.ca is the canonical home for writing and for everything else besides
 * projects: posts, CMS pages, the feed, the résumé, services and the legal
 * pages. The codebam Worker redirects all of them there, which keeps the
 * handle's origin a portfolio rather than a second copy of the writing.
 *
 * Projects point the other way: the case studies are the handle's portfolio and
 * stay on codebam.ca, so seanbehan.ca redirects them across.
 *
 * Exported because the redirect rules are worth testing without a Worker.
 */
export function owningSite(pathname: string, id: string): 'seanbehan' | 'codebam' | null {
	if (
		id === 'codebam' &&
		(pathname === '/posts' ||
			pathname.startsWith('/posts/') ||
			pathname.startsWith('/pages/') ||
			pathname === '/rss.xml' ||
			pathname === '/links' ||
			pathname === '/resume' ||
			pathname === '/resume.md' ||
			pathname === '/resume.pdf' ||
			pathname === '/resume.txt' ||
			pathname === '/services' ||
			pathname === '/legal' ||
			pathname.startsWith('/legal/'))
	) {
		return 'seanbehan';
	}
	if (id === 'seanbehan' && (pathname === '/projects' || pathname.startsWith('/projects/'))) {
		return 'codebam';
	}
	return null;
}

export const onRequest = defineMiddleware(async (context, next) => {
	const { pathname } = context.url;

	// The Cloudflare adapter bundles this middleware with DEV false even under
	// `astro dev`, so loopback needs its own guard: there is no local TLS listener
	// for the production HTTPS and cross-origin redirects to reach.
	if (!import.meta.env.DEV && !LOOPBACK_HOSTS.includes(context.url.hostname)) {
		const target = new URL(context.url);
		let redirect = false;

		if (target.protocol !== 'https:') {
			target.protocol = 'https:';
			redirect = true;
		}
		if (target.hostname === 'www.seanbehan.ca' || target.hostname === 'www.codebam.ca') {
			target.hostname = target.hostname.slice(4);
			redirect = true;
		}
		if (
			!target.pathname.startsWith('/_emdash') &&
			target.pathname.length > 1 &&
			target.pathname.endsWith('/')
		) {
			target.pathname = target.pathname.replace(/\/+$/, '');
			redirect = true;
		}

		// The shared database does not imply two indexed copies. Writing and the
		// résumé belong to Sean's domain; projects belong to the code-first
		// domain. The résumé redirect also keeps old links working — a footer
		// link on codebam resolves.
		const owner = owningSite(target.pathname, site.id);
		if (owner) {
			target.host = new URL(SITES[owner].url).host;
			redirect = true;
		}

		if (redirect) {
			const headers = new Headers(SECURITY_HEADERS);
			headers.set('Content-Security-Policy', DATA_CSP);
			headers.set('Location', target.toString());
			headers.set('Cache-Control', 'private, no-store');
			headers.set('Referrer-Policy', 'no-referrer');
			return new Response(null, { status: 301, headers });
		}
	}
	// A reader that asked for markdown or JSON is served the suffixed variant
	// of the same page — `/posts/example.md` — rendered by an endpoint rather
	// than rewritten into another URL. Doing it here, below the redirects, is
	// what makes it free: the suffixed path is the Worker's own cache key and
	// purge entry, and a bot that already knows the suffix arrives at the
	// identical response without the header at all. Cloudflare's outer cache
	// still sees the bare URL, so the Vary added below and the Cache Rule in
	// docs/edge-caching.md keep its HTML copy away from the other formats.
	const variant = negotiatedPath(context.request, context.url);

	const cache = caches.default;
	const cacheable = await isCacheable({ ...context, waitUntil: waitUntilFor(context.locals) });
	// The match and the put must use this one key, or the second misses the
	// first. With a variant, the key is the variant's URL: an unanswered
	// markdown request must never be served the page a browser cached.
	const key = cacheable
		? edgeCacheKey(variant ? new URL(variant, context.url) : context.url)
		: null;

	if (key) {
		const hit = await cache.match(key);
		if (hit) {
			const response = new Response(hit.body, hit);
			// Put the route's browser policy back. An entry written before this
			// marker existed keeps its stored header (the old behaviour) until
			// the edge window replaces it.
			const browserPolicy = response.headers.get(EDGE_BROWSER_POLICY);
			if (browserPolicy) {
				response.headers.set('Cache-Control', browserPolicy);
				response.headers.delete(EDGE_BROWSER_POLICY);
			}
			response.headers.set('X-Edge-Cache', 'HIT');
			const etag = response.headers.get('ETag');
			if (etag && etagMatches(context.request.headers.get('If-None-Match'), etag)) {
				return notModifiedResponse(response.headers);
			}
			return response;
		}
	}

	// The suffixed path rather than a new Request: `next(path)` rewrites the
	// routing without re-entering this middleware, so negotiation runs exactly
	// once per request.
	const response = await next(variant ?? undefined);

	// Astro's Cloudflare cache provider writes `Cloudflare-CDN-Cache-Control:
	// public` whenever a route calls Astro.cache.set(). Cloudflare gives that
	// header priority over Cache-Control, so leaving it would turn the
	// private/no-store policies and the short Worker windows below into the
	// zone's heuristic TTL. The Worker's own cache is the only shared cache
	// this policy describes.
	response.headers.delete('Cloudflare-CDN-Cache-Control');
	response.headers.delete('CDN-Cache-Control');

	// Astro's dev image endpoint mislabels its own output as text/html, and the
	// nosniff below then makes Chromium refuse every astro:assets image in
	// development: blank panels where production shows the mockups, which is a
	// trap for anyone reviewing the design locally. Production never reaches
	// this for those images — the build emits static hashed files that Workers
	// Assets answers before the Worker runs — so the correction is local-only,
	// including loopback when the adapter bundles DEV as false.
	if (
		(import.meta.env.DEV || LOOPBACK_HOSTS.includes(context.url.hostname)) &&
		pathname === '/_image'
	) {
		const format = context.url.searchParams.get('f') ?? 'webp';
		const mime =
			{ webp: 'image/webp', png: 'image/png', jpeg: 'image/jpeg', avif: 'image/avif' }[format] ??
			'image/webp';
		response.headers.set('Content-Type', mime);
	}

	for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
		response.headers.set(name, value);
	}

	// Public post media is not admin surface. EmDash's media route is a public
	// endpoint that refuses private keys and sets its own sandbox CSP and public
	// cache policy (revalidate for replaceable images, immutable for other
	// types); it used to fall into the /_emdash admin branch below and lose all
	// three. Keep the site's security headers, leave the route's own policy
	// alone, and only fill in a public fallback if a response arrived without
	// one.
	if (isPublicMediaPath(pathname)) {
		if (!response.headers.has('Content-Security-Policy')) {
			response.headers.set('Content-Security-Policy', DATA_CSP);
		}
		if (!response.headers.has('Cache-Control')) {
			response.headers.set(
				'Cache-Control',
				response.status === 200 ? 'public, max-age=0, must-revalidate' : NO_STORE
			);
		}
		return response;
	}

	// The Server-Timing strip moved to src/worker.ts: EmDash's
	// outermost middleware re-adds it after this chain returns,
	// so deleting it here is undone on the way back out.
	// Cloudflare's edge cache is consulted before this Worker runs, so the bare
	// URL needs to tell it that Accept changes the answer. The Cache Rule in
	// docs/edge-caching.md turns this into a cache-key dimension; without that
	// rule Cloudflare ignores the header and a cached HTML copy could answer a
	// markdown request.
	if (variant || isNegotiablePath(pathname)) {
		addVary(response.headers, 'Accept');
	}
	// A preview's token can be revoked or expire, and a newsletter result banner
	// belongs only to the reader returning from the list service. The Worker
	// refuses both in isCacheable, but the zone cache sits upstream of this
	// middleware: without no-store Cloudflare can still hold either response.
	if (hasPersonalizedQuery(context.url)) {
		response.headers.set('Cache-Control', NO_STORE);
	}

	if (pathname.startsWith('/_emdash')) {
		// Public media already returned above; everything left is admin/API.
		//
		// The CSP above describes the site's own pages, and the admin is not one:
		// it is a React application EmDash ships and updates, and under a policy
		// written for a static-rendered blog it loaded as far as "Loading
		// EmDash..." and stopped. Pinning it here would mean chasing the CMS's
		// bundle from one release to the next; the panel is behind authentication
		// and sends its own policy, so the site's hash list is deleted here and
		// EmDash's is what the panel runs under. Stored post content is escaped
		// before it reaches the admin (portable-text / shiki / sanitizeHref), so
		// the weaker inline policy is why content must never bypass that
		// escaping, rather than a reason to pin a bundle we cannot track.
		//
		// The rest of the headers stay: nothing about an admin panel wants MIME
		// sniffing, a leaked referrer, or the option of being framed.
		//
		// EmDash 1.7.0's own admin policy still allows 'unsafe-inline' in
		// script-src/style-src. Tightening that needs an upstream release with
		// nonces/hashes for the React bundle, or a Cloudflare Access gate in
		// front of /_emdash/admin — neither is a middleware-level change.
		response.headers.delete('Content-Security-Policy');
		response.headers.set('Permissions-Policy', ADMIN_PERMISSIONS_POLICY);
		response.headers.set('Cache-Control', 'private, no-store');
		return response;
	}

	// EmDash's visual-editing toolbar is the one inline it injects into a
	// public page, and only for editors. Astro hashed the page for anonymous
	// readers and never saw this tool, so it can't carry one of their hashes
	// (and a hash would not coexist with an inline allowance, per CSP3). The
	// only browser that ever receives it already resolved a session and is the
	// one editing, so it gets the inline-allowing policy from the same
	// directive set; everyone else keeps the strict one.
	if ((context.locals?.user?.role ?? 0) >= 30) {
		response.headers.set('Content-Security-Policy', EDITOR_CSP);
		// An editor's render carries EmDash's toolbar and the inline-allowing
		// CSP. `private` was zone-eligible because the Cache Rule overrides it,
		// so a personalised render could be served to anonymous readers for
		// the rule's whole TTL. `no-store` is the only value that survives it.
		response.headers.set('Cache-Control', NO_STORE);
	}

	// Data responses carry a default-deny CSP of their own. Besides refusing
	// script execution if a JSON/XML/markdown answer is opened directly, it
	// keeps EmDash's finalizeResponse from rewriting our X-Frame-Options: DENY
	// to SAMEORIGIN on routes that have no document policy of their own.
	if (!response.headers.has('Content-Security-Policy') && !isHtmlResponse(response)) {
		response.headers.set('Content-Security-Policy', DATA_CSP);
	}

	// What the route asked for, read before the defaults above can replace it:
	// a feed wants an hour, a social card a month, and the stored copy has to
	// honour that or the Cache API expires it on the HTML schedule instead.
	const routeCache = response.headers.get('Cache-Control');

	if (!response.headers.has('Cache-Control')) {
		if (response.status !== 200) {
			// A missing card, image or route is a 404 for a moment, not a year: a
			// 30-day LONG_LIVED entry on a 404 would keep answering it after the
			// slug was published.
			response.headers.set('Cache-Control', NO_STORE);
		} else if (IMMUTABLE.test(pathname)) {
			response.headers.set('Cache-Control', 'public, max-age=31536000, immutable');
		} else if (LONG_LIVED.test(pathname)) {
			response.headers.set('Cache-Control', 'public, max-age=2592000');
		} else {
			// No CDN-Cache-Control: public while Cache-Control said private was a
			// contradiction, and Cloudflare bypasses Worker HTML anyway. The 60s
			// hold is the Worker cache below, not a zone policy.
			response.headers.set('Cache-Control', HTML_CACHE);
		}
	}

	// A stable validator for rendered responses. Routes with their own ETag
	// (the résumé artifacts, uploaded media) keep it.
	if (
		context.request.method === 'GET' &&
		response.status === 200 &&
		!response.headers.has('ETag') &&
		response.body !== null
	) {
		const etag = await contentEtag(response);
		if (etag) response.headers.set('ETag', etag);
	}

	const cacheControl = response.headers.get('Cache-Control')?.toLowerCase() ?? '';
	// The one case `private` may be stored: anonymous HTML the middleware
	// itself stamped with HTML_CACHE above (no route policy, not an asset
	// path). It is stored for the Worker window only, and the HIT path
	// restores the private browser policy from EDGE_BROWSER_POLICY, so the
	// browser never sees the stored value. NO_STORE always wins, which is
	// what keeps editor and preview renders out.
	const isHtmlWindow = !routeCache && !IMMUTABLE.test(pathname) && !LONG_LIVED.test(pathname);
	const safeToStore =
		!cacheControl.includes('no-store') &&
		!response.headers.has('Set-Cookie') &&
		(isHtmlWindow ? true : !cacheControl.includes('private'));

	if (key && response.status === 200 && safeToStore) {
		// The stored copy is read by `cache.match` above and never by the browser
		// directly, so it is put away with the edge window instead of the reader
		// instructions (`max-age=0, must-revalidate`); the Cache API would honour
		// the zero and store nothing. The browser policy is kept in
		// EDGE_BROWSER_POLICY and restored by the HIT path above.
		const stored = new Response(response.clone().body, response);
		stored.headers.set(EDGE_BROWSER_POLICY, response.headers.get('Cache-Control') ?? HTML_CACHE);
		// Three answers, in this order. EmDash image URLs identify immutable
		// source bytes and transform options, so a year. Anonymous HTML the
		// middleware stamped gets the 60s window. A route that set its own
		// policy keeps it — this used to overwrite every one of them with
		// EDGE_SECONDS, which quietly cut the social cards from a month to ten
		// minutes and put satori and resvg back to work on every card, every ten
		// minutes, forever.
		stored.headers.set(
			'Cache-Control',
			pathname === '/_image'
				? `public, max-age=${IMMUTABLE_SECONDS}, immutable`
				: isHtmlWindow
					? HTML_CDN_CACHE
					: (routeCache ?? `public, max-age=${EDGE_SECONDS}`)
		);
		stored.headers.delete('X-Edge-Cache');
		// Hand the put to the request context when it exists so the response can
		// leave the Worker immediately; tests and older adapters await it.
		const put = cache.put(key, stored);
		const waitUntil = waitUntilFor(context.locals);
		if (waitUntil) waitUntil(put);
		else await put;
		response.headers.set('X-Edge-Cache', 'MISS');
	}

	// Answer a matching validator with an empty 304 before the body leaves the
	// Worker; the stored copy above still exists for the next caller.
	const etag = response.headers.get('ETag');
	if (
		context.request.method === 'GET' &&
		response.status === 200 &&
		etag &&
		etagMatches(context.request.headers.get('If-None-Match'), etag)
	) {
		return notModifiedResponse(response.headers);
	}

	return response;
});
