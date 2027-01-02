import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	canPlayProjectVideo,
	createProjectVideo,
	projectVideoSources,
	readProjectVideoEnvironment
} from './project-video';

let playBehavior: () => Promise<void> = () => Promise.resolve();

class FakeElement {
	tagName: string;
	attributes = new Map<string, string>();
	children: FakeElement[] = [];
	listeners = new Map<string, Array<() => void>>();
	className = '';
	muted = false;
	loop = false;
	playsInline = false;
	preload = '';
	poster = '';
	src = '';
	type = '';
	paused = true;
	playCalls = 0;
	pauseCalls = 0;
	removed = false;
	parent: FakeCard | null = null;
	classList: {
		classes: Set<string>;
		add: (name: string) => void;
		contains: (name: string) => boolean;
	};

	constructor(tagName: string) {
		this.tagName = tagName.toUpperCase();
		const classes = new Set<string>();
		this.classList = {
			classes,
			add: (name: string) => {
				classes.add(name);
			},
			contains: (name: string) => classes.has(name)
		};
	}

	setAttribute(name: string, value: string) {
		this.attributes.set(name, value);
	}
	getAttribute(name: string) {
		return this.attributes.get(name) ?? null;
	}
	append(...nodes: FakeElement[]) {
		this.children.push(...nodes);
	}
	addEventListener(type: string, listener: () => void) {
		const list = this.listeners.get(type) ?? [];
		list.push(listener);
		this.listeners.set(type, list);
	}
	emit(type: string) {
		for (const listener of this.listeners.get(type) ?? []) listener();
	}
	play() {
		this.playCalls++;
		this.paused = false;
		return playBehavior();
	}
	pause() {
		this.pauseCalls++;
		this.paused = true;
	}
	remove() {
		this.removed = true;
		if (this.parent) {
			this.parent.children = this.parent.children.filter((child) => child !== this);
			this.parent = null;
		}
	}
}

class FakeCard {
	dataset: Record<string, string>;
	children: FakeElement[] = [];
	img = { currentSrc: '/_image?href=preview.webp', src: '/fallback.webp' };

	constructor(dataset: Record<string, string>) {
		this.dataset = dataset;
	}

	querySelector(selector: string) {
		return selector === 'img' ? this.img : null;
	}
	prepend(node: FakeElement) {
		node.parent = this;
		this.children.unshift(node);
	}
}

class FakeObserver {
	static instances: FakeObserver[] = [];
	callback: (entries: Array<{ isIntersecting: boolean; target: unknown }>) => void;
	observed: unknown[] = [];
	unobserved: unknown[] = [];

	constructor(callback: FakeObserver['callback']) {
		this.callback = callback;
		FakeObserver.instances.push(this);
	}

	observe(node: unknown) {
		this.observed.push(node);
	}
	unobserve(node: unknown) {
		this.unobserved.push(node);
	}
	disconnect() {}
}

function setup(cards: FakeCard[]) {
	const created: FakeElement[] = [];
	vi.stubGlobal('matchMedia', () => ({ matches: false }));
	vi.stubGlobal('IntersectionObserver', FakeObserver);
	vi.stubGlobal('navigator', { connection: { saveData: false } });
	vi.stubGlobal('document', {
		createElement: (tag: string) => {
			const element = new FakeElement(tag);
			created.push(element);
			return element;
		},
		querySelectorAll: (selector: string) =>
			selector === '.project-media[data-video-webm]' ? cards : []
	});
	return { created };
}

