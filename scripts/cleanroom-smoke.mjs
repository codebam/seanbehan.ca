#!/usr/bin/env node
/**
 * Credential-free clean-room smoke: clone-to-test-to-build on a machine with
 * no Cloudflare login, proving the local verify pipeline needs no deploy, no
 * remote D1/R2 and no `wrangler` credentials.
 *
 * One command, five steps, PASS/FAIL/WARN per step, non-zero exit on failure:
 *
 *   node scripts/cleanroom-smoke.mjs
 *
 * (a) git status — a dirty tree is a WARN, not a failure: the harness itself
 *     is uncommitted the first time it runs, and a dirty tree still tells you
 *     whether the committed code passes.
 * (f) credentials — CLOUDFLARE_API_TOKEN, CF_API_TOKEN and
 *     CLOUDFLARE_ACCOUNT_ID are deleted from the child environment before any
 *     step runs. The build tolerates their absence (it never needed them;
 *     only deploy/migrate do), so they are removed outright rather than
 *     replaced with dummy values, which would prove nothing. Names only are
 *     ever printed, never values.
 * (b) `npm run test:run`, (c) `npm run check`, (d) `npm run build`.
 * (e) dist/ assertion — this site is server-rendered (`output: 'server'`
 *     with the Cloudflare adapter), so the build emits a Worker bundle, not
 *     static pages: `dist/server/entry.mjs` beside `dist/client/`, and no
 *     `dist/index.html` ever exists. The assertion therefore accepts either
 *     shape and reports which one matched; a missing dist/ fails either way.
 *
 * `scripts/smoke.mjs` is deliberately not called: it asks a *running* site
 * for one of everything and needs a dev server with a seeded local bucket,
 * which is a different check from clone-to-build. No step here deploys,
 * touches remote D1/R2, or runs a wrangler command at all.
 */

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

/** Cloudflare credential env names the clean-room run must not carry. */
const SECRET_ENV = ['CLOUDFLARE_API_TOKEN', 'CF_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'];

const childEnv = { ...process.env };
for (const name of SECRET_ENV) delete childEnv[name];

let passed = 0;
let failed = 0;
let warned = 0;

function pass(label, detail = '') {
	passed++;
	console.log(`PASS ${label}${detail ? ` — ${detail}` : ''}`);
}

function fail(label, detail = '') {
	failed++;
	console.log(`FAIL ${label}${detail ? ` — ${detail}` : ''}`);
}

function warn(label, detail = '') {
	warned++;
	console.log(`WARN ${label}${detail ? ` — ${detail}` : ''}`);
}

/** (a) Dirty is a warning, never a failure — see the header. */
function checkGitStatus() {
	const res = spawnSync('git', ['status', '--porcelain'], {
		cwd: root,
		env: childEnv,
		encoding: 'utf8'
	});
	if (res.error) {
		warn('git status clean check', `git unavailable (${res.error.message})`);
		return;
	}
	const lines = res.stdout.trim().split('\n').filter(Boolean);
	if (res.status !== 0 || lines.length) {
		warn(
			'git status clean check',
			`working tree dirty (${lines.length} changed path(s)); result reflects uncommitted changes`
		);
	} else {
		pass('git status clean check', 'working tree clean');
	}
}

/** (f) Report, by name only, which credentials the parent carried and that
    the child steps run without them. */
function checkCredentials() {
	const present = SECRET_ENV.filter((name) => name in process.env);
	pass(
		'credential-free environment',
		present.length
			? `unset for child steps: ${present.join(', ')} (were set in parent; values never printed)`
			: `unset for child steps: ${SECRET_ENV.join(', ')} (not set in parent either)`
	);
}

/** Run one npm gate with credentials stripped; inherit stdio so the gate's
    own output stays visible above our PASS/FAIL line. */
function runGate(label, script) {
	const started = Date.now();
	const res = spawnSync(npm, ['run', script], { cwd: root, env: childEnv, stdio: 'inherit' });
	const seconds = ((Date.now() - started) / 1000).toFixed(1);
	if (res.error) {
		fail(label, `${script} could not start (${res.error.message})`);
	} else if (res.status === 0) {
		pass(label, `npm run ${script} (${seconds}s)`);
	} else {
		fail(label, `npm run ${script} exited ${res.status} (${seconds}s)`);
	}
}

/** (e) See the header: SSR builds have no index.html, so accept the Worker
    bundle shape and say which shape was found. */
function checkDist() {
	const dist = new URL('../dist/', import.meta.url);
	if (!existsSync(dist)) {
		fail('build output in dist/', 'dist/ does not exist after build');
		return;
	}
	if (existsSync(new URL('index.html', dist))) {
		pass('build output in dist/', 'dist/index.html present');
	} else if (
		existsSync(new URL('server/entry.mjs', dist)) &&
		existsSync(new URL('client/', dist))
	) {
		pass(
			'build output in dist/',
			'server build: dist/server/entry.mjs + dist/client/ (no dist/index.html in an SSR build)'
		);
	} else {
		fail('build output in dist/', 'neither dist/index.html nor the server bundle was found');
	}
}

console.log('clean-room smoke: credential-free clone-to-test-to-build');
checkGitStatus();
checkCredentials();
runGate('test:run', 'test:run');
runGate('check', 'check');
runGate('build', 'build');
checkDist();

console.log(`\nclean-room smoke: ${passed} passed, ${failed} failed, ${warned} warning(s)`);
process.exit(failed ? 1 : 0);
