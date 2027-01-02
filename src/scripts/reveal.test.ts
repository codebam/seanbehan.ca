import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { revealKind } from './reveal';

interface FakeNode {
	dataset: Record<string, string>;
	style: {
		properties: Map<string, string>;
		setProperty(name: string, value: string): void;
	};
	classList: {
		classes: Set<string>;
		add(name: string): void;
		remove(name: string): void;
		contains(name: string): boolean;
	};
	getBoundingClientRect(): { top: number };
}

function makeNode(
	dataset: Record<string, string>,
	top = 500
): FakeNode & { style: FakeNode['style'] } {
	return {
		dataset: { ...dataset },
		style: {
			properties: new Map(),
			setProperty(name: string, value: string) {
				this.properties.set(name, value);
			}
		},
		classList: {
			classes: new Set<string>(),
			add(name: string) {
				this.classes.add(name);
			},
			remove(name: string) {
				this.classes.delete(name);
			},
			contains(name: string) {
				return this.classes.has(name);
			}
		},
		getBoundingClientRect: () => ({ top })
	};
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
}

beforeEach(() => {
	vi.resetModules();
	FakeObserver.instances = [];
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('revealKind', () => {
	it('keeps the three named entry gestures', () => {
		for (const kind of ['left', 'right', 'scale']) {
			expect(revealKind({ dataset: { revealKind: kind } } as unknown as HTMLElement)).toBe(kind);
		}
	});

	it('falls back to the default upward fade for a missing or unknown kind', () => {
		expect(revealKind({ dataset: {} } as unknown as HTMLElement)).toBe('up');
		expect(revealKind({ dataset: { revealKind: 'diagonal' } } as unknown as HTMLElement)).toBe(
			'up'
		);
	});
});

describe('initReveal', () => {
	it('does nothing when the visitor prefers reduced motion', async () => {
		vi.stubGlobal('matchMedia', () => ({ matches: true }));
		vi.stubGlobal('IntersectionObserver', FakeObserver);
		vi.stubGlobal('window', { innerHeight: 800 });
		vi.stubGlobal('document', { querySelectorAll: () => [] });

		await import('./reveal');

		expect(FakeObserver.instances).toHaveLength(0);
	});

	it('leaves the first viewport alone and defers only what is below it', async () => {
		const onScreen = makeNode({ revealKind: 'left' }, 100);
		const belowUnknown = makeNode({ revealKind: 'diagonal', revealDelay: '80' }, 900);
		const belowLeft = makeNode({ revealKind: 'left' }, 1000);

		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		vi.stubGlobal('IntersectionObserver', FakeObserver);
		vi.stubGlobal('window', { innerHeight: 800 });
		vi.stubGlobal('document', {
			querySelectorAll: () => [onScreen, belowUnknown, belowLeft]
		});

		await import('./reveal');

		const observer = FakeObserver.instances[0];
		expect(observer.observed).toEqual([belowUnknown, belowLeft]);
		expect(onScreen.classList.contains('reveal-pending')).toBe(false);
		expect(belowUnknown.classList.contains('reveal-pending')).toBe(true);
		expect(belowUnknown.dataset.revealKind).toBeUndefined();
		expect(belowUnknown.style.properties.get('--reveal-delay')).toBe('80ms');
		expect(belowLeft.dataset.revealKind).toBe('left');
	});

	it('reveals once, then stops watching the node', async () => {
		const node = makeNode({}, 900);
		vi.stubGlobal('matchMedia', () => ({ matches: false }));
		vi.stubGlobal('IntersectionObserver', FakeObserver);
		vi.stubGlobal('window', { innerHeight: 800 });
		vi.stubGlobal('document', { querySelectorAll: () => [node] });

		await import('./reveal');

		const observer = FakeObserver.instances[0];
		observer.callback([{ isIntersecting: false, target: node }]);
		expect(node.classList.contains('reveal-in')).toBe(false);

		observer.callback([{ isIntersecting: true, target: node }]);
		expect(node.classList.contains('reveal-pending')).toBe(false);
		expect(node.classList.contains('reveal-in')).toBe(true);
		expect(observer.unobserved).toEqual([node]);
	});
});
