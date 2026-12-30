import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	consumeRateLimit,
	getClientIp,
	hashRateLimitKey,
	pruneRateLimits,
	rateLimitResponse,
	rateLimitSalt,
	RATE_LIMIT_RETENTION_SECONDS,
	type RateLimitDatabase,
	type RateLimitStatement
} from './rateLimit';

/**
 * The migration is read, not repeated: this exercises the exact SQL that
 * `wrangler d1 migrations apply` will run in production.
 *
 * The adapter below sits on node:sqlite rather than better-sqlite3, which is
 * not a dependency of this repo. scripts/repair-post-paragraphs.test.mjs uses
 * the same module to exercise its SQL, and the D1 contract the limiter needs
 * (bind, first, run) is small enough to stand in for exactly.
 */
const MIGRATION = readFileSync(
	new URL('../../migrations/site/0002_site_rate_limits.sql', import.meta.url),
	'utf8'
);

class SqliteStatement implements RateLimitStatement {
	constructor(
		private readonly db: DatabaseSync,
		private readonly query: string,
		private readonly values: (string | number)[] = []
	) {}

	bind(...values: unknown[]): SqliteStatement {
		return new SqliteStatement(this.db, this.query, values as (string | number)[]);
	}

	async first<T>(): Promise<T | null> {
		const row = this.db.prepare(this.query).get(...this.values);
		return (row as unknown as T | undefined) ?? null;
	}

	async run(): Promise<unknown> {
		this.db.prepare(this.query).run(...this.values);
		return { success: true };
	}
}

class SqliteRateLimitDatabase implements RateLimitDatabase {
	private readonly db = new DatabaseSync(':memory:');

	constructor() {
		this.db.exec(MIGRATION);
	}

	prepare(query: string): RateLimitStatement {
		return new SqliteStatement(this.db, query);
	}

	close(): void {
		this.db.close();
	}

	/** The table's live rows, for asserting what the sweep kept. */
	windows(): { windowStart: number; count: number }[] {
		return this.db
			.prepare(
				'SELECT window_start AS windowStart, count FROM site_rate_limits ORDER BY window_start'
			)
			.all() as unknown as { windowStart: number; count: number }[];
	}

	/** Stored bucket keys, for asserting no raw address reaches D1. */
	bucketKeys(): string[] {
		return (
			this.db
				.prepare('SELECT bucket_key FROM site_rate_limits ORDER BY bucket_key')
				.all() as unknown as {
				bucket_key: string;
			}[]
		).map((row) => row.bucket_key);
	}
}

const openDatabases: SqliteRateLimitDatabase[] = [];

const openDatabase = (): SqliteRateLimitDatabase => {
	const db = new SqliteRateLimitDatabase();
	openDatabases.push(db);
	return db;
};

beforeEach(() => {
	// No probabilistic sweep exists any more; cleanup is exercised directly via
	// pruneRateLimits below.
});

afterEach(() => {
	vi.restoreAllMocks();
	for (const db of openDatabases.splice(0)) db.close();
});

