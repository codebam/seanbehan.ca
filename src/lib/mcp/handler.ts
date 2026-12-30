/**
 * The Streamable HTTP transport for /mcp.
 *
 * This is deliberately a Worker-level route rather than an Astro page: MCP is
 * a protocol surface, not a rendered page, so it must not inherit the page
 * cache policy, the content negotiation middleware, or the HTML security
 * headers. It does, however, carry the same baseline hardening as the site and
 * its own CORS policy + no-store cache policy; the handler is stateless (no
 * session id, no server-initiated stream), which the spec allows and which
 * keeps a public read-only server cheap: every request is a self-contained
 * JSON-RPC exchange.
 */
import { SITES } from '../site';
import {
	PROTOCOL_VERSIONS,
	RPC_ERRORS,
	failure,
	initializeResult,
	isJsonRpcRequest,
	responseEncoding,
	sseFrame,
	success,
	type JsonRpcError,
	type JsonRpcResponse
} from './protocol';
import { TOOL_DEFINITIONS, runTool, type McpEnv } from './tools';

/** A question plus its context is small; anything larger is abuse, not input. */
const MAX_BODY_BYTES = 64 * 1024;

/** Read only up to the cap so a chunked request cannot buffer an unbounded body. */
async function readBody(request: Request): Promise<string | null> {
	if (!request.body) return '';
	const reader = request.body.getReader();
	const decoder = new TextDecoder();
	let body = '';
	let bytes = 0;
	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		bytes += value.byteLength;
		if (bytes > MAX_BODY_BYTES) {
			await reader.cancel();
			return null;
		}
		body += decoder.decode(value, { stream: true });
	}
	return body + decoder.decode();
}

/**
 * Baseline headers for every /mcp answer. Kept in step with SECURITY_HEADERS
 * in src/middleware.ts; duplicated because this route is answered in
 * src/worker.ts before the Astro middleware runs. CSP `default-src 'none'` is
 * enough for a JSON API and keeps EmDash's response finalizer from rewriting
 * X-Frame-Options to SAMEORIGIN on responses that carry no other policy.
 */
const BASELINE_HEADERS: Record<string, string> = {
	'X-Content-Type-Options': 'nosniff',
	'Referrer-Policy': 'strict-origin-when-cross-origin',
	'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
	'X-Frame-Options': 'DENY',
	'Permissions-Policy':
		'accelerometer=(), autoplay=(), camera=(), display-capture=(), encrypted-media=(), fullscreen=(), geolocation=(), gyroscope=(), hid=(), idle-detection=(), magnetometer=(), microphone=(), payment=(), picture-in-picture=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()',
	'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
	'Cross-Origin-Opener-Policy': 'same-origin',
	'Cross-Origin-Resource-Policy': 'same-origin'
};

/**
 * Browser origins allowed to call /mcp. MCP clients are normally non-browser
 * and send no Origin at all; a page on another site must not be able to make
 * a visitor's browser POST JSON-RPC here (and spend Workers AI calls), so any
 * allowlisted origin is reflected and everything else is refused.
 */
const ALLOWED_ORIGINS = new Set([
	...Object.values(SITES).map((variant) => new URL(variant.url).origin),
	'https://www.seanbehan.ca',
	'https://www.codebam.ca'
]);

function isAllowedOrigin(origin: string, url: URL): boolean {
	return origin === url.origin || ALLOWED_ORIGINS.has(origin);
}

/** Add a name to an existing `Vary` list without discarding the others. */
function addVary(headers: Record<string, string>, name: string) {
	const values =
		headers.Vary?.split(',')
			.map((value) => value.trim())
			.filter(Boolean) ?? [];
	if (!values.some((value) => value.toLowerCase() === name.toLowerCase())) values.push(name);
	headers.Vary = values.join(', ');
}

function baseHeadersFor(request: Request): Record<string, string> | Response {
	const url = new URL(request.url);
	const origin = request.headers.get('Origin');
	if (origin !== null && !isAllowedOrigin(origin, url)) {
		return new Response('Forbidden', {
			status: 403,
			headers: {
				...BASELINE_HEADERS,
				'Content-Type': 'text/plain; charset=utf-8',
				'Cache-Control': 'no-store'
			}
		});
	}

	const headers: Record<string, string> = { ...BASELINE_HEADERS };
	if (origin !== null) {
		headers['Access-Control-Allow-Origin'] = origin;
		headers['Access-Control-Allow-Methods'] = 'POST, DELETE, OPTIONS';
		// Authorization is deliberately absent: the token-gated `ask` tool is
		// for non-browser clients, which are not subject to CORS preflights.
		headers['Access-Control-Allow-Headers'] =
			'Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID';
		headers['Access-Control-Expose-Headers'] = 'Mcp-Session-Id';
		headers['Access-Control-Max-Age'] = '86400';
		addVary(headers, 'Origin');
	}
	return headers;
}

/** The id to answer on, even when the request itself was malformed. */
function idOf(value: unknown): string | number | null {
	if (!value || typeof value !== 'object') return null;
	const id = (value as { id?: unknown }).id;
	return typeof id === 'string' || typeof id === 'number' ? id : null;
}

