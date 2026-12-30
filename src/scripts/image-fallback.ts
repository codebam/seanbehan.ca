/**
 * Last-resort swap when a resized image fails to load.
 *
 * `/_image` is answered by the platform's image-resizing service, not by this
 * Worker, and it is not uniformly reliable: on 2026-12-07 one srcset variant
 * of a project card oscillated between 200 and 500 across edge nodes for
 * minutes at a time, so cold visitors (empty cache, or incognito) saw a blank
 * card while warm caches hid it. A browser does not retry an <img> that
 * errored, so one 500 left the slot empty until a manual reload.
 *
 * The un-resized originals are static hashed files that Workers Assets
 * answers directly, never touching the resizing service. When a resized
 * request errors, this swaps the element onto its `href` target: a larger
 * download, but a visible image. The listener is delegated and capture-phase
 * so images added later are covered too, and it only acts on a load the
 * browser already reported failed — with JS off, or when every request
 * succeeds, nothing changes.
 */

const RESIZE_PREFIX = '/_image?';

/**
 * The static original behind a resizing URL, or null when the URL is not one
 * of ours. Only root-relative hrefs qualify: an absolute href would send the
 * request back to the resizing service (or off-site), which is the thing being
 * worked around.
 */
export function fallbackSrcFor(src: string): string | null {
	if (!src.includes(RESIZE_PREFIX)) return null;
	try {
		const href = new URL(src, 'https://seanbehan.ca').searchParams.get('href');
		if (!href || !href.startsWith('/') || href.startsWith('//')) return null;
		return href;
	} catch {
		return null;
	}
}

function swapToOriginal(target: HTMLImageElement) {
	// One swap per element: if the original fails too, the alt text is the
	// honest end of the line and retrying would just spin.
	if (target.dataset.fallback === '1') return;
	const original = fallbackSrcFor(target.currentSrc || target.src);
	if (!original) return;
	target.dataset.fallback = '1';
	// Clear sibling <source> candidates inside <picture> as well as the img's
	// own srcset/sizes, or the browser will re-select the failing candidate.
	if (target.parentElement?.tagName === 'PICTURE') {
		for (const source of target.parentElement.querySelectorAll('source')) {
			source.srcset = '';
		}
	}
	target.srcset = '';
	target.sizes = '';
	target.src = original;
}

function onImageError(event: Event) {
	const target = event.target;
	if (target instanceof HTMLImageElement) swapToOriginal(target);
}

// The listener registration is the module's only DOM touch, and the unit
// tests import it under vitest's node environment, where there is no document
// to listen on. The browser path is unaffected.
if (typeof document !== 'undefined') {
	document.addEventListener('error', onImageError, true);
	// An image that failed while the document was still parsing fired its error
	// event before this deferred module ran; sweep for that state once.
	for (const image of Array.from(document.images)) {
		if (image.complete && image.naturalWidth === 0) swapToOriginal(image);
	}
}