describe('consumeRateLimit', () => {
	it('allows the limit inside one window and denies the call after it', async () => {
		const db = openDatabase();
		// Realistic Date.now() millisecond epoch: 1_700_000_020_000 ms is
		// 1_700_000_020 s, which is 40 s into the 60 s window starting at 1_699_999_980.
		const options = {
			key: 'ask:203.0.113.7',
			limit: 3,
			windowSeconds: 60,
			now: 1_700_000_020_000
		};

		for (let attempt = 1; attempt <= 3; attempt += 1) {
			const result = await consumeRateLimit(db, options);
			expect(result.allowed).toBe(true);
			expect(result.count).toBe(attempt);
			expect(result.limit).toBe(3);
		}

		// Advancing 500 ms stays inside the same 60 s window (regression for the
		// ms-vs-seconds bug that rotated 60 s buckets every 60 ms).
		const denied = await consumeRateLimit(db, { ...options, now: options.now + 500 });
		expect(denied.allowed).toBe(false);
		expect(denied.count).toBe(4);
		expect(denied.retryAfterSeconds).toBe(20);
		expect(denied.retryAfterSeconds).toBeGreaterThanOrEqual(1);
		expect(denied.retryAfterSeconds).toBeLessThanOrEqual(60);
	});

	it('starts a fresh counter in the next window', async () => {
		const db = openDatabase();
		const options = {
			key: 'ask:203.0.113.7',
			limit: 1,
			windowSeconds: 60,
			now: 1_700_000_010_000
		};

		expect((await consumeRateLimit(db, options)).allowed).toBe(true);
		expect(
			(await consumeRateLimit(db, { ...options, now: options.now + 59_000 - 30_000 })).allowed
		).toBe(false);

		const next = await consumeRateLimit(db, { ...options, now: options.now + 60_000 });
		expect(next.allowed).toBe(true);
		expect(next.count).toBe(1);
	});

	it('keeps different keys in different buckets', async () => {
		const db = openDatabase();
		const base = { limit: 1, windowSeconds: 60, now: 1_700_000_000_000 };

		expect((await consumeRateLimit(db, { ...base, key: 'ask:198.51.100.1' })).allowed).toBe(true);
		expect((await consumeRateLimit(db, { ...base, key: 'ask:198.51.100.1' })).allowed).toBe(false);
		expect((await consumeRateLimit(db, { ...base, key: 'ask:198.51.100.2' })).allowed).toBe(true);
	});

	it('prunes windows older than the retention floor deterministically', async () => {
		const db = openDatabase();
		const options = { key: 'ask:203.0.113.7', limit: 10, windowSeconds: 60 };

		await consumeRateLimit(db, { ...options, now: 1_700_000_000_000 });
		expect(db.windows()).toEqual([{ windowStart: 1_699_999_980, count: 1 }]);

		// Quiet period: a cron sweep with no request still removes the stale row.
		await pruneRateLimits(db, { now: 1_700_000_000_000 + 3_660_000 });
		expect(db.windows()).toEqual([]);

		// A fresh request after the sweep starts a new window, and a sweep
		// while that window is live leaves it alone.
		await consumeRateLimit(db, { ...options, now: 1_700_000_000_000 + 3_660_000 });
		expect(db.windows()).toEqual([{ windowStart: 1_700_003_640, count: 1 }]);
		await pruneRateLimits(db, { now: 1_700_000_000_000 + 3_660_000 + 30_000 });
		expect(db.windows()).toEqual([{ windowStart: 1_700_003_640, count: 1 }]);
	});

	it('does not write a raw visitor address into the D1 bucket key', async () => {
		const db = openDatabase();
		const options = {
			key: 'ask:203.0.113.7',
			limit: 10,
			windowSeconds: 60,
			salt: 'test-salt',
			now: 1_700_000_000_000
		};

		await consumeRateLimit(db, options);
		await consumeRateLimit(db, options);

		expect(db.windows()).toEqual([{ windowStart: 1_699_999_980, count: 2 }]);
		const [bucket] = db.bucketKeys();
		expect(bucket).toMatch(/^[0-9a-f]{64}$/);
		expect(bucket).not.toContain('203.0.113.7');
		expect(bucket).toBe(await hashRateLimitKey('ask:203.0.113.7', 'test-salt'));
	});

	it('hashes the same key identically for one salt and differently for another', async () => {
		const first = await hashRateLimitKey('ask:203.0.113.7', 'salt-a');
		expect(await hashRateLimitKey('ask:203.0.113.7', 'salt-a')).toBe(first);
		expect(await hashRateLimitKey('ask:203.0.113.7', 'salt-b')).not.toBe(first);
		expect(await hashRateLimitKey('ask:198.51.100.9', 'salt-a')).not.toBe(first);
		// Without a configured salt it still hashes rather than storing the key.
		const unsalted = await hashRateLimitKey('ask:203.0.113.7');
		expect(unsalted).toMatch(/^[0-9a-f]{64}$/);
		expect(unsalted).not.toContain('203.0.113.7');
	});

	it('reads an optional RATE_LIMIT_SALT without requiring it', () => {
		expect(rateLimitSalt({ RATE_LIMIT_SALT: 'secret' })).toBe('secret');
		expect(rateLimitSalt({ RATE_LIMIT_SALT: '' })).toBeUndefined();
		expect(rateLimitSalt({})).toBeUndefined();
		expect(rateLimitSalt(null)).toBeUndefined();
	});

	it('retains at least the longest window when pruning', () => {
		expect(RATE_LIMIT_RETENTION_SECONDS).toBeGreaterThanOrEqual(3600);
	});

	it('fails open when the database errors', async () => {
		const error = vi.spyOn(console, 'error').mockImplementation(() => {});
		// A real D1 failure rejects rather than throwing from prepare, so the
		// async path is the one worth pinning.
		const statement: RateLimitStatement = {
			bind: () => statement,
			first: async () => {
				throw new Error('D1 unavailable');
			},
			run: async () => ({ success: true })
		};
		const db: RateLimitDatabase = { prepare: () => statement };

		const result = await consumeRateLimit(db, {
			key: 'ask:203.0.113.7',
			limit: 10,
			windowSeconds: 60,
			now: 1_700_000_000_000
		});

		expect(result).toEqual({ allowed: true, count: 0, limit: 10, retryAfterSeconds: 0 });
		expect(error).toHaveBeenCalledWith('rate limit check failed', expect.any(Error));
	});
});

