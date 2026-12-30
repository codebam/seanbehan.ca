// Worker entry: EmDash's WorkerEntrypoint, extended for the one route EmDash
// does not own.
//
// Extending EmDashWorker rather than spreading the legacy object export is what
// keeps scheduled Workers Cache purges working: EmDash's cron handler clears
// the site's Cache tags through a call back into `emdashInvalidateCache` on the
// default entrypoint, and that call only resolves when the default export is
// EmDashWorker or a subclass of it. The object export still runs the schedule,
// but its purges stop at the co-editing rooms and the plugin bridge — while
// `docs/edge-caching.md` promises a targeted purge on the strength of the
// `Astro.cache.set()` hints in every page.
//
// `/mcp` is answered here, before the Astro pipeline. MCP is a protocol
// surface rather than a page: the endpoint keeps its own headers, its own
// no-store policy and its own JSON-RPC errors instead of inheriting the page
// middleware's cache and content negotiation.
import { EmDashWorker } from '@emdash-cms/cloudflare/worker';
import { handleMcp, type McpEnv } from './lib/mcp/handler';
import { pruneRateLimits, type RateLimitDatabase } from './lib/rateLimit';

// The sandbox Durable Object, re-exported so its binding resolves. Rooms are
// not exported because this site does not enable co-editing: wrangler.jsonc
// binds no EMDASH_ROOMS, so EmDash's own fetch forwards nothing.
export { PluginBridge } from '@emdash-cms/cloudflare/worker';

/**
 * Files Cloudflare reserves for asset/Pages configuration. `public/.assetsignore`
 * keeps them out of Workers Assets, which without this guard sends them on to
 * Astro, where `/_headers` came back as a bare HTTP 500 from the page renderer.
 */
const RESERVED_ASSET_PATHS = new Set(['/_headers', '/_redirects', '/_routes.json', '/_worker.js']);

/** Local Astro or Wrangler development hosts, which have no public TLS listener. */
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1', '[::1]'];

/**
 * /mcp is answered before Astro's middleware runs, so the canonical-host rules
 * that apply to every page (https, apex rather than www) have to be applied
 * here too. Returns the URL to redirect to, or null when already canonical.
 */
function canonicalMcpUrl(url: URL): string | null {
	if (import.meta.env.DEV || LOOPBACK_HOSTS.includes(url.hostname)) return null;
	const target = new URL(url);
	let redirect = false;
	if (target.protocol !== 'https:') {
		target.protocol = 'https:';
		redirect = true;
	}
	if (target.hostname === 'www.seanbehan.ca' || target.hostname === 'www.codebam.ca') {
		target.hostname = target.hostname.slice(4);
		redirect = true;
	}
	return redirect ? target.toString() : null;
}

const NOT_FOUND_HEADERS: Record<string, string> = {
	'Content-Type': 'text/plain; charset=utf-8',
	'Cache-Control': 'private, no-store',
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
	'X-Frame-Options': 'DENY',
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Resource-Policy': 'same-origin',
	'Permissions-Policy':
		'accelerometer=(), autoplay=(), camera=(), display-capture=(), encrypted-media=(), fullscreen=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), magnetometer=(), microphone=(), payment=(), picture-in-picture=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()',
	'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'"
};

export default class extends EmDashWorker {
	async fetch(request: Request): Promise<Response> {
		const url = new URL(request.url);
		const { pathname } = url;
		if (RESERVED_ASSET_PATHS.has(pathname)) {
			return new Response('Not Found', { status: 404, headers: NOT_FOUND_HEADERS });
		}
		if (pathname === '/mcp') {
			const canonical = canonicalMcpUrl(url);
			if (canonical) {
				return new Response(null, {
					status: 301,
					headers: {
						...NOT_FOUND_HEADERS,
						Location: canonical,
						'Cache-Control': 'private, no-store',
						'Referrer-Policy': 'no-referrer'
					}
				});
			}
			// `this.env` holds the bindings at runtime — WorkerEntrypoint's
			// constructor receives them — but not in the types: src/env.d.ts
			// declares `cloudflare:workers` by hand to keep the full Workers
			// types out of the client scripts, and that declaration replaces the
			// runtime module's own, so the WorkerEntrypoint this class inherits
			// from types as an empty base and every read of `this` fails. The
			// cast restores what the ambient typing drops.
			return handleMcp(request, (this as unknown as { env: McpEnv }).env);
		}
		// Everything else — page renders, the admin and API, and the room
		// upgrades EmDash's fetch forwards before Astro runs.
		const response = await super.fetch(request);
		// EmDash's finalizeResponse sets X-Frame-Options: SAMEORIGIN on any
		// response without a CSP, overwriting the DENY the middleware set on
		// data routes and images. The middleware now attaches a CSP to those
		// responses so the branch does not fire, and this outermost layer keeps
		// the configured DENY even if another upstream path slips past it.
		response.headers.set('X-Frame-Options', 'DENY');
		// Server-Timing: EmDash's per-request db and plugin
		// timings — useful locally, fingerprinting fodder
		// elsewhere. The strip lives here, not in
		// src/middleware.ts: EmDash's outermost middleware
		// re-adds the header (finalizeResponse(await
		// next(...))) only after the inner chain — which
		// includes src/middleware.ts — has returned the
		// finished response, so a delete inside it is
		// undone. This entry is the last layer holding
		// the response.
		if (import.meta.env.PROD) {
			response.headers.delete('Server-Timing');
		}
		return response;
	}

	async scheduled(controller: Parameters<EmDashWorker['scheduled']>[0]): Promise<void> {
		const { env, ctx } = this as unknown as {
			env: { DB: RateLimitDatabase; WORKER_ROLE?: string };
			ctx: { waitUntil(promise: Promise<unknown>): void };
		};
		// Deterministic cleanup on the once-a-minute Cron Trigger: old rate-limit
		// windows are deleted every run instead of on a 1% roll inside a
		// request, so a quiet period cannot leave old hashed buckets in D1.
		// Both Workers share one D1 database, so only the primary runs it.
		if (env.WORKER_ROLE !== 'mirror') {
			ctx.waitUntil(
				pruneRateLimits(env.DB).catch((error) => console.error('rate limit cleanup failed', error))
			);
		}
		return super.scheduled(controller);
	}
}
