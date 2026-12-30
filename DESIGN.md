# DESIGN.md

## On this page

- [1. The machinery](#1-the-machinery)
- [2. Invariants — every future change must keep these](#2-invariants--every-future-change-must-keep-these)
- [3. The design, as shipped](#3-the-design-as-shipped)
- [4. Roads not taken](#4-roads-not-taken)

A working document, not a museum. Section 1 is the machinery that makes the
design cheap to change. Section 2 is the standing gate for whatever comes next.
Section 3 describes the shipped **Control-Plane Editorial** design (Architectural
Chalk & Signal Vermilion) and how it positions Sean Behan as an Agentic Systems
Architect. Section 4 records the roads not taken.

Nothing here touches the constraints in `AGENTS.md`: server-rendered content,
the site must work with JS off, `src/styles/app.css` as the shared design
surface, and the two-variant mechanic (`PUBLIC_SITE`, `src/lib/site.data.js`). A
change that needs a client framework, a component library swap, or a third copy
of the copy tables is not a change for this site.

---

## 1. The machinery

**The voice.** Control-Plane Editorial: crisp drafting-chalk surfaces, deep
graphite-obsidian dark mode, high-contrast typographic authority, and live-feeling
architectural telemetry without decorative bloat. `Newsreader Variable`
(`wght 400..500`, `opsz 18..72`) carries display statements and the wordmark —
keep weights at `400` or `500` and sizes at `1.125rem+` with
`font-optical-sizing: auto`. `Inter Variable` carries navigation, UI controls,
explanations, long-form article prose, and the résumé. The local-first monospace
stack (`--font-mono`) carries control-plane metadata: coordinate rails, depth
markers, indices, routing tags, dates, reading times, and code blocks.

Headlines keep one italic accent phrase in `--accent`. Every route opener shares
the drafting-grid `.control-grid-bg` backdrop, structured telemetry rail, and a
Signal Vermilion anchor rule so landing on any page immediately reads as the
same unmistakable system.

**The palette.** **Architectural Chalk** (light) and **Graphite Obsidian** (dark)
with **Signal Vermilion** as the primary accent, paired with telemetry cyan and
verified emerald for DAG routing and oracle gates. Follows `prefers-color-scheme`
without JavaScript:

- **Light (Architectural Chalk):** chalk ground (`#f7f6f2`), bone band
  (`#eeece6`), crisp white elevated panels (`#ffffff`), graphite ink (`#111216`),
  body ink (`#262932`), muted slate (`#4d515e`), hairline (`#d6d3c9`), strong
  control boundaries (`#6f7480`), Signal Vermilion text/fill (`#c1350e`, AA 5.1:1+
  on chalk & white; hover `#9e2909`) with white foreground (`#ffffff`), bright
  graphical rail (`#e5481f`), telemetry cyan (`#0a6c74`), and verified emerald
  (`#0f6b47`). Inverted dark graphite colophon (`#111216`) anchors the footer.
- **Dark (Graphite Obsidian):** obsidian ground (`#0c0e12`), slate band
  (`#12151b`), instrument panels (`#161920`), chalk ivory ink (`#f4f3ef`), body
  ink (`#d8dae0`), muted sand-slate (`#9ea4b0`), hairline (`#272c38`), strong
  control boundaries (`#747b8c`), electric Signal Vermilion (`#ff6b3d`, AA 6.2:1+
  on panel & ink `#0c0e12`), telemetry cyan (`#38d6e0`), and verified emerald
  (`#34d399`). Deep obsidian colophon (`#07080b`) anchors the footer.

**Elevation and geometry.** Crisp tonal separation paired with `1px solid var(--line)`
borders, sharp architectural radii (`--radius-xs: 2px`, `--radius-sm: 4px`,
`--radius: 6px`, `--radius-lg: 8px`), and purposeful `2px`–`3px` Signal Vermilion
top or left rules on high-priority panels.

**The composition.** `.shell` stays `70rem` wide while long-form prose keeps a
`48rem` measure (`.case-shell` and `.legal-shell` use `54rem`). The home page
opens with a full-bleed Control-Plane hero — telemetry rail, provocative display
statement, dual hiring + advisory CTAs, 4-pillar discipline bar, and the bespoke
`OrchestrationDiagram` SVG/HTML topology card beside `Availability` — followed by
the verifiable receipts strip (`Facts`), the 3-pillar `Doctrine` band, stacked
`Selected work` plate-and-story cards (leading with the Declarative Agent Fleet
and Artery & Vein), condensed work history (`Experience`), `Latest writing`, the
Advisory & Engagements offer card on `seanbehan.ca`, and the newsletter band.

Every non-home route opens with `Masthead` (or a matching `.control-grid-bg`
opener on post detail, project case studies, CMS pages, Legal, and 404): a
bordered telemetry rail, Signal Vermilion accent bar, Newsreader display title,
and dark graphite colophon footer.

**The surfaces the tokens cannot reach.** A palette change moves all of these
together:

- `src/pages/og/[slug].png.ts` — Architectural Chalk & Signal Vermilion cards
- `src/pages/site.webmanifest.ts` — installed theme and background colours
- `public/favicon.svg`, `tools/favicon/build-favicon.sh`, and raster icons in
  `public/`
- `resume/metadata.yaml` — the PDF palette (`#C1350E` accent, `#111216` ink)
- `tools/mockups/*.html` — project case-study illustrations
- `public/img/seanbehan-ad-*.svg`, `seanbehan-billboard-dark-*.svg`,
  `codebam-*-500.svg` and `tools/ads/build-ads.mjs` — display ads and
  billboards, rasterised by `npm run ads`
- the `@media print` block in `src/styles/app.css`
- the light/dark `theme-color` metas in `src/layouts/Base.astro`

---

## 2. Invariants — every future change must keep these

1. **Token architecture.** One light screen palette, one dark screen palette, and
   one print palette. Components consume tokens rather than hard-coding colours,
   including the inline SVG orchestration diagrams and 404 schematic.
2. **System theme.** Follows `prefers-color-scheme` without JavaScript; print
   always pins crisp white paper with deep vermilion marks.
3. **Print.** The print block pins white paper and `#9e2909` marks with `1px`
   hairlines and zero shadows so the résumé or any essay prints cleanly.
4. **A readable long-form column.** Posts remain central. The reading column
   keeps a `48rem` measure, `1.75` leading, and Inter prose; headings inside a
   post are re-based solely by `prepareBody`.
5. **JS-off parity.** Search filtering, the contents list, orchestration
   diagrams, copy buttons, and navigation work without JavaScript. Motion dies
   under `prefers-reduced-motion: reduce`.
6. **No new runtime.** Plain Astro, Kumo for `LinkButton` and `Input`, and
   `src/scripts` for progressive enhancement.
7. **Two variants, one design.** Differences between `seanbehan.ca` and
   `codebam.ca` remain data in `src/lib/site.data.js`, not CSS branches.
8. **Contrast discipline.** Every text pair clears WCAG AA 4.5:1; every UI
   boundary, icon, and focus ring clears 3:1.
9. **Perf envelope.** Subsetted `Inter Variable` and `Newsreader Variable` woff2
   files with metric-matched fallbacks and local-first monospace; zero raster
   bloat added for decorative chrome.
10. **Keyboard and touch targets.** Interactive controls keep a 44px minimum
    target with `2px solid var(--focus-ring)` and `3px` offset.

---

## 3. The design, as shipped

**1. Unmistakable top rail and colophon.** A `3px` Signal Vermilion rail crowns
the sticky header, paired with a vermilion node square, `Newsreader` wordmark,
and desktop coordinate pill (`DEPTH-0` / `FLEET // LAB`). Every page closes with
an inverted dark graphite colophon footer topped by a `2px` Signal Vermilion
rule so both ends of every route feel anchored and deliberate.

**2. Control-Plane hero and live topology.** The hero leads with the direct
statement (_"I design systems and direct the agents that build them."_) backed
immediately by dual hiring + advisory CTAs, a 4-pillar discipline strip, and
`OrchestrationDiagram.astro` — a pure HTML+SVG Depth-0 to Depth-2 DAG
illustrating frontier judgment, parallel worktree fan-out, deterministic
verification gates, and XERJ/Obsidian dual memory.

**3. Universal landing-page punch.** Blog posts (`/posts/[slug]`), case studies
(`/projects/[slug]`), `/about`, `/services`, `/resume`, `/contact`, `/links`,
`/404`, and CMS pages all inherit the `.control-grid-bg` architectural drafting
backdrop, bordered monospace telemetry rail, and Signal Vermilion anchor rule.

**4. Shipped receipts.** `Selected work` puts the Declarative Agent Fleet and
Artery & Vein ahead of Viewport, Matrix Workers, and `cf-workers-telegram-bot`,
pairing full-width custom plates with outcome callouts and live GitHub stats.

**5. Motion.** Restrained, purposeful transitions only: gentle edge signal dash
flow on DAG connectors, zero-opacity-penalty headline rise, accent rule draws,
and `@view-transition`. Everything collapses cleanly to static crispness under
`prefers-reduced-motion: reduce` or JS-off.

---

## 4. Roads not taken

- **Quiet warm-paper cobalt editorial.** Shipped previously; intentionally
  retired because its understated aesthetic muted the bold positioning shift
  toward multi-agent orchestration and blended too quietly across inner routes.
- **Zine photocopy-punk skin.** Earlier experiment retired for legibility and
  maintainability reasons.
- **Generic dark AI-startup neon gradients.** Avoided purple glows and faux
  terminal gimmicks in favor of sharp architectural drafting precision.
- **Manual theme toggle.** System preference (`prefers-color-scheme`) works
  deterministically without JS or flash.
