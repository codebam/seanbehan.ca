import { describe, expect, it } from 'vitest';
import { robotsTxt } from './robots';

const body = robotsTxt();

const RETRIEVAL = [
	'OAI-SearchBot',
	'ChatGPT-User',
	'Claude-SearchBot',
	'Claude-User',
	'PerplexityBot',
	'Perplexity-User',
	'Bingbot'
];

describe('robotsTxt retrieval crawlers', () => {
	it('names every OpenAI, Anthropic, Perplexity and Bing retrieval crawler explicitly', () => {
		for (const bot of RETRIEVAL) {
			expect(body).toContain(`User-agent: ${bot}
`);
		}
	});

	it('allows each retrieval crawler while keeping the CMS and generic API closed', () => {
		for (const bot of RETRIEVAL) {
			const marker = `User-agent: ${bot}
`;
			const start = body.indexOf(marker) + marker.length;
			const group = body.slice(start).split('\n\n')[0];
			expect(group, bot).toContain('Allow: /');
			expect(group, bot).toContain('Allow: /_emdash/api/media/file/');
			expect(group, bot).toContain('Disallow: /_emdash/');
			if (bot === 'PerplexityBot') expect(group, bot).toContain('Disallow: /api/');
		}
	});

	it('keeps the wildcard group crawl-delayed and the sitemap linked', () => {
		expect(body).toContain('Crawl-delay: 1');
		expect(body).toContain('Sitemap: https://seanbehan.ca/sitemap.xml');
	});
});
