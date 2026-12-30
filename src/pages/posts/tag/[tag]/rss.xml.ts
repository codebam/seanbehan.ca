/**
 * One feed per topic, so a reader who wants the NixOS posts and not the rest
 * can subscribe to exactly that. The tag pages link theirs with a
 * <link rel="alternate">, which is how a reader's extension finds it.
 */
import type { APIRoute } from 'astro';
import { decodeSlug } from 'emdash';
import { generateRSSFeed } from '../../../../lib/rssFeed';
import { renderBodyHtml } from '../../../../lib/renderBody';
import { getPosts } from '../../../../lib/posts';
import { displayTag, slugifyTag } from '../../../../lib/tags';
import { site } from '../../../../lib/site';

export const GET: APIRoute = async ({ params, cache }) => {
	const decoded = decodeSlug(params.tag ?? '');
	if (!decoded) return new Response('Not found', { status: 404 });
	const target = slugifyTag(decoded);
	// One query, not two: `getPosts` already carried each entry's Portable Text,
	// so `includeContent` keeps it instead of asking D1 for the same rows again
	// — the same reason rss.xml.ts does it.
	const {
		posts: all,
		content,
		cacheHint
	} = await getPosts({
		includeBodies: false,
		includeContent: true
	});
	if (cache?.enabled) cache.set(cacheHint);
	const posts = all.filter((post) => post.meta.tags.some((tag) => slugifyTag(tag) === target));

	if (posts.length === 0) {
		return new Response(`No posts tagged "${params.tag}"`, {
			status: 404,
			headers: {
				'Cache-Control': 'public, max-age=60',
				'Content-Type': 'text/plain; charset=utf-8'
			}
		});
	}

	const postHtml = new Map<string, string>();
	await Promise.all(
		posts.map(async (post) => {
			postHtml.set(post.path, await renderBodyHtml(content.get(post.slug)));
		})
	);

	// The display form of the tag, taken from the posts rather than the URL, so
	// the channel title reads "NixOS" and not "nixos".
	const label = displayTag(posts[0].meta.tags.find((tag) => slugifyTag(tag) === target) ?? target);

	return new Response(
		generateRSSFeed(posts, postHtml, {
			path: `/posts/tag/${target}/rss.xml`,
			title: `${site.name} — ${label}`,
			description: `Posts tagged “${label}”.`,
			link: `/posts/tag/${target}`
		}),
		{
			headers: {
				'Content-Type': 'application/rss+xml; charset=utf-8',
				'Cache-Control': 'max-age=3600'
			}
		}
	);
};
