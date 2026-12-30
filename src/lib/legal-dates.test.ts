import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * The legal hub repeats each policy's effective date because it is a hand-written
 * template, not a reader of the markdown. Keep the copy honest: if the policy is
 * re-dated and the hub is not, this fails before the mismatch reaches the site.
 */
describe('legal policy effective dates', () => {
	it('lists the same effective date the privacy policy states', () => {
		const policy = readFileSync(new URL('../pages/legal/privacy.md', import.meta.url), 'utf8');
		const hub = readFileSync(new URL('../pages/legal/index.astro', import.meta.url), 'utf8');
		const stated = policy.match(/^\*\*Effective (.+?)\*\*$/m)?.[1];
		expect(stated).toBeTruthy();
		expect(hub).toContain(`effective: 'Effective ${stated}'`);
	});
});
