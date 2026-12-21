import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SITES } from './site.data.js';
import { featuredProjects } from './projects';
import {
	canonicalUrl,
	commerceHref,
	isSiblingHref,
	linkHref,
	projectHref,
	siblingHost,
	writingHref,
	yearsBuilding
} from './site';

describe('canonicalUrl', () => {
	it('points published posts at seanbehan.ca from either variant', () => {
		expect(canonicalUrl('/posts/nixos', { post: true })).toBe('https://seanbehan.ca/posts/nixos');
	});

	it('normalizes trailing slashes', () => {
		expect(canonicalUrl('/posts/')).toBe(`${SITES.seanbehan.url}/posts`);
	});

	it('leaves drafts and non-posts on this origin', () => {
		expect(canonicalUrl('/posts/website', { post: true, draft: true })).toMatch(
			/\/posts\/website$/
		);
		expect(canonicalUrl('/')).toBe(SITES.seanbehan.url);
		expect(canonicalUrl('/contact')).toBe(`${SITES.seanbehan.url}/contact`);
	});
});

describe('content origins', () => {
	it('keeps writing on the Sean variant', () => {
		expect(writingHref('/posts/nixos')).toBe('/posts/nixos');
	});

	it('sends project case studies to codebam.ca', () => {
		expect(projectHref('/projects/viewport')).toBe('https://codebam.ca/projects/viewport');
	});

	it('keeps services and legal pages on the legal-name variant', () => {
		expect(commerceHref('/services')).toBe('/services');
		expect(commerceHref('/legal/privacy')).toBe('/legal/privacy');
	});
});

describe('isSiblingHref', () => {
	it('flags the other variant origin (the seanbehan build)', () => {
		expect(isSiblingHref('https://codebam.ca/services')).toBe(true);
		expect(isSiblingHref('https://codebam.ca')).toBe(true);
	});

	it('ignores same-origin paths and truly external URLs', () => {
		expect(isSiblingHref('/posts')).toBe(false);
		expect(isSiblingHref('https://seanbehan.ca/contact')).toBe(false);
		expect(isSiblingHref('https://github.com/codebam')).toBe(false);
		expect(isSiblingHref('mailto:sean@seanbehan.ca')).toBe(false);
	});

	it('is not fooled by a host that merely starts with ours', () => {
		expect(isSiblingHref('https://seanbehan.ca.evil.com/posts')).toBe(false);
	});

	it('names the host a sibling href points at', () => {
		expect(siblingHost('https://codebam.ca/services')).toBe('codebam.ca');
	});
});

describe('yearsBuilding', () => {
	it('counts whole years from May 2018', () => {
		expect(yearsBuilding(Date.UTC(2018, 4, 1))).toBe(0);
		expect(yearsBuilding(Date.UTC(2026, 5, 1))).toBe(8);
		expect(yearsBuilding(Date.UTC(2025, 11, 31))).toBe(7);
	});
});

describe('project search descriptions', () => {
	it('keeps every project snippet short enough not to be truncated', () => {
		for (const project of featuredProjects) {
			expect(project.seoDescription.length).toBeGreaterThan(0);
			expect(project.seoDescription.length).toBeLessThanOrEqual(155);
		}
	});

	it('keeps the long-form copy for the case-study body', () => {
		for (const project of featuredProjects) {
			expect(project.description.length).toBeGreaterThan(project.seoDescription.length);
		}
	});
});

describe('linkHref', () => {
	it('leaves a local link alone', () => {
		expect(linkHref({ label: 'Work', href: '/#work' })).toBe('/#work');
		expect(linkHref({ label: 'Résumé', href: '/resume' })).toBe('/resume');
	});

	it('resolves writing and commerce locally from the seanbehan build', () => {
		expect(linkHref({ label: 'Writing', href: '/posts', via: 'writing' })).toBe('/posts');
		expect(linkHref({ label: 'Services', href: '/services', via: 'commerce' })).toBe('/services');
	});
});

