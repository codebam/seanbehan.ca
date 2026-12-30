import { describe, it, expect } from 'vitest';
import { generateRSSFeed, absolutizeUrls, escapeCdata, escapeXml, RSS_URL } from './rssFeed';
import { renderBodyHtml } from './renderBody';
import type { PostSummary } from './types';

// A representative post; its tags deliberately carry the two characters that
// would break the feed if they were interpolated unescaped.
const post: PostSummary = {
	path: '/posts/example',
	slug: 'example',
	meta: {
		title: 'Example Post',
		date: '2026-01-01',
		draft: false,
		description: 'A short description.',
		tags: ['Rock & Roll', 'a<b']
	},
	readingMinutes: 3
};

describe('escapeXml', () => {
	it('escapes the five XML-special characters', () => {
		expect(escapeXml(`&<>"'`)).toBe('&amp;&lt;&gt;&quot;&apos;');
	});
});

describe('escapeCdata', () => {
	it('splits the one sequence that can end a CDATA section', () => {
		expect(escapeCdata('a]]>b')).toBe('a]]]]><![CDATA[>b');
	});
});

describe('generateRSSFeed', () => {
	it('points the atom self link at the real /rss.xml route', () => {
		const feed = generateRSSFeed([post], new Map());
		expect(feed).toContain('href="https://seanbehan.ca/rss.xml"');
		expect(feed).not.toContain('/rss"');
		expect(RSS_URL).toBe('https://seanbehan.ca/rss.xml');
	});

	it('escapes XML-special characters in tags', () => {
		const feed = generateRSSFeed([post], new Map());
		expect(feed).toContain('<category>Rock &amp; Roll</category>');
		expect(feed).toContain('<category>a&lt;b</category>');
		expect(feed).not.toContain('<category>Rock & Roll</category>');
		expect(feed).not.toContain('<category>a<b</category>');
	});

	it('splits a CDATA terminator in an editor-typed title and description', () => {
		const tricky: PostSummary = {
			...post,
			meta: {
				...post.meta,
				title: 'Before ]]> after',
				description: 'Description with ]]> inside.'
			}
		};
		const feed = generateRSSFeed([tricky], new Map());

		expect(feed).toContain('<title><![CDATA[Before ]]]]><![CDATA[> after]]></title>');
		expect(feed).toContain(
			'<description><![CDATA[Description with ]]]]><![CDATA[> inside.]]></description>'
		);
	});

	it('splits a CDATA terminator in content:encoded too', () => {
		const feed = generateRSSFeed([post], new Map([[post.path, '<p>a ]]> b</p>']]));

		expect(feed).toContain(
			'<content:encoded><![CDATA[<p>a ]]]]><![CDATA[> b</p>]]></content:encoded>'
		);
	});

	it('emits one <category> element per tag', () => {
		const feed = generateRSSFeed([post], new Map());
		const matches = feed.match(/<category>/g);
		expect(matches).toHaveLength(2);
	});

	it('includes a non-empty <content:encoded> with the rendered html', () => {
		const feed = generateRSSFeed([post], new Map([['/posts/example', '<p>Full body</p>']]));
		expect(feed).toContain('<content:encoded><![CDATA[<p>Full body</p>]]></content:encoded>');
	});

	it('declares the content namespace on <rss>', () => {
		const feed = generateRSSFeed([], new Map());
		expect(feed).toContain('xmlns:content="http://purl.org/rss/1.0/modules/content/"');
	});

	it('dates the build from the newest post, not the render', () => {
		const older: PostSummary = {
			...post,
			path: '/posts/older',
			slug: 'older',
			meta: { ...post.meta, date: '2025-01-01' }
		};
		const feed = generateRSSFeed([older, post], new Map());

		expect(feed).toContain('<lastBuildDate>Thu, 01 Jan 2026 00:00:00 GMT</lastBuildDate>');
	});

	it('prefers an updated stamp over a newer publish date', () => {
		const touched: PostSummary = {
			...post,
			meta: { ...post.meta, date: '2025-01-01', updated: '2026-03-01T00:00:00.000Z' }
		};
		const feed = generateRSSFeed([touched], new Map());

		expect(feed).toContain('<lastBuildDate>Sun, 01 Mar 2026 00:00:00 GMT</lastBuildDate>');
	});
});

