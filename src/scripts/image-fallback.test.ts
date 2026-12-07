import { describe, expect, it } from 'vitest';
import { fallbackSrcFor } from './image-fallback';

// The swap itself needs a DOM the node test environment does not have; what is
// worth pinning is which URLs qualify, because a wrong yes loops the browser
// back into the failing service and a wrong no leaves a broken card broken.
describe('fallbackSrcFor', () => {
	it('returns the href of a resizing URL', () => {
		expect(
			fallbackSrcFor(
				'https://seanbehan.ca/_image?href=%2F_astro%2Fproject-viewport.Vu8SbzpJ.webp&w=640&h=400&f=webp&fit=contain&position=center'
			)
		).toBe('/_astro/project-viewport.Vu8SbzpJ.webp');
	});

	it('accepts a root-relative resizing URL as rendered in srcset', () => {
		expect(fallbackSrcFor('/_image?href=%2Fmedia%2Fphoto.webp&w=640')).toBe('/media/photo.webp');
	});

	it('rejects anything that is not a resizing URL', () => {
		expect(fallbackSrcFor('/_astro/project-viewport.Vu8SbzpJ.webp')).toBeNull();
		expect(fallbackSrcFor('/img/brand/figure-404-dark.webp')).toBeNull();
	});

	it('rejects hrefs that are not same-site static paths', () => {
		expect(fallbackSrcFor('/_image?href=https%3A%2F%2Fcdn.example%2Fa.webp&w=640')).toBeNull();
		expect(fallbackSrcFor('/_image?href=%2F%2Fcdn.example%2Fa.webp&w=640')).toBeNull();
		expect(fallbackSrcFor('/_image?w=640')).toBeNull();
	});

	it('rejects empty and non-URL src values without throwing', () => {
		expect(fallbackSrcFor('')).toBeNull();
		expect(fallbackSrcFor('not a url at all')).toBeNull();
	});
});