/** One JSON-RPC request. `null` means the message was a notification. */
async function dispatch(
	message: { id?: string | number | null; method: string; params?: Record<string, unknown> },
	env: McpEnv,
	request: Request
): Promise<JsonRpcResponse | null> {
	const id = message.id ?? null;
	switch (message.method) {
		case 'initialize':
			return success(id, initializeResult(message.params));
		case 'ping':
			return success(id, {});
		case 'tools/list':
			return success(id, { tools: TOOL_DEFINITIONS });
		case 'tools/call': {
			const params = message.params ?? {};
			const name = params.name;
			if (typeof name !== 'string' || !TOOL_DEFINITIONS.some((tool) => tool.name === name)) {
				return failure(id, RPC_ERRORS.invalidParams, `Unknown tool "${String(name)}".`);
			}
			const args =
				params.arguments && typeof params.arguments === 'object' && !Array.isArray(params.arguments)
					? (params.arguments as Record<string, unknown>)
					: {};
			const result = await runTool(name, args, { env, request });
			return success(id, {
				content: [{ type: 'text', text: result.text }],
				...(result.structured ? { structuredContent: result.structured } : {}),
				...(result.isError ? { isError: true } : {})
			});
		}
		default:
			return failure(id, RPC_ERRORS.methodNotFound, `Method not found: ${message.method}`);
	}
}

export async function handleMcp(request: Request, env: McpEnv): Promise<Response> {
	const base = baseHeadersFor(request);
	if (base instanceof Response) return base;

	const noStore = (headers: Record<string, string> = {}) => ({
		...base,
		'Cache-Control': 'no-store',
		...headers
	});

	const rpcResponse = (
		payload: JsonRpcResponse | null,
		encoding: 'json' | 'sse',
		status = 200,
		headers: Record<string, string> = {}
	): Response => {
		if (!payload) return new Response(null, { status, headers: noStore(headers) });
		if (encoding === 'sse') {
			return new Response(sseFrame(payload), {
				status,
				headers: noStore({ ...headers, 'Content-Type': 'text/event-stream; charset=utf-8' })
			});
		}
		const responseHeaders = noStore({
			...headers,
			'Content-Type': 'application/json; charset=utf-8'
		});
		addVary(responseHeaders, 'Accept');
		return new Response(JSON.stringify(payload), { status, headers: responseHeaders });
	};

	if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: noStore() });

	// The spec lets a server decline the server-to-client stream; a stateless
	// server has nothing to send on it, so GET is explicitly not supported.
	if (request.method === 'GET' || request.method === 'DELETE') {
		return new Response(null, {
			status: request.method === 'DELETE' ? 204 : 405,
			headers: noStore({ Allow: 'POST, DELETE, OPTIONS' })
		});
	}
	if (request.method !== 'POST') {
		return new Response('Method Not Allowed', {
			status: 405,
			headers: noStore({ Allow: 'POST, DELETE, OPTIONS' })
		});
	}

	const encoding = responseEncoding(request.headers.get('Accept'));
	if (encoding === 'unsupported') {
		const headers = noStore({ 'Content-Type': 'application/json; charset=utf-8' });
		addVary(headers, 'Accept');
		return new Response(
			JSON.stringify(
				failure(
					null,
					RPC_ERRORS.invalidRequest,
					'Accept must allow application/json or text/event-stream.'
				)
			),
			{ status: 406, headers }
		);
	}

	// The 2025-06-18 transport spec asks for a 400 when a client sends a
	// protocol version the server does not speak.
	const protocolVersion = request.headers.get('MCP-Protocol-Version');
	if (
		protocolVersion !== null &&
		!(PROTOCOL_VERSIONS as readonly string[]).includes(protocolVersion)
	) {
		const headers = noStore({ 'Content-Type': 'application/json; charset=utf-8' });
		addVary(headers, 'Accept');
		return new Response(
			JSON.stringify(
				failure(
					null,
					RPC_ERRORS.invalidRequest,
					`Unsupported MCP-Protocol-Version. Supported: ${PROTOCOL_VERSIONS.join(', ')}.`
				)
			),
			{ status: 400, headers }
		);
	}

	const declared = Number(request.headers.get('Content-Length') ?? '0');
	if (declared > MAX_BODY_BYTES) {
		return rpcResponse(
			failure(null, RPC_ERRORS.invalidRequest, 'Request body too large.'),
			encoding,
			413
		);
	}

	const body = await readBody(request);
	if (body === null) {
		return rpcResponse(
			failure(null, RPC_ERRORS.invalidRequest, 'Request body too large.'),
			encoding,
			413
		);
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(body);
	} catch {
		return rpcResponse(failure(null, RPC_ERRORS.parse, 'Parse error.'), encoding, 400);
	}

	// 2025-06-18 removed JSON-RPC batching; a batch is answered as one invalid
	// request rather than half-executed.
	if (Array.isArray(parsed)) {
		return rpcResponse(
			failure(null, RPC_ERRORS.invalidRequest, 'Batches are not supported.'),
			encoding,
			400
		);
	}
	if (!isJsonRpcRequest(parsed)) {
		return rpcResponse(
			failure(idOf(parsed), RPC_ERRORS.invalidRequest, 'Invalid Request.'),
			encoding,
			400
		);
	}

	// Notifications get no JSON-RPC response, so the HTTP response is an empty
	// 202. `notifications/initialized` is the one this server acts on, and its
	// action is nothing: the server is stateless.
	if (parsed.id === undefined || parsed.id === null || parsed.method.startsWith('notifications/')) {
		return rpcResponse(null, encoding, 202);
	}

	const response = await dispatch(parsed, env, request);
	return rpcResponse(response as JsonRpcError, encoding, 200);
}

export type { McpEnv } from './tools';