beforeEach(() => {
	vi.resetModules();
	FakeObserver.instances = [];
	playBehavior = () => Promise.resolve();
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('canPlayProjectVideo', () => {
	const allowed = { prefersReducedMotion: false, hasIntersectionObserver: true, saveData: false };

	it('allows previews when motion is welcome, observers exist and data saver is off', () => {
		expect(canPlayProjectVideo(allowed)).toBe(true);
	});

	it('refuses under reduced motion', () => {
		expect(canPlayProjectVideo({ ...allowed, prefersReducedMotion: true })).toBe(false);
	});

	it('refuses without IntersectionObserver', () => {
		expect(canPlayProjectVideo({ ...allowed, hasIntersectionObserver: false })).toBe(false);
	});

	it('refuses when the browser reports data saver', () => {
		expect(canPlayProjectVideo({ ...allowed, saveData: true })).toBe(false);
	});
});

describe('projectVideoSources', () => {
	const card = (dataset: Record<string, string>) => ({ dataset }) as unknown as HTMLElement;

	it('returns both urls when the card declares them', () => {
		expect(
			projectVideoSources(
				card({
					videoWebm: '/media/projects/artery.webm',
					videoMp4: '/media/projects/artery.mp4'
				})
			)
		).toEqual({
			webm: '/media/projects/artery.webm',
			mp4: '/media/projects/artery.mp4'
		});
	});

	it('trims whitespace around the urls', () => {
		expect(projectVideoSources(card({ videoWebm: ' /a.webm ', videoMp4: ' /a.mp4 ' }))).toEqual({
			webm: '/a.webm',
			mp4: '/a.mp4'
		});
	});

	it('returns null when either url is missing or blank', () => {
		expect(projectVideoSources(card({ videoWebm: '/a.webm' }))).toBeNull();
		expect(projectVideoSources(card({ videoMp4: '/a.mp4' }))).toBeNull();
		expect(projectVideoSources(card({ videoWebm: '   ', videoMp4: '/a.mp4' }))).toBeNull();
	});
});

describe('createProjectVideo', () => {
	it('builds a muted loop of webm then mp4, hidden from assistive tech and with no controls', () => {
		const created: FakeElement[] = [];
		const doc = {
			createElement: (tag: string) => {
				const element = new FakeElement(tag);
				created.push(element);
				return element;
			}
		} as unknown as Document;

		const video = createProjectVideo(
			doc,
			{ webm: '/a.webm', mp4: '/a.mp4' },
			'/poster.webp'
		) as unknown as FakeElement;

		expect(video.tagName).toBe('VIDEO');
		expect(video.className).toBe('project-video');
		expect(video.muted).toBe(true);
		expect(video.loop).toBe(true);
		expect(video.playsInline).toBe(true);
		expect(video.preload).toBe('metadata');
		expect(video.poster).toBe('/poster.webp');
		expect(video.getAttribute('aria-hidden')).toBe('true');
		expect(video.getAttribute('tabindex')).toBe('-1');
		expect(video.getAttribute('controls')).toBeNull();
		expect(video.children.map((child) => [child.tagName, child.type, child.src])).toEqual([
			['SOURCE', 'video/webm', '/a.webm'],
			['SOURCE', 'video/mp4', '/a.mp4']
		]);
		expect(created.map((element) => element.tagName)).toEqual(['VIDEO', 'SOURCE', 'SOURCE']);
	});

	it('omits the poster when the still has no resolved url', () => {
		const doc = {
			createElement: (tag: string) => new FakeElement(tag)
		} as unknown as Document;
		const video = createProjectVideo(doc, { webm: '/a.webm', mp4: '/a.mp4' });
		expect(video.poster).toBe('');
	});
});

describe('readProjectVideoEnvironment', () => {
	it('reads reduced motion, observer support and save-data from the browser', () => {
		vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
		vi.stubGlobal('IntersectionObserver', FakeObserver);
		vi.stubGlobal('navigator', { connection: { saveData: true } });

		expect(readProjectVideoEnvironment()).toEqual({
			prefersReducedMotion: true,
			hasIntersectionObserver: true,
			saveData: true
		});
	});
});

describe('initProjectVideo', () => {
	it('never observes or creates anything under reduced motion', async () => {
		const card = new FakeCard({ videoWebm: '/a.webm', videoMp4: '/a.mp4' });
		const { created } = setup([card]);
		vi.stubGlobal('matchMedia', () => ({ matches: true }));

		await import('./project-video');

		expect(FakeObserver.instances).toHaveLength(0);
		expect(created).toHaveLength(0);
	});

	it('skips cards that are missing one of the two urls', async () => {
		const card = new FakeCard({ videoWebm: '/a.webm' });
		setup([card]);

		await import('./project-video');

		expect(FakeObserver.instances[0].observed).toEqual([]);
	});

	it('creates one video on entry, fades it in when playing and pauses it on exit', async () => {
		const card = new FakeCard({ videoWebm: '/a.webm', videoMp4: '/a.mp4' });
		const { created } = setup([card]);

		await import('./project-video');

		const observer = FakeObserver.instances[0];
		expect(observer.observed).toEqual([card]);

		observer.callback([{ isIntersecting: true, target: card }]);
		expect(created).toHaveLength(3);
		expect(card.children).toHaveLength(1);
		const video = card.children[0];
		expect(video.tagName).toBe('VIDEO');
		expect(video.playCalls).toBe(1);
		expect(video.poster).toBe('/_image?href=preview.webp');
		expect(video.classList.contains('is-ready')).toBe(false);

		video.emit('playing');
		expect(video.classList.contains('is-ready')).toBe(true);

		observer.callback([{ isIntersecting: false, target: card }]);
		expect(video.pauseCalls).toBe(1);

		// Coming back must reuse the same video, never build a second one.
		observer.callback([{ isIntersecting: true, target: card }]);
		expect(created).toHaveLength(3);
		expect(card.children).toHaveLength(1);
		expect(video.playCalls).toBe(2);
	});

	it('removes a video whose play() rejects and never creates another for that card', async () => {
		const card = new FakeCard({ videoWebm: '/a.webm', videoMp4: '/a.mp4' });
		const { created } = setup([card]);
		playBehavior = () => Promise.reject(new Error('autoplay blocked'));

		await import('./project-video');

		const observer = FakeObserver.instances[0];
		observer.callback([{ isIntersecting: true, target: card }]);
		const video = created[0];
		await Promise.resolve();
		await Promise.resolve();
		expect(video.removed).toBe(true);
		expect(card.children).toHaveLength(0);

		observer.callback([{ isIntersecting: true, target: card }]);
		expect(created).toHaveLength(3);
		expect(card.children).toHaveLength(0);
	});
});
