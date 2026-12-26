import { describe, expect, it } from 'vitest';
import { COMMERCE, SITES, siteFor } from './site.data.js';

describe('siteFor', () => {
	it('selects the legal-name origin as the canonical variant', () => {
		const site = siteFor('seanbehan');
		expect(site).toBe(SITES.seanbehan);
		expect(site.id).toBe('seanbehan');
		expect(site.url).toBe('https://seanbehan.ca');
		expect(site.name).toBe('Sean Behan');
		expect(site.title).toBe('Sean Behan — Agentic Systems Architect & Principal Engineer');
		expect(site.ogTitle).toBe('Sean Behan');
		expect(site.ogDescription).toBe(
			'Agentic Systems Architect · Ontario, Canada · Roles & Advisory.'
		);
		expect(site.leadWith).toBe('facts');
		expect(site.showResume).toBe(true);
		expect(site.availability?.label).toBe('Open to roles & advisory');
		expect(site.primaryAction).toEqual({ label: 'View the résumé', href: '/resume' });
	});

	it('selects the handle origin as the alternate variant', () => {
		const site = siteFor('codebam');
		expect(site).toBe(SITES.codebam);
		expect(site.id).toBe('codebam');
		expect(site.url).toBe('https://codebam.ca');
		expect(site.name).toBe('codebam');
		expect(site.title).toBe('codebam — Agent Fleets, Wayland & Edge Systems');
		expect(site.ogTitle).toBe('codebam');
		expect(site.ogDescription).toBe('Agent fleets, Wayland compositors & Cloudflare Workers.');
		expect(site.leadWith).toBe('work');
		expect(site.showResume).toBe(false);
		expect(site.availability).toBeNull();
		expect(site.primaryAction).toEqual({
			label: 'Advisory & services',
			href: '/services',
			via: 'commerce'
		});
	});

	it('falls back to the canonical variant for an unknown or missing id', () => {
		expect(siteFor('unknown')).toBe(SITES.seanbehan);
		expect(siteFor('')).toBe(SITES.seanbehan);
		expect(siteFor(undefined)).toBe(SITES.seanbehan);
	});

	it.each(['constructor', 'toString', '__proto__'])(
		'falls back for inherited object key %j',
		(id) => {
			expect(siteFor(id)).toBe(SITES.seanbehan);
		}
	);
});

describe('site data tables', () => {
	it('holds commercial facts only for the canonical variant', () => {
		expect(Object.keys(COMMERCE)).toEqual(['seanbehan']);
		expect(Object.keys(SITES).sort()).toEqual(['codebam', 'seanbehan']);
	});

	it('keeps every meta description inside the search-snippet budget', () => {
		for (const site of Object.values(SITES)) {
			expect(site.description.length).toBeGreaterThan(0);
			expect(site.description.length).toBeLessThanOrEqual(160);
		}
	});
});
