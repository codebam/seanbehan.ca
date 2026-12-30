import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const script = new URL('../../resume/check-html-fragment.py', import.meta.url).pathname;

const runGate = (html: string) => {
	const dir = mkdtempSync(join(tmpdir(), 'resume-gate-'));
	const file = join(dir, 'resume.html');
	writeFileSync(file, html);
	try {
		return spawnSync('python3', [script, file], { encoding: 'utf8' });
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
};

describe('resume.html fragment gate', () => {
	it('accepts the markup the template emits', () => {
		const result = runGate(
			'<article><h1>Sean Behan</h1><p><a href="/resume">link</a></p></article>'
		);
		expect(result.status).toBe(0);
		expect(result.stdout).toContain('fragment gate: ok');
	});

	it.each([
		['<script>alert(1)</script>', 'not on the allowlist'],
		['<a href="javascript:alert(1)">x</a>', 'contains javascript:'],
		['<a href="//evil.example">x</a>', 'not a safe URL'],
		['<img src="/x.png" onerror="alert(1)">', 'is an event handler'],
		['<p style="color:red">x</p>', 'not allowed'],
		['<p data-x="1">x</p>', 'not on the allowlist']
	])('refuses %s', (html, message) => {
		const result = runGate(html);
		expect(result.status).toBe(1);
		expect(result.stderr).toContain(message);
	});
});