describe('absolutizeUrls', () => {
	it('prefixes root-relative src and href with the origin', () => {
		const html = '<img src="/img/x.webp"/><a href="/posts/other">other</a>';

		expect(absolutizeUrls(html, 'https://seanbehan.ca')).toBe(
			'<img src="https://seanbehan.ca/img/x.webp"/>' +
				'<a href="https://seanbehan.ca/posts/other">other</a>'
		);
	});

	it('leaves absolute, protocol-relative and fragment URLs alone', () => {
		const html =
			'<a href="https://example.com">a</a><img src="//cdn/x.png"/><a href="#section">b</a>';

		expect(absolutizeUrls(html, 'https://seanbehan.ca')).toBe(html);
	});

	it('prefixes root-relative poster and every entry in srcset', () => {
		const html =
			'<video poster="/img/poster.webp"><source srcset="/img/a.webp 1x, /img/b.webp 2x"/></video>';

		expect(absolutizeUrls(html, 'https://seanbehan.ca')).toBe(
			'<video poster="https://seanbehan.ca/img/poster.webp">' +
				'<source srcset="https://seanbehan.ca/img/a.webp 1x, https://seanbehan.ca/img/b.webp 2x"/></video>'
		);
	});

	it('leaves absolute srcset entries alone', () => {
		const html = '<img srcset="https://cdn/x.png 1x, //cdn/y.png 2x"/>';

		expect(absolutizeUrls(html, 'https://seanbehan.ca')).toBe(html);
	});

	it('leaves root-relative URLs inside code blocks alone', () => {
		const html =
			'<p><a href="/posts/x">x</a></p>' +
			'<pre><code class="language-html">&lt;img src="/img/a.png"&gt;</code></pre>' +
			'<p><img src="/img/b.png" /></p>';

		expect(absolutizeUrls(html, 'https://seanbehan.ca')).toBe(
			'<p><a href="https://seanbehan.ca/posts/x">x</a></p>' +
				'<pre><code class="language-html">&lt;img src="/img/a.png"&gt;</code></pre>' +
				'<p><img src="https://seanbehan.ca/img/b.png" /></p>'
		);
	});
});

describe('feed options', () => {
	it('defaults to the whole-site channel', () => {
		const feed = generateRSSFeed([post], new Map());

		expect(feed).toContain('<title>Sean Behan</title>');
		expect(feed).toContain('href="https://seanbehan.ca/rss.xml"');
	});

	it('lets a tag feed name its own self link, title and page', () => {
		const feed = generateRSSFeed([post], new Map(), {
			path: '/posts/tag/nixos/rss.xml',
			title: 'Sean Behan — nixos',
			description: 'Posts tagged “nixos”.',
			link: '/posts/tag/nixos'
		});

		expect(feed).toContain('href="https://seanbehan.ca/posts/tag/nixos/rss.xml"');
		expect(feed).toContain('<title>Sean Behan — nixos</title>');
		expect(feed).toContain('<link>https://seanbehan.ca/posts/tag/nixos</link>');
	});

	it('carries the post body with its image URLs made absolute', () => {
		const feed = generateRSSFeed([post], new Map([[post.path, '<img src="/img/x.webp"/>']]));

		expect(feed).toContain('<img src="https://seanbehan.ca/img/x.webp"/>');
	});
});

describe('renderBodyHtml in the feed', () => {
	it('carries an image stored as asset.url into content:encoded', async () => {
		const html = await renderBodyHtml([
			{ _type: 'image', _key: 'i', asset: { url: '/img/x.webp' }, alt: 'X' }
		]);
		const feed = generateRSSFeed([post], new Map([[post.path, html]]));

		expect(feed).toContain('<img src="https://seanbehan.ca/img/x.webp" alt="X" />');
	});

	it('falls back to an empty alt and keeps dimensions when the block has them', async () => {
		const html = await renderBodyHtml([
			{ _type: 'image', _key: 'i', asset: { url: '/img/x.webp' }, width: 843, height: 381 }
		]);

		expect(html).toBe('<img src="/img/x.webp" alt="" width="843" height="381" />');
	});

	it('keeps code full text but drops shiki token markup', async () => {
		const html = await renderBodyHtml([
			{ _type: 'code', _key: 'c', language: 'sh', code: 'echo "<hi>" & bye' }
		]);
		const feed = generateRSSFeed([post], new Map([[post.path, html]]));

		expect(html).toBe('<pre><code class="language-sh">echo "&lt;hi&gt;" &amp; bye</code></pre>');
		expect(feed).toContain('<pre><code class="language-sh">echo');
		expect(feed).not.toContain('style="');
		expect(feed).not.toContain('<span');
	});

	it('strips XML 1.0 illegal control characters in text and CDATA', () => {
		expect(escapeXml('a\x00b\x0Bc\uFFFE&d')).toBe('abc&amp;d');
		expect(escapeCdata('a\x1Fb]]>c')).toBe('ab]]]]><![CDATA[>c');
	});
});
