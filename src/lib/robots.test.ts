import { describe, expect, it } from 'vitest';
import { robotsTxt } from './robots';

const body = robotsTxt();

describe('robotsTxt', () => {
	it('emits exactly one group for the wildcard user-agent', () => {
		// Two `User-agent: *` groups are mergeable per the spec but not merged by
		// every crawler. The wildcard rules belong in one group.
		expect(body.match(/^User-agent: \*$/gm)).toHaveLength(1);
	});

	it('allows the site but keeps crawlers out of the CMS', () => {
		const wildcard = body.slice(
			body.indexOf('User-agent: *'),
			body.indexOf('User-agent: SemrushBot')
		);
		expect(wildcard).toContain('Allow: /');
		expect(wildcard).toContain('Allow: /_emdash/api/media/file/');
		expect(wildcard).toContain('Disallow: /_emdash/');
	});

	it('re-opens the public media file route with a longer Allow than the CMS Disallow', () => {
		// RFC 9309 uses the longest matching rule; the Allow must be at least as
		// specific as the Disallow so post images stay crawlable.
		expect('/_emdash/api/media/file/'.length).toBeGreaterThan('/_emdash/'.length);
		expect(body).toContain('Allow: /_emdash/api/media/file/');
	});

	it('blocks the scrapers that take without giving back', () => {
		for (const bot of ['SemrushBot', 'AhrefsBot', 'Yandex', 'MJ12bot']) {
			expect(body).toContain(`User-agent: ${bot}\nDisallow: /`);
		}
	});

	it('points at this origin\u2019s absolute sitemap', () => {
		expect(body).toContain('Sitemap: https://seanbehan.ca/sitemap.xml');
	});
});