const requestWith = (headers: Record<string, string>, cf?: unknown) => {
	const request = new Request('https://seanbehan.ca/mcp', { headers });
	if (cf !== undefined) Object.defineProperty(request, 'cf', { value: cf });
	return request;
};

describe('getClientIp', () => {
	it('returns null when request.cf is absent, even with an address header', () => {
		expect(getClientIp(requestWith({ 'CF-Connecting-IP': '203.0.113.7' }))).toBeNull();
		expect(getClientIp(requestWith({ 'X-Forwarded-For': '203.0.113.7' }))).toBeNull();
	});

	it('reads only CF-Connecting-IP and ignores a client-supplied X-Forwarded-For', () => {
		const request = requestWith(
			{
				'CF-Connecting-IP': '203.0.113.7',
				'X-Forwarded-For': '198.51.100.9, 203.0.113.7'
			},
			{ colo: 'YYZ' }
		);

		expect(getClientIp(request)).toBe('203.0.113.7');
		expect(
			getClientIp(requestWith({ 'X-Forwarded-For': '198.51.100.9' }, { colo: 'YYZ' }))
		).toBeNull();
	});

	it('normalises IPv4-mapped IPv6 and rejects junk', () => {
		expect(
			getClientIp(requestWith({ 'CF-Connecting-IP': '::ffff:203.0.113.7' }, { colo: 'YYZ' }))
		).toBe('203.0.113.7');
		expect(
			getClientIp(requestWith({ 'CF-Connecting-IP': 'not an address' }, { colo: 'YYZ' }))
		).toBeNull();
		expect(
			getClientIp(requestWith({ 'CF-Connecting-IP': '999.0.0.1' }, { colo: 'YYZ' }))
		).toBeNull();
		expect(getClientIp(requestWith({ 'CF-Connecting-IP': '2001:DB8::1' }, { colo: 'YYZ' }))).toBe(
			'2001:db8::1'
		);
	});
});

describe('rateLimitResponse', () => {
	it('answers 429 with the retry hint and no-store', () => {
		const response = rateLimitResponse(42);
		expect(response.status).toBe(429);
		expect(response.headers.get('Retry-After')).toBe('42');
		expect(response.headers.get('Cache-Control')).toBe('private, no-store');
	});
});
