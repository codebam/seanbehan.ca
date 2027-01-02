/**
 * Animated previews for the project cards.
 *
 * Work.astro server-renders the static <Image> exactly as before: that is the
 * poster, the alt text and the whole card when JavaScript is off. This script
 * is purely additive. For each `.project-media[data-video-webm]` it waits
 * until the card is near the viewport, then builds one muted looping <video>
 * over the still and fades it in once it is actually playing.
 *
 * Nothing here runs under `prefers-reduced-motion: reduce`, on a browser
 * without IntersectionObserver, or when the browser reports data saver: those
 * readers keep the still and download no video at all. A failed load or a
 * rejected play() removes the video and leaves the still image; one card never
 * gets a second video.
 */

export interface ProjectVideoSources {
	webm: string;
	mp4: string;
}

export interface ProjectVideoEnvironment {
	prefersReducedMotion: boolean;
	hasIntersectionObserver: boolean;
	saveData: boolean;
}

/** How far outside the viewport a card starts loading its preview. */
export const VIDEO_ROOT_MARGIN = '200px';

/** Whether the previews may run at all. */
export function canPlayProjectVideo(environment: ProjectVideoEnvironment): boolean {
	return (
		!environment.prefersReducedMotion &&
		environment.hasIntersectionObserver &&
		!environment.saveData
	);
}

/** The two URLs a card declared, or null when either is missing. */
export function projectVideoSources(element: HTMLElement): ProjectVideoSources | null {
	const webm = element.dataset.videoWebm?.trim();
	const mp4 = element.dataset.videoMp4?.trim();
	if (!webm || !mp4) return null;
	return { webm, mp4 };
}

/** Read the three switches from the browser, kept separate so it can be stubbed. */
export function readProjectVideoEnvironment(): ProjectVideoEnvironment {
	const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
	return {
		prefersReducedMotion:
			typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches,
		hasIntersectionObserver: typeof IntersectionObserver !== 'undefined',
		saveData: connection?.saveData === true
	};
}

/**
 * Build the <video> that overlays the still. WebM first (smaller), MP4 second;
 * muted, looping and playsinline so it can start without a gesture. aria-hidden,
 * because the <img> underneath already carries the alt text and the preview
 * adds nothing a screen reader needs.
 */
export function createProjectVideo(
	doc: Document,
	sources: ProjectVideoSources,
	poster?: string
): HTMLVideoElement {
	const video = doc.createElement('video');
	video.className = 'project-video';
	video.muted = true;
	video.loop = true;
	video.playsInline = true;
	video.preload = 'metadata';
	video.setAttribute('aria-hidden', 'true');
	video.setAttribute('tabindex', '-1');
	if (poster) video.poster = poster;

	const candidates = [
		{ url: sources.webm, type: 'video/webm' },
		{ url: sources.mp4, type: 'video/mp4' }
	];
	for (const candidate of candidates) {
		const source = doc.createElement('source');
		source.src = candidate.url;
		source.type = candidate.type;
		video.append(source);
	}
	return video;
}

let initialized = false;

export function initProjectVideo() {
	if (initialized) return;
	if (!canPlayProjectVideo(readProjectVideoEnvironment())) return;
	initialized = true;

	/** One video per card: the map is both the registry and the duplicate guard. */
	const videos = new WeakMap<HTMLElement, HTMLVideoElement>();
	/** Cards whose preview failed once; the still image is the end of the line. */
	const failed = new WeakSet<HTMLElement>();

	const discard = (card: HTMLElement, video: HTMLVideoElement) => {
		failed.add(card);
		videos.delete(card);
		video.pause();
		video.remove();
	};

	const ensureVideo = (card: HTMLElement): HTMLVideoElement | null => {
		const existing = videos.get(card);
		if (existing) return existing;
		if (failed.has(card)) return null;

		const sources = projectVideoSources(card);
		if (!sources) return null;

		const image = card.querySelector('img');
		const poster = image?.currentSrc || image?.src || undefined;
		const video = createProjectVideo(document, sources, poster);

		video.addEventListener('playing', () => video.classList.add('is-ready'));
		video.addEventListener('error', () => discard(card, video));

		videos.set(card, video);
		// Inserted before the image and the sibling mark: the video is positioned,
		// so it still paints over the in-flow <img>, while the overlay badge that
		// follows in tree order stays on top of the video.
		card.prepend(video);
		return video;
	};

	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				const card = entry.target as HTMLElement;
				if (entry.isIntersecting) {
					const video = ensureVideo(card);
					if (!video) continue;
					const started = video.play();
					// A blocked play() rejects; without this catch it is an uncaught
					// promise rejection in the console. Drop the video and keep the still.
					if (started && typeof started.catch === 'function') {
						started.catch(() => discard(card, video));
					}
				} else {
					videos.get(card)?.pause();
				}
			}
		},
		{ rootMargin: VIDEO_ROOT_MARGIN, threshold: 0 }
	);

	for (const card of document.querySelectorAll<HTMLElement>('.project-media[data-video-webm]')) {
		if (projectVideoSources(card)) observer.observe(card);
	}
}

if (typeof document !== 'undefined') initProjectVideo();
