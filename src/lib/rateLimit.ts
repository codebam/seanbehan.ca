/**
 * A fixed-window rate limit kept in D1.
 *
 * The WAF rule is the primary bound, but the free plan allows one rate-limit
 * rule per zone and that rule lives outside this repo. This is the second,
 * application-owned bound: it ships with the Worker and its migration, and it
 * names the exact routes it protects.
 *
 * It fails open on purpose. A D1 error must not stop a reader from reaching
 * the MCP question tool; the WAF rule still stands behind the window this limiter cannot
 * count.
 *
 * Callers hand in a key built from a visitor address (or another client
 * identifier). That key never reaches D1: it is hashed here first, so the table
 * holds a short-lived bucket identifier rather than a raw IP address. A secret
 * salt (`RATE_LIMIT_SALT`, read from the Worker environment by the caller)
 * turns the hash into a keyed one; without it the hash is still one-way, just
 * less resistant to offline address enumeration.
 */

export interface RateLimitStatement {
	bind(...values: unknown[]): RateLimitStatement;
	first<T>(): Promise<T | null>;
	run(): Promise<unknown>;
}

export interface RateLimitDatabase {
	prepare(query: string): RateLimitStatement;
}

export interface RateLimitOptions {
	key: string;
	limit: number;
	windowSeconds: number;
	/** Secret key for the HMAC that hides the caller's key in D1. */
	salt?: string;
	now?: number;
}

export interface RateLimitResult {
	allowed: boolean;
	count: number;
	limit: number;
	retryAfterSeconds: number;
}

/**
 * Cloudflare writes CF-Connecting-IP itself, so that is the only address this
 * can trust. X-Forwarded-For is appended to whatever the client sent — its
 * first hop is attacker-controlled — and is deliberately never read here. The
 * IPv6 bound keeps a client-supplied line of hex from becoming an arbitrarily
 * long bucket key, and IPv4 octets are checked to be real octets.
 */
const IPV4_PATTERN = /^(?:\d{1,3}\.){3}\d{1,3}$/;
const IPV6_PATTERN = /^[0-9a-fA-F:]{2,45}$/;
const IPV4_MAPPED = /^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i;

const isIpv4 = (value: string): boolean =>
	IPV4_PATTERN.test(value) && value.split('.').every((part) => Number(part) <= 255);

const isIpv6 = (value: string): boolean =>
	value.includes(':') && IPV6_PATTERN.test(value) && value.split(':').length <= 9;

/** Normalise one address; returns null when it is not a valid IPv4 or IPv6 literal. */
export function normalizeClientIp(value: string): string | null {
	const trimmed = value.trim();
	const mapped = IPV4_MAPPED.exec(trimmed);
	if (mapped) return isIpv4(mapped[1]!) ? mapped[1]! : null;
	if (isIpv4(trimmed)) return trimmed;
	if (isIpv6(trimmed)) return trimmed.toLowerCase();
	return null;
}

export function getClientIp(request: Request): string | null {
	// `request.cf` exists only on workerd. Without it — astro dev, or any other
	// local proxy — there is no trustworthy client key, so the caller decides
	// whether to skip or share a fallback bucket.
	const cf = (request as unknown as { cf?: unknown }).cf;
	if (!cf) return null;

	const direct = request.headers.get('CF-Connecting-IP');
	return direct ? normalizeClientIp(direct) : null;
}

/**
 * Read the optional hashing secret out of a Worker env without forcing every
 * caller's binding type to declare it. Secrets added in the dashboard are not
 * in the generated types; a missing secret falls back to an unkeyed hash.
 */
export function rateLimitSalt(env: unknown): string | undefined {
	const value = (env as { RATE_LIMIT_SALT?: unknown } | null | undefined)?.RATE_LIMIT_SALT;
	return typeof value === 'string' && value.length > 0 ? value : undefined;
}

const encoder = new TextEncoder();

const hex = (bytes: Uint8Array): string =>
	Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');

/**
 * One-way bucket identifier for D1.
 *
 * HMAC-SHA-256 with the deployment salt when one is configured; plain SHA-256
 * otherwise. Both are deterministic, so the same visitor lands in the same
 * bucket across isolates, and neither can be read back as the input key.
 */
export async function hashRateLimitKey(key: string, salt?: string): Promise<string> {
	const data = encoder.encode(key);
	if (salt) {
		const cryptoKey = await crypto.subtle.importKey(
			'raw',
			encoder.encode(salt),
			{ name: 'HMAC', hash: 'SHA-256' },
			false,
			['sign']
		);
		const signature = await crypto.subtle.sign('HMAC', cryptoKey, data);
		return hex(new Uint8Array(signature));
	}
	const digest = await crypto.subtle.digest('SHA-256', data);
	return hex(new Uint8Array(digest));
}

const UPSERT = `INSERT INTO site_rate_limits (bucket_key, window_start, count) VALUES (?, ?, 1)
ON CONFLICT(bucket_key, window_start) DO UPDATE SET count = site_rate_limits.count + 1
RETURNING count, window_start`;

const CLEANUP = 'DELETE FROM site_rate_limits WHERE window_start < ?';

/**
 * Old enough for every window in use: the longest is the hourly `mcp-ask`
 * bucket, whose start can be up to 3599 seconds old while still live.
 */
export const RATE_LIMIT_RETENTION_SECONDS = 3600;

export async function consumeRateLimit(
	db: RateLimitDatabase,
	{ key, limit, windowSeconds, salt, now = Date.now() }: RateLimitOptions
): Promise<RateLimitResult> {
	// `now` arrives in milliseconds (`Date.now()`), while `windowSeconds` and
	// `window_start` are in epoch seconds. Converting once here keeps bucket
	// boundaries, `Retry-After`, and cleanup cutoffs in the same unit.
	const nowSeconds = Math.floor(now / 1000);
	const windowStart = Math.floor(nowSeconds / windowSeconds) * windowSeconds;

	try {
		const bucketKey = await hashRateLimitKey(key, salt);
		const row = await db
			.prepare(UPSERT)
			.bind(bucketKey, windowStart)
			.first<{ count: number; window_start: number }>();
		if (!row) throw new Error('rate limit upsert returned no row');

		// The insert and the read are one statement, so two Workers in different
		// colos cannot both act on the same count.
		return {
			allowed: row.count <= limit,
			count: row.count,
			limit,
			retryAfterSeconds: Math.max(1, windowSeconds - (nowSeconds - windowStart))
		};
	} catch (error) {
		console.error('rate limit check failed', error);
		return { allowed: true, count: 0, limit, retryAfterSeconds: 0 };
	}
}

/**
 * Delete windows older than the retention floor. Run from the once-a-minute
 * Cron Trigger in src/worker.ts rather than probabilistically from request
 * code: a quiet period with no requests used to leave old rows in D1
 * indefinitely, and the old 1% roll also wrote during a buyer's request path.
 */
export async function pruneRateLimits(
	db: RateLimitDatabase,
	{
		now = Date.now(),
		retentionSeconds = RATE_LIMIT_RETENTION_SECONDS
	}: { now?: number; retentionSeconds?: number } = {}
): Promise<void> {
	const cutoff = Math.floor(now / 1000) - retentionSeconds;
	await db.prepare(CLEANUP).bind(cutoff).run();
}

export function rateLimitResponse(retryAfterSeconds: number): Response {
	return new Response('Too Many Requests', {
		status: 429,
		headers: {
			'Retry-After': String(retryAfterSeconds),
			'Cache-Control': 'private, no-store'
		}
	});
}
