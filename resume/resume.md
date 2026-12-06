---
title: "SEAN BEHAN"
author: "Sean Behan"
subtitle: "Senior Full-Stack & Systems Engineer | TypeScript & Rust"
location: "Toronto, ON, Canada"
email: "sean@seanbehan.ca"
website: "https://seanbehan.ca"
linkedin: "sean-behan"
github: "codebam"
keywords:
  - TypeScript
  - JavaScript
  - Rust
  - Full-Stack Engineer
  - Systems Engineer
  - Cloudflare Workers
  - Distributed Systems
  - Wayland
  - Vulkan
  - Linux
  - NixOS
  - React
  - Next.js
  - Node.js
  - SQL
  - CI/CD
abstract: "Senior Full-Stack and Systems Engineer shipping production software in TypeScript and Rust, from distributed Cloudflare Workers edge services (a federated Matrix homeserver and a 330-star Telegram bot framework with ~1,500 monthly npm downloads) to a Rust Wayland compositor with a custom Vulkan renderer. Open to full-time Senior Full-Stack or Systems roles (remote or Toronto, ON)."
---

# EXPERIENCE

### Independent Software Engineer · Open Source
*2021 – Present*

- Architected and maintain @codebam/cf-workers-telegram-bot, a zero-dependency TypeScript framework for Cloudflare Workers (330 GitHub stars, 214 forks, 120 npm releases, ~1,500 monthly downloads)
- Build and ship distributed TypeScript services on Cloudflare Workers, Durable Objects, Cloudflare Workflows, D1 (SQLite), and R2, including Matrix Workers with verified two-way matrix.org federation and a 45,000-test Vitest suite
- Develop Linux userspace systems in Rust on NixOS across 8+ open-source repositories, including Viewport (Wayland compositor supporting 6 browser engines) and viewport-vulkan (standalone Vulkan renderer)

### Systems Administrator and Moderator · mstdn.ca
*Jan 2024 – Present*

- Operate and maintain a production Mastodon instance serving 36,000+ users, managing version upgrades, ActivityPub federation troubleshooting, and moderation across the Fediverse

### Frontend Web Developer · AssetDash
*Apr 2021 – Oct 2021*

- Rebuilt the company web application with Next.js, TypeScript, React, and Firebase, reducing bounce rate by 15% and increasing user engagement by 20%

### Software Development Intern · AVROD
*Sep 2019 – Apr 2020*

- Built a full-stack e-commerce web store using Python, Django, and MySQL

### Assistant Automation Coordinator · Elections Canada
*Oct 2019*

- Maintained polling-station computer systems and technical operations through the 2019 Canadian federal election alongside a team of 10+

### IT Student Advisor · Trent University IT
*May 2018 – Apr 2020*

- Diagnosed and repaired hardware and software issues on student and faculty systems across Windows and macOS

# PROJECTS

### Viewport & viewport-vulkan · Wayland Compositor & Vulkan Renderer
*[github.com/codebam/viewport](https://github.com/codebam/viewport)*

- Engineered a Rust and Smithay Wayland compositor rendering a web-based desktop shell across six interchangeable browser backends (Chromium, WebKitGTK, WPE, ServoShell, CEF, Servo), with CSS flexbox tiling and a Nix flake building WPE WebKit from source
- Authored [viewport-vulkan](https://github.com/codebam/viewport-vulkan), a standalone Vulkan graphics renderer for Smithay featuring zero-copy DMA-BUF import, drm_syncobj explicit sync fences, vblank pacing, HDR and color management (wp-color-management-v1, wp-color-representation-v1, ICC LUTs), real-time background blur, and cross-GPU shadow buffers
- Implemented XDG Desktop Portals for RemoteDesktop, InputCapture, and Clipboard (libei with per-session consent), plus an in-tree lock screen, live settings panel, and screen magnifier

### Matrix Workers · Federated Matrix Homeserver
*[github.com/codebam/matrix-workers](https://github.com/codebam/matrix-workers)*

- Engineered a federated Matrix homeserver on Cloudflare Workers (TypeScript, Hono, D1, R2, Durable Objects, Cloudflare Workflows) from a failing proof-of-concept to verified two-way matrix.org federation (invites, joins, backfill, end-to-end encryption (E2EE), remote media) across room versions 1–12; federated to 1,000 servers before being retired on cost
- Implemented Matrix v1.19 and v1.20 specifications (delayed and sticky events, header-only Bearer authentication), Sliding Sync (MSC3575, MSC4186), room v12 IDs (MSC4291, MSC4289), per-version event redaction and signing, and an HTTP/1.1 TLS client over cloudflare:sockets for port-8448 federation peers
- Hardened authentication and federation security (removed credential-free login, closed unauthenticated v2 join path, gated registration behind single-use hashed invite tokens) while maintaining a passing 45,000-test Vitest suite

### seanbehan.ca · Personal Site & Storefront
*[seanbehan.ca](https://seanbehan.ca)*

- Built a server-rendered personal site, technical blog, and Stripe storefront with Astro, TypeScript, EmDash CMS, Cloudflare Workers, D1, and R2, serving two site identities from one codebase with automated GitHub Actions CI/CD migrations

### Tux Robot · Telegram Bot on Cloudflare Workers
*[github.com/codebam/tux-robot](https://github.com/codebam/tux-robot)*

- Developed an AI-powered Telegram bot in a single Cloudflare Worker using TypeScript, grammY, Svelte 5, Cloudflare AI, and Tavily web search and document retrieval; live at t.me/TuxRobot

### Pastebin-R2 · Serverless Snippet Service
*[github.com/codebam/pastebin-r2](https://github.com/codebam/pastebin-r2)*

- Created a serverless snippet service with TypeScript, Hono, and Cloudflare R2 exposing a REST API, read-enforced and hourly-cron TTL expiry, and syntax-highlighted views; live at paste.codebam.ca

# TECHNICAL SKILLS

**Languages:**
- TypeScript
- JavaScript
- Rust
- Python
- Nix
- Bash / Shell
- SQL
- C
- Lua
- Java
- HTML
- CSS

**Frontend & Web:**
- React
- Next.js
- Svelte 5
- Astro
- Hono
- Django
- REST APIs
- Web Extension API
- Node.js

**Cloud & Infrastructure:**
- Cloudflare Workers
- Cloudflare Pages
- Durable Objects
- Cloudflare Workflows
- Cloudflare D1 (SQLite)
- Cloudflare R2
- Cloudflare KV
- Firebase
- MySQL
- Stripe
- GitHub Actions
- CI/CD

**Systems & DevOps:**
- Linux
- NixOS
- Wayland
- Smithay
- Vulkan
- Docker
- Podman
- Git
- Vitest
- Automated Testing

# EDUCATION

### Trent University
*Peterborough, ON | 2016 – 2023*

- Coursework toward an Honours B.Sc. in Computer Science

# AWARDS

- Overleaf Most Interesting Talk, Trent Mathematics and Statistics Conference 2019
- Project Management Award, Electric City Hacks Hackathon 2016

# LEADERSHIP

### Student Leadership · Trent University
*2016 – 2020*

- President, Computer Science Society; Founder, Trent Innovate; Director, Electric City Hacks

# INTERESTS

- Serverless and edge runtimes
- Compositors and windowing
- Declarative builds with Nix
- Applied AI
