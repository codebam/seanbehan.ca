/**
 * The home page, as markdown.
 *
 * `/index.md` answers directly and the middleware sends a request for `/`
 * carrying `Accept: text/markdown` here (see lib/accept.ts). Unlike the post
 * and page documents this is not a Portable Text conversion: the home page is
 * assembled from the site table, the pillar list and the featured projects, so
 * this reads the same sources and writes them down in reading order. Every fact
 * comes from site.data.js or projects.ts rather than a copy that could drift.
 */
import { MATERIALS } from './materials';
import {
	LEGAL_NAME,
	absolute,
	commerceHref,
	linkHref,
	projectHref,
	site,
	writingHref
} from './site';
import type { FeaturedProject, PostSummary } from './types';

/** Same cap as the home page's Writing section. */
const HOME_POSTS = 6;

const bullet = (label: string, value: string) => `- ${label}: ${value}`;
const link = (label: string, href: string) => `[${label}](${href})`;

export function homeMarkdown(posts: PostSummary[], projects: FeaturedProject[]): string {
	const lines: string[] = [];
	lines.push(`# ${site.title}`, '');
	lines.push(`> ${site.description}`, '');
	lines.push(bullet('URL', absolute('/')));
	lines.push(bullet('Author', LEGAL_NAME));
	lines.push(bullet('Role', site.jobTitle));
	lines.push(bullet('Location', 'Ontario, Canada'));
	lines.push(bullet('Email', site.email));
	lines.push(
		bullet('Primary action', link(site.primaryAction.label, absolute(linkHref(site.primaryAction))))
	);
	if (site.availability) {
		lines.push(bullet('Availability', `${site.availability.label} — ${site.availability.detail}`));
		if (site.availability.currently) {
			lines.push(bullet('Currently', site.availability.currently));
		}
	}
	lines.push(
		'',
		'## Positioning',
		'',
		`${site.headline.before}**${site.headline.emphasis}**${site.headline.after}`,
		'',
		site.intro,
		''
	);

	lines.push('## Core disciplines', '');
	MATERIALS.forEach((material, index) => {
		lines.push(`${String(index + 1).padStart(2, '0')}. **${material.name}** — ${material.use}`);
	});
	lines.push('');

	if (projects.length) {
		lines.push('## Selected work', '');
		for (const project of projects) {
			lines.push(
				`### ${link(project.title, absolute(projectHref(`/projects/${project.slug}`)))}`,
				'',
				bullet('Started', project.since),
				bullet('Language', project.language)
			);
			if (project.outcome) lines.push(bullet('Outcome', project.outcome));
			if (project.repo) lines.push(bullet('Source', `https://github.com/codebam/${project.repo}`));
			if (project.homepage) lines.push(bullet('Site', project.homepage));
			lines.push('', project.description, '');
		}
	}

	if (site.experience?.length) {
		lines.push('## Experience', '');
		for (const role of site.experience) {
			lines.push(`### ${role.role} — ${role.org}`, '', role.period, '', role.note, '');
		}
	}

	if (posts.length) {
		lines.push('## Latest writing', '');
		for (const post of posts.slice(0, HOME_POSTS)) {
			const tags = post.meta.tags.length ? ` Tagged ${post.meta.tags.join(', ')}.` : '';
			lines.push(
				`- ${link(post.meta.title, absolute(post.path))}: ${post.meta.date.slice(0, 10)}.${tags}`
			);
		}
		lines.push('', `All posts: ${link('Writing', absolute(writingHref('/posts')))}`, '');
	}

	lines.push('## Navigate', '');
	lines.push(`- ${link('Advisory & services', absolute(commerceHref('/services')))}`);
	lines.push(`- ${link('Contact', absolute('/contact'))}`);
	lines.push(`- ${link('Résumé', absolute(writingHref('/resume')))}`);
	lines.push(`- ${link('About', absolute('/about'))}`);
	lines.push(`- ${link('LLM brief', absolute('/llms.txt'))}`);
	lines.push(`- ${link('MCP server card', absolute('/.well-known/mcp.json'))}`);

	return `${lines.join('\n').trimEnd()}\n`;
}
