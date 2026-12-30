---
title: "SEAN BEHAN"
author: "Sean Behan"
subtitle: "Staff/Principal Software Engineer & Agentic Systems Architect | Multi-Agent Systems, Distributed Systems & Edge"
location: "Toronto, ON, Canada"
email: "sean@seanbehan.ca"
website: "https://seanbehan.ca"
linkedin: "sean-behan"
github: "codebam"
keywords:
  - Staff Software Engineer
  - Principal Software Engineer
  - Multi-Agent Orchestration
  - Model Context Protocol (MCP)
  - LLM Routing
  - TypeScript
  - Rust
  - Blood
  - Cloudflare Workers
  - Distributed Systems
  - Wayland
  - Vulkan
  - Linux
  - NixOS
  - CI/CD
abstract: "Software engineer since 2018 and open-source maintainer in Toronto, Ontario (remote). I ship production software with fleets of coding agents under automated verification: Artery/Vein (a Wayland compositor written in Blood), Viewport (a Rust/Smithay compositor with a custom Vulkan renderer), Matrix Workers (a Cloudflare Workers Matrix homeserver federated with 1,000 servers), and @codebam/cf-workers-telegram-bot (an npm framework with ~3,300 monthly downloads). Open to Staff/Principal Software Engineer roles and scoped advisory."
---

# EXPERIENCE

### Independent Software Engineer · Open Source
*2021 – Present*

- Ship production software with multi-agent fleets on a declarative multi-host NixOS control plane (workstation, Hetzner cx53 server, Tailscale llama.cpp router), running parallel git-worktree waves with Nix and test gates before merge
- Shipped four production systems from this workflow: Artery & Vein, Viewport & viewport-vulkan, Matrix Workers (retired), and @codebam/cf-workers-telegram-bot

### Systems Administrator and Moderator · mstdn.ca
*Jan 2024 – Present*

- Operate a production Mastodon instance for 36,000+ users: version upgrades, ActivityPub federation troubleshooting, and moderation across the Fediverse

### Frontend Web Developer · AssetDash
*Apr 2021 – Oct 2021*

- Rebuilt the company web app in Next.js, TypeScript, React, and Firebase; bounce rate down 15% and user engagement up 20%

### Software Development Intern · AVROD
*Sep 2019 – Apr 2020*

- Built a full-stack e-commerce web store using Python, Django, and MySQL

### Assistant Automation Coordinator · Elections Canada
*Oct 2019*

- Maintained polling-station computer systems through the 2019 Canadian federal election alongside a team of 10+

### IT Student Advisor · Trent University IT
*May 2018 – Apr 2020*

- Diagnosed and repaired hardware and software issues on student and faculty Windows and macOS systems

# PROJECTS

### Declarative Agent Fleet · NixOS Control Plane
*[github.com/codebam/nixos](https://github.com/codebam/nixos) · 2024 – Present*

- Architected a multi-host NixOS fleet (workstation, Hetzner cx53 server, Tailscale local inference router) for persistent specialist agent profiles and parallel git-worktree kanban waves
- Implemented tiered model routing across frontier, workhorse, security-audit, and zero-egress local llama.cpp models, with Nix checks and tests gating every merge
- Split memory across XERJ (working recall and code indexing across 30+ repos) and Obsidian LiveSync (human-curated specs)

### Artery & Vein · Wayland Compositor in Blood
*[github.com/codebam/artery](https://github.com/codebam/artery) · 2026 – Present*

- Architected Artery, a Wayland compositor written in Blood (blood-lang.org), on [Vein](https://github.com/codebam/vein), a native Blood Wayland library with protocol XML bindings, DRM/KMS, PipeWire, and seat integration
- Composites an out-of-process web desktop shell alongside Wayland and XWayland clients, backed by 5,100+ automated tests across Artery and Vein

### Viewport & viewport-vulkan · Rust Wayland Compositor & Vulkan Renderer
*[github.com/codebam/viewport](https://github.com/codebam/viewport) · 2026*

- Engineered a Rust/Smithay Wayland compositor with a web desktop shell across 6 browser backends (Chromium, WebKitGTK, WPE, ServoShell, CEF, Servo)
- Authored [viewport-vulkan](https://github.com/codebam/viewport-vulkan), a custom Vulkan renderer with zero-copy DMA-BUF import, drm_syncobj explicit sync, HDR/ICC LUT color management, nine-tap real-time blur, cross-GPU shadow buffers, and XDG Desktop Portals
- Executed multi-wave parallel agent optimization, bugfix, and dependency sweeps across isolated git worktrees gated by automated tests and clippy

### Matrix Workers · Federated Matrix Homeserver
*[github.com/codebam/matrix-workers](https://github.com/codebam/matrix-workers) · 2026*

- Engineered a Cloudflare Workers Matrix homeserver (Hono, D1, R2, Durable Objects, Workflows) to verified two-way matrix.org federation across room versions 1–12, v1.19/v1.20 specs, Sliding Sync, E2EE, and port-8448 TLS sockets
- Reached 1,000 federated servers with a 45,000-test Vitest suite; retired when hosting cost outweighed ongoing value

### @codebam/cf-workers-telegram-bot · Bot Framework
*[github.com/codebam/cf-workers-telegram-bot](https://github.com/codebam/cf-workers-telegram-bot) · 2022 – Present*

- Maintain a zero-dependency TypeScript Telegram bot framework for Cloudflare Workers (214 forks, 120 npm releases, ~3,300 monthly downloads)

# TECHNICAL SKILLS

**Languages:**
- TypeScript
- Rust
- Nix
- Python
- Bash / Shell
- Blood
- C

**Systems:**
- Linux
- NixOS
- Wayland
- Vulkan
- Smithay
- PipeWire
- DRM / KMS

**Cloud & Edge:**
- Cloudflare Workers
- Durable Objects
- Cloudflare Workflows
- D1
- R2
- Hono
- Astro
- React / Next.js
- Svelte 5
- Node.js

**Agentic Systems:**
- Multi-Agent Orchestration
- Model Routing
- Model Context Protocol (MCP)
- Git Worktrees
- Local Inference (llama.cpp)
- XERJ Search & Memory

**Testing & Delivery:**
- Vitest
- GitHub Actions
- CI/CD
- Docker / Podman

# EDUCATION

### Trent University
*Peterborough, ON | 2016 – 2023*

- Coursework toward an Honours B.Sc. in Computer Science

# AWARDS & LEADERSHIP

- Overleaf Most Interesting Talk, Trent Mathematics & Statistics Conference 2019; Project Management Award, Electric City Hacks 2016
- President, Computer Science Society; Founder, Trent Innovate; Director, Electric City Hacks (Trent University, 2016 – 2020)
