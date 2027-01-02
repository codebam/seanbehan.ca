import agentFleetMockup from '../assets/projects/project-agent-fleet.webp';
import arteryMockup from '../assets/projects/project-artery.webp';
import viewportMockup from '../assets/projects/project-viewport.webp';
import matrixMockup from '../assets/projects/project-matrix.webp';
import telegramMockup from '../assets/projects/project-telegram-sdk.webp';
import type { FeaturedProject } from './types';

/**
 * Projects featured on the home page and /projects.
 *
 * The set follows resume/resume.md — the same shipped receipts, in the same
 * order, at the depth a case study needs. First comes the control plane itself
 * (the declarative NixOS agent fleet), followed by the complex software that
 * orchestrated agent waves actually built and shipped.
 *
 * `stars` and `since` are refreshed from the GitHub API at build time (see
 * github.ts) for rows with a repository; literal star counts are forbidden in
 * copy so the live badge stays the single source of truth.
 */
export const featuredProjects: Array<FeaturedProject & { seoDescription: string }> = [
	{
		slug: 'agent-fleet',
		repo: 'nixos',
		since: '2024',
		title: 'Declarative Agent Fleet',
		description:
			'A multi-host NixOS control plane built for agents that orchestrate agents: tiered model routing (frontier judgment, specialist security review, parallel workhorse fan-out, and zero-egress local llama.cpp over Tailscale), isolated git-worktree kanban waves, dual-layer memory (local XERJ daemon + Obsidian LiveSync vault), and deterministic verification gates.',
		seoDescription:
			'Declarative NixOS agent fleet with tiered model routing, parallel git-worktree waves, XERJ memory, and verification gates.',
		language: 'Nix',
		stars: 3,
		outcome:
			'Reproducible multi-host orchestration across workstation and Hetzner cx53 server, with monotonic model routing, uncapped worktree fan-out, and Assisted-by provenance on every commit.',
		mockup: agentFleetMockup,
		video: { webm: '/media/projects/agent-fleet.webm', mp4: '/media/projects/agent-fleet.mp4' },
		mockupBackground: '#0c0e12',
		mockupAlt:
			'Declarative NixOS agent fleet control plane showing Depth-0 to Depth-2 routing, model tiers, hosts, and XERJ plus Obsidian memory',
		tags: ['orchestration', 'nixos', 'mcp', 'xerj'],
		challenge:
			'Turn AI coding tools from fragile interactive chat sessions into a reproducible, auditable software-production fleet where agents decompose work, delegate to parallel subagents in isolated git worktrees, recall cross-repo context, and never merge unverified diffs.',
		architecture: [
			'Declared end-to-end in Nix flakes across workstation, persistent Hetzner cx53 server, laptop, and Steam Deck — including sops-nix secret templates, Tailscale-routed local llama-server inference, and persistent specialist agent profiles.',
			'Hierarchical model-routing policy enforces monotonicity (spend on judgment, save on labor): frontier models handle architecture and cross-family audits while fast workhorse leaves fan out across isolated git worktrees.',
			'Split memory architecture separates canonical human specs in a self-hosted Obsidian LiveSync vault (curated every 15 minutes by a scheduled archiver agent) from high-frequency working memory and 30+ indexed repositories in a local XERJ daemon.'
		],
		highlights: [
			'Declarative multi-host NixOS fleet managing agent harnesses, MCP servers, local inference routing, and encrypted sops-nix credentials',
			'Multi-wave kanban + git-worktree execution model with uncapped parallel subagent fan-out sized to problem boundaries',
			'Dual-layer memory substrate pairing XERJ (BM25 + vector recall and code indexing) with Obsidian LiveSync canonical docs',
			'Deterministic merge discipline: nix flake checks, typecheckers, test suites, live smoke harnesses, and Assisted-by:<model> commit provenance'
		]
	},
	{
		slug: 'artery',
		repo: 'artery',
		since: '2026',
		title: 'Artery & Vein',
		description:
			'A zero-Rust Linux Wayland compositor written in Blood on top of Vein, a native Blood Wayland compositor library. Its entire desktop shell — live HTML/JS/WebGL wallpaper, status bar, launcher, lockscreen, notifications, and window layout engine — renders out-of-process in a web engine and composites natively alongside Wayland and XWayland applications.',
		seoDescription:
			'Zero-Rust Linux Wayland compositor written in Blood on Vein, pairing a web-engine desktop shell with native compositing.',
		language: 'Blood',
		stars: 1,
		outcome:
			'Full Wayland + XWayland compositor and native compositor library (Vein) architected in Blood with zero Rust dependencies and an out-of-process web desktop shell.',
		mockup: arteryMockup,
		video: { webm: '/media/projects/artery.webm', mp4: '/media/projects/artery.mp4' },
		mockupBackground: '#110d0f',
		mockupAlt:
			'Artery Wayland compositor architecture diagram and Blood policy handler code built on the Vein native library',
		tags: ['wayland', 'blood', 'compositor', 'systems'],
		challenge:
			'Build a clean-sheet Linux Wayland compositor and underlying compositor library in an emerging systems language (Blood) — complete with protocol bindings, input/policy handlers, PipeWire, and a web-rendered desktop shell — orchestrated through structured specifications and agent build waves.',
		architecture: [
			'Vein provides the native Blood Wayland compositor foundation: protocol XML bindings, DRM/KMS scanout, seat/input plumbing, and PipeWire integration.',
			'Artery layers window policy, input constraints, rules, configuration, and layout dispatch on top of Vein with minimal C shims only where system ABIs require them.',
			'An out-of-process web engine renders wallpaper, bar, launcher, notifications, and lockscreen, composited natively beside Wayland and XWayland clients.'
		],
		highlights: [
			'Zero-Rust Linux Wayland compositor (Artery) built atop a purpose-built native Blood compositor library (Vein)',
			'Out-of-process web-engine desktop shell supporting live HTML/JS/WebGL wallpaper extensions, launcher, bar, and lockscreen',
			'Declarative Nix flake build environment paired with structured architecture notes and agent-indexed codebase memory'
		]
	},
	{
		slug: 'viewport',
		repo: 'viewport',
		since: '2026',
		title: 'Viewport & viewport-vulkan',
		description:
			'A Rust and Smithay Wayland compositor whose entire desktop shell — wallpaper, dock, window frames, and titlebars — is a web page composited zero-copy alongside native clients across six interchangeable browser backends (Chromium, WebKitGTK, WPE, ServoShell, CEF, and Servo), backed by a standalone custom Vulkan renderer (viewport-vulkan) and hardened through multi-wave parallel agent optimization passes.',
		seoDescription:
			'Rust Wayland compositor with a web shell across six browser engines, custom Vulkan renderer with HDR/blur, and agent-driven perf waves.',
		language: 'Rust',
		stars: 12,
		outcome:
			'Zero-copy web desktop shell across six browser engines, custom HDR/blur Vulkan renderer, desktop portals, and multi-wave agent optimization & bugfix passes verified on main.',
		mockup: viewportMockup,
		video: { webm: '/media/projects/viewport.webm', mp4: '/media/projects/viewport.mp4' },
		mockupBackground: '#0b0e14',
		mockupAlt: 'Viewport running nested at 1600×1000 with btop and its web shell',
		tags: ['wayland', 'smithay', 'vulkan', 'agent-waves'],
		challenge:
			'Deliver a full-featured native Wayland compositor with HDR, real-time blur, and XDG Desktop Portals while letting ordinary web technology own the shell and layout — and sustain rapid optimization, clippy, and dependency maintenance via parallel agent worktrees.',
		architecture: [
			'Smithay handles DRM/KMS, input, and xdg-shell; the standalone viewport-vulkan crate implements a custom Vulkan renderer with dynamic rendering, zero-copy DMA-BUF import, drm_syncobj explicit sync, vblank pacing, and ICC display color cubes.',
			'Six interchangeable browser backends — chromium, webkitgtk, wpe, servoshell, cef, and servo — render the same HTML shell to DMA-BUFs composited below native windows, with CSS flexbox trees computing window geometry.',
			'Performance, rendering hot-path, cross-GPU recovery, and dependency sweeps run as parent-gated parallel kanban waves across isolated git worktrees, merging only when unit, clippy -D warnings, and live paint-client suites pass.'
		],
		highlights: [
			'Six interchangeable browser engine backends behind one shell page: chromium, webkitgtk, wpe, servoshell, cef, and servo',
			'Standalone Vulkan renderer (viewport-vulkan) with HDR/color management (wp-color-management-v1, ICC LUTs), nine-tap real-time background blur, and cross-GPU shadow buffers',
			'In-tree RemoteDesktop, InputCapture, and Clipboard portals (libei with per-session consent), lock screen, live settings panel, and screen magnifier',
			'Sustained through parallel multi-agent optimization and bugfix waves gated by automated Rust tests, strict clippy, and Nix flake checks'
		]
	},
	{
		slug: 'matrix-workers',
		repo: 'matrix-workers',
		since: '2026',
		title: 'Matrix Workers',
		description:
			'A Matrix homeserver running entirely on Cloudflare Workers — Hono, D1, R2, Durable Objects, and Cloudflare Workflows — taken from a failing proof of concept to verified two-way federation with matrix.org across room versions 1–12, with Matrix v1.19 + v1.20 protocol work, Sliding Sync, E2EE, security hardening, and a 45,000-test Vitest suite. Federated to 1,000 servers before cost took it offline.',
		seoDescription:
			'Matrix homeserver on Cloudflare Workers with v1.20 work, Sliding Sync, matrix.org federation, E2EE, and 45,000 tests.',
		language: 'TypeScript',
		stars: 0,
		outcome:
			'FederationOK against matrix.org across room versions 1–12 and 1,000 federated peers, backed by a 45,000-test verification suite.',
		mockup: matrixMockup,
		video: {
			webm: '/media/projects/matrix-workers.webm',
			mp4: '/media/projects/matrix-workers.mp4'
		},
		mockupBackground: '#eeeaf7',
		mockupAlt:
			'A federation report for codebam.ca — signed server key, room versions 1–12, E2EE exchanged over federation',
		tags: ['cloudflare', 'matrix', 'federation', '45k-tests'],
		challenge:
			'Meet the Matrix client-server and server-to-server specifications well enough that matrix.org accepts this homeserver as a peer — signed events, room-version redaction rules, E2EE key exchange, and Sliding Sync — on an edge runtime with no persistent process.',
		architecture: [
			'Hono routes client and federation APIs inside one Cloudflare Worker; D1 stores events, R2 holds media, Durable Objects coordinate rooms, sync, keys, rate limits, and delayed events, and Cloudflare Workflows handle async joins and push delivery.',
			'Every event is signed and reference-hashed under its room version’s redaction rules (v1–12, including MSC4291/MSC4289 v12 room IDs), with Matrix v1.19 compliance plus v1.20 work (delayed events, sticky events, header-only Bearer auth) and Sliding Sync (MSC3575/MSC4186).',
			'Peers listening only on port 8448 — unreachable by standard fetch() — are reached via an HTTP/1.1 TLS client hand-rolled over cloudflare:sockets.'
		],
		highlights: [
			'Verified two-way federation with matrix.org: invites, joins with participating-server fallback, timeline backfill, messages, E2EE key exchange, and remote media across room versions 1–12',
			'Matrix v1.20 protocol work (MSC4140 delayed events, MSC4354 sticky events, header-only Bearer auth) and Sliding Sync (MSC3575/MSC4186) for Element X, Element Web, and FluffyChat',
			'Passes the Matrix Federation Tester (FederationOK: true), guarded by a 45,000-test Vitest oracle',
			'Hardened authentication and federation security: closed unauthenticated v2 join paths, gated registration behind single-use hashed invite tokens, and enforced server ACLs'
		]
	},
	{
		slug: 'cloudflare-telegram-bot',
		repo: 'cf-workers-telegram-bot',
		since: '2022',
		title: 'Telegram Bot for Cloudflare Workers',
		description:
			'A zero-dependency, type-safe Telegram bot framework for Cloudflare Workers: handlers chain off the incoming Request, middleware runs before them, and one URL registers the webhook. 214 forks, 120 releases on npm, and ~3,300 monthly npm downloads.',
		seoDescription:
			'Zero-dependency TypeScript Telegram bot framework for Cloudflare Workers with chained handlers and one-URL webhook setup.',
		language: 'TypeScript',
		stars: 329,
		homepage: 'https://cf-workers-telegram-bot.codebam.ca',
		homepageLabel: 'Read the docs',
		outcome:
			'214 forks, 120 npm releases, and ~3,300 monthly downloads with zero runtime dependencies beyond type definitions.',
		mockup: telegramMockup,
		video: {
			webm: '/media/projects/cloudflare-telegram-bot.webm',
			mp4: '/media/projects/cloudflare-telegram-bot.mp4'
		},
		mockupBackground: '#f3e7d8',
		mockupAlt: 'The package page and a Worker that hands its fetch handler to the bot',
		tags: ['cloudflare', 'telegram', 'npm'],
		challenge:
			'Run a dependable Telegram bot without a persistent server while keeping webhook handling, shared types, and companion web apps deployable cleanly together.',
		architecture: [
			'The Worker’s fetch handler receives Telegram webhooks and dispatches through typed middleware and chained command handlers.',
			'Shared packages keep bot handlers and companion web apps aligned on a single strict TypeScript contract.',
			'Visiting /<token>/setWebhook registers the Worker directly with Telegram with no extra deploy-time CLI orchestration.'
		],
		highlights: [
			'214 forks, 120 releases on npm, and ~3,300 monthly downloads under Apache-2.0',
			'Zero runtime dependencies beyond TypeScript type definitions',
			'Separate development and production Worker bindings with a ready-to-deploy consumer template'
		]
	}
];
