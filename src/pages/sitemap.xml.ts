/** Canonical URLs only, with lastmod only where the database can prove it. */
import type { APIRoute } from 'astro';
import { getContentSeo, getEmDashCollection } from 'emdash';
import { getPosts, tagCounts } from '../lib/posts';
import { featuredProjects } from '../lib/projects';
import { escapeXml } from '../lib/rssFeed';
import { site, absolute } from '../lib/site';
import { slugifyTag } from '../lib/tags';
import type { PostSummary } from '../lib/types';

const staticPaths = () => [
	'/',
	'/about',
	'/contact',
	// /links and the services/legal surface have one canonical home,
	// seanbehan.ca, so the codebam sitemap must not advertise second copies.
	...(site.id === 'seanbehan' ? ['/links', '/services', '/legal', '/legal/privacy'] : []),
	...(site.id === 'seanbehan' ? ['/posts', '/posts/tags'] : []),
	...(site.showResume ? ['/resume'] : [])
];

const entry = (path: string, lastmod?: string) => `<url>
<loc>${escapeXml(absolute(path))}</loc>${lastmod ? `\n<lastmod>${escapeXml(lastmod)}</lastmod>` : ''}
</url>`;

const iso = (value: string | Date) => new Date(value).toISOString();
const postStamp = (post: PostSummary) => iso(post.meta.updated ?? post.meta.date);
const newestStamp = (list: PostSummary[]) =>
	list.reduce((latest, post) => {
		const stamp = postStamp(post);
		return stamp > latest ? stamp : latest;
	}, '');

export const GET: APIRoute = async ({ cache }) => {
	const { posts, cacheHint, noIndex } = await getPosts({ includeBodies: false });
	if (cache?.enabled) cache.set(cacheHint);
	const newest = newestStamp(posts) || undefined;
	// The template pages change with the site's content even though they are not
	// entries, so the newest post stamp is the only honest freshness signal the
	// database can give them; the exact timestamp is stable between renders.
	const urls = staticPaths().map((path) => entry(path, newest));

	if (site.id === 'seanbehan') {
		// The SEO panel can mark a published post noIndex; the sitemap is the
		// surface that has to obey, since the HTML page only carries the meta tag.
		urls.push(
			...posts
				.filter((post) => !noIndex.has(post.slug))
				.map((post) => entry(post.path, postStamp(post)))
		);

		for (const tag of tagCounts(posts).filter((candidate) => candidate.count >= 2)) {
			const tagged = posts.filter((post) =>
				post.meta.tags.some((name) => slugifyTag(name) === tag.slug)
			);
			urls.push(entry(`/posts/tag/${tag.slug}`, newestStamp(tagged) || undefined));
		}

		const { entries: pages, cacheHint: pagesHint } = await getEmDashCollection('pages', {
			status: 'published',
			orderBy: { updated_at: 'desc' },
			limit: 200
		});
		if (cache?.enabled) cache.set(pagesHint);
		if (pages.length === 200) {
			console.warn(
				'[sitemap] pages query hit its 200-row limit; older pages are missing from the sitemap'
			);
		}
		for (const page of pages) {
			if (!page.id || getContentSeo(page)?.noIndex) continue;
			const changed = page.data.updatedAt ?? page.data.publishedAt;
			urls.push(entry(`/pages/${page.id}`, changed ? iso(changed) : undefined));
		}
	} else {
		urls.push(entry('/projects', newest));
		urls.push(...featuredProjects.map((project) => entry(`/projects/${project.slug}`, newest)));
	}

	const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

	return new Response(body, {
		headers: { 'Content-Type': 'application/xml', 'Cache-Control': 'max-age=3600' }
	});
};
