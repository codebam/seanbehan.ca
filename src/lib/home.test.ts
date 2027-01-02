import { describe, expect, it } from 'vitest';
import { homeMarkdown } from './home';
import { site } from './site';
import type { FeaturedProject, PostSummary } from './types';

const post: PostSummary = {
	path: '/posts/nixos',
	slug: 'nixos',
	meta: {
		title: 'NixOS notes',
		date: '2026-01-02T00:00:00.000Z',
		tags: ['NixOS'],
		draft: false
	}
};

const project = {
	slug: 'agent-fleet',
	repo: 'nixos',
	since: '2024',
	title: 'Declarative Agent Fleet',
	description: 'A declarative fleet.',
	language: 'Nix',
	stars: 3,
	outcome: 'Reproducible orchestration.',
	mockup: {} as never,
	mockupBackground: '#0c0e12',
	mockupAlt: 'Fleet diagram',
	tags: ['nixos'],
	challenge: 'Challenge.',
	architecture: [],
	highlights: []
} as FeaturedProject;

const body = homeMarkdown([post], [project]);

describe('homeMarkdown', () => {
	it('opens with the home page title, description and origin', () => {
		expect(body.startsWith(`# ${site.title}\n\n> ${site.description}`)).toBe(true);
		expect(body).toContain(`- URL: ${site.url}`);
		expect(body).toContain(`- Email: ${site.email}`);
		expect(body).toContain(`- Author: Sean Behan`);
	});

	it('writes out the pillars, featured work, experience and latest posts', () => {
		expect(body).toContain('## Core disciplines');
		expect(body).toContain('01. **Orchestration**');
		expect(body).toContain('## Selected work');
		expect(body).toContain('[Declarative Agent Fleet](https://codebam.ca/projects/agent-fleet)');
		expect(body).toContain('## Experience');
		expect(body).toContain('## Latest writing');
		expect(body).toContain(`[NixOS notes](${site.url}/posts/nixos): 2026-01-02. Tagged NixOS.`);
	});

	it('points at the other machine-readable surfaces and ends with one newline', () => {
		expect(body).toContain(`${site.url}/llms.txt`);
		expect(body).toContain(`${site.url}/.well-known/mcp.json`);
		expect(body.endsWith('\n')).toBe(true);
		expect(body.endsWith('\n\n')).toBe(false);
	});
});
