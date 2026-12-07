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

// The sandbox Durable Object, re-exported so its binding resolves. Rooms are
// not exported because this site does not enable co-editing: wrangler.jsonc
// binds no EMDASH_ROOMS, so EmDash's own fetch forwards nothing.
export { PluginBridge } from '@emdash-cms/cloudflare/worker';

export default class extends EmDashWorker {
	async fetch(request: Request): Promise<Response> {
		if (new URL(request.url).pathname === '/mcp') {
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
}