describe('the hiring variant', () => {
	// The two variants are one design and two pitches, and these are the facts
	// that make seanbehan.ca the one an employer reads. They are pinned here
	// because nothing in a build would otherwise notice their loss: a dropped
	// availability line, or a résumé demoted out of the header, both render
	// cleanly and both quietly undo the reason that origin exists.
	it('declares an availability the codebam variant does not', () => {
		expect(SITES.seanbehan.availability?.label).toBeTruthy();
		expect(SITES.seanbehan.availability?.detail).toBeTruthy();
		expect(SITES.codebam.availability).toBeNull();
	});

	it('tells the work history on the hiring origin only', () => {
		const experience = SITES.seanbehan.experience;
		expect(experience?.length).toBeGreaterThan(0);
		expect(SITES.codebam.experience).toBeNull();
		for (const row of experience ?? []) {
			expect(row.role).toBeTruthy();
			expect(row.org).toBeTruthy();
			expect(row.period).toBeTruthy();
			expect(row.note).toBeTruthy();
		}
	});

	it('makes the résumé the home page’s primary action', () => {
		expect(SITES.seanbehan.primaryAction).toEqual({ label: 'View the résumé', href: '/resume' });
	});

	it('keeps the résumé in the header nav, and early in it', () => {
		const labels = SITES.seanbehan.nav.map((item) => item.label);
		expect(labels).toContain('Résumé');
		expect(labels.indexOf('Résumé')).toBeLessThan(2);
	});

	it('keeps both headers short enough to stay on one row', () => {
		// Contact is rendered by the frame and is always last. Open Studio adds
		// About to both origins; five links plus the CTA fit the first desktop
		// breakpoint, while phones use the existing details menu.
		expect(SITES.seanbehan.nav.length).toBeLessThanOrEqual(5);
		expect(SITES.codebam.nav.length).toBeLessThanOrEqual(5);
	});

	it('sends the codebam hero to the services origin, not a local offer', () => {
		const primary = SITES.codebam.primaryAction;
		expect(primary.href).toBe('/services');
		expect(primary.via).toBe('commerce');
	});

	it('keeps the handle nav to projects, writing and services', () => {
		expect(SITES.codebam.nav.some((item) => item.href.startsWith('/products'))).toBe(false);
		expect(SITES.codebam.nav).toContainEqual({
			label: 'Projects',
			href: '/projects'
		});
		expect(SITES.codebam.nav).toContainEqual({
			label: 'Services',
			href: '/services',
			via: 'commerce'
		});
	});

	it('keeps the services entry point local on the legal-name variant', () => {
		expect(SITES.seanbehan.nav).toContainEqual({ label: 'Services', href: '/services' });
	});

	it('does not claim dated experience the résumé cannot support', () => {
		// H3: the first dated role is May 2018, so neither the 2014 start nor
		// the interpolated year count may come back into the copy tables.
		for (const variant of Object.values(SITES)) {
			expect(variant.intro).not.toContain('{years}');
			expect(variant.intro).not.toContain('2014');
		}
		expect(SITES.seanbehan.about.intro).not.toContain('2014');
		expect(SITES.codebam.headline.before).toContain('Most of what I build');
	});

	it('keeps the home work history role titles in step with the résumé', () => {
		const resume = readFileSync(new URL('../../resume/resume.md', import.meta.url), 'utf8');
		const section = resume.split(/^# EXPERIENCE\r?$/m)[1]?.split(/^# /m)[0] ?? '';
		const entries = [...section.matchAll(/^### (.+?) · (.+?)\r?$/gm)].map(([, role, org]) => ({
			role: role.trim(),
			org: org.trim()
		}));
		expect(SITES.seanbehan.experience?.map(({ role, org }) => ({ role, org }))).toEqual(entries);
	});
});

describe('star counts', () => {
	it('keeps the live badge the only literal star count in site copy', () => {
		const literal = /\b\d[\d,]*\s+(?:GitHub\s+)?stars?\b/i;
		for (const project of featuredProjects) {
			expect(project.description).not.toMatch(literal);
			for (const highlight of project.highlights) expect(highlight).not.toMatch(literal);
		}
		for (const row of SITES.seanbehan.experience ?? []) expect(row.note).not.toMatch(literal);
	});
});

describe('the email list', () => {
	it('writes both front doors to the same group without hardcoding its API path', () => {
		for (const variant of Object.values(SITES)) {
			expect(variant.newsletter.url).toBe('https://lists.seanbehan.ca');
			expect(variant.newsletter.slug).toBe('seanbehan');
			expect(variant.newsletter.submitPath).toBe('/api/public/subscribe');
			expect(variant.newsletter.eyebrow).toBeTruthy();
			expect(variant.newsletter.heading).toBeTruthy();
			expect(variant.newsletter.blurb).toBeTruthy();
			expect(variant.newsletter.shortBlurb).toBeTruthy();
		}
	});
});
