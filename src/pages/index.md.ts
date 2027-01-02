/**
 * The home page as markdown.
 *
 * `/index.md` answers directly, and the middleware sends a request for `/`
 * carrying `Accept: text/markdown` here through the same negotiation as a
 * post's `.md` sibling (see lib/accept.ts).
 */
import type { APIRoute } from 'astro';
import { homeMarkdown } from '../lib/home';
import { markdownResponse } from '../lib/markdown';
import { getPosts } from '../lib/posts';
import { featuredProjects } from '../lib/projects';

export const GET: APIRoute = async ({ cache }) => {
	const { posts, cacheHint } = await getPosts({ includeBodies: false });
	if (cache?.enabled) cache.set(cacheHint);
	return markdownResponse(homeMarkdown(posts, featuredProjects));
};
