# DESIGN.md

## On this page

- [1. The machinery](#1-the-machinery)
- [2. Invariants — every future change must keep these](#2-invariants--every-future-change-must-keep-these)
- [3. The design, as shipped](#3-the-design-as-shipped)
- [4. Roads not taken](#4-roads-not-taken)

A working document, not a museum. Section 1 is the machinery that makes the
design cheap to change. Section 2 is the standing gate for whatever comes next.
Section 3 describes the shipped quiet technical editorial design and why it
replaced the earlier Zine photocopy skin. Section 4 records the roads not taken.

Nothing here touches the constraints in `AGENTS.md`: server-rendered content,
the site must work with JS off, `src/styles/app.css` as the shared design
surface, and the two-variant mechanic (`PUBLIC_SITE`, `src/lib/site.data.js`). A
change that needs a client framework, a component library swap, or a third copy
of the copy tables is not a change for this site.

---

## 1. The machinery

**The voice.** Quiet technical editorial: warm paper tones, disciplined
whitespace, strong typographic hierarchy, and zero decorative clutter.
`Newsreader Variable` (already shipped in `public/fonts/` and matched to the
`SB` favicon and social cards) carries display headings and the wordmark.
`newsreader-latin.woff2` is instanced to `wght 400..500` and `opsz 18..72`, so
display weights stay at `400` (large titles) or `500` (medium headings and
wordmark) with `font-optical-sizing: auto` and never drop below `1.125rem`.
`Inter Variable` carries navigation, buttons, explanations, article prose, and
the résumé. The local-first monospace stack (`--font-mono`) is reserved for
technical metadata — eyebrows, dates, reading times, indices, tags, star counts,
work periods, step numbers, domain names, footer discipline copy, inline code,
and code blocks.

Headlines keep one italic accent phrase in `--accent`. Body copy remains in
Inter so long technical writing stays comfortable and high-density.

**The palette.** The warm-paper light and warm-umber dark palette is unchanged
in brand identity and follows `prefers-color-scheme` with no manual toggle:

- **Light:** warm paper ground (`#f4f1e8`), alternating tonal band
  (`#ece8dc`), elevated paper panels (`#fffdf7`), toner ink (`#141414`), body
  ink (`#26231e`), muted text (`#4a463d`), subtle hairlines (`#d6cfc0`),
  strong control boundaries (`#787164`), and one cobalt accent (`#0b50dc`) with
  white foreground (`#ffffff`).
- **Dark:** warm umber-black ground (`#17130f`), alternating band (`#1d1813`),
  elevated charcoal panels (`#231d17`), toner ivory ink (`#f2efe6`), body ink
  (`#ddd8cd`), muted sand (`#b3ada1`), subtle hairlines (`#362f28`), strong
  control boundaries (`#7e756a`), and one bright azure accent (`#7ab8ff`) with
  near-black foreground (`#10131a`).

**Elevation and geometry.** Elevation comes from tonal separation between
`--bg`, `--surface-alt`, and `--panel`, paired with crisp `1px solid var(--line)`
borders and subtle soft shadows (`--shadow-sm`/`md`/`lg`). Restrained corner
radii (`--radius-xs: 3px`, `--radius-sm: 5px`, `--radius: 8px`,
`--radius-lg: 10px`) are declared unlayered alongside the shadows so Tailwind's
theme tokens never override them.

**The composition.** The shared `.shell` is `70rem` wide while long-form prose
keeps a `48rem` measure (`.case-shell` and `.legal-shell` use `54rem`). The
home page is a two-column hero — statement and actions on the left, an
architectural 2×2 material-specimen grid and availability card on the right —
followed by the tonal facts strip, stacked Selected work plate-and-story cards,
experience timeline, Latest writing lead and grid, a full-width split offers
card on `seanbehan.ca`, and the tonal newsletter band. `leadWith` still swaps
facts and work for the handle-first variant.

Every other page opens with `Masthead`: a monospace label/meta row above a
Newsreader `400` headline and a deck capped at `60ch`. About presents the
portrait, habits (`How I work`), working notes, and destinations. The footer
matches `--surface-alt` with a `1px` top divider, a 1/2/4-column responsive
grid, and a monospace discipline line.

**The machinery that makes it cheap to restyle.**

- Every colour, spacing rhythm (`--pad-*`), radius, and shadow is a token;
  components do not invent hex values.
- Shiki tokens, prose, buttons, inputs, scrollbars, selection, résumé, and print
  styles are token-derived.
- The hero's material-specimen grid and the hiring variant's site card read one
  list, `src/lib/materials.ts`.
- Interactive hover polish is gated behind `@media (hover: hover)` where
  appropriate and respects `prefers-reduced-motion`.
- Variant differences remain copy and ordering in `site.data.js`.
- Kumo supplies `LinkButton` and `Input`. `.flat-control`, `.site-cta`,
  `.site-secondary`, and `.site-field` re-ink those controls to the shared
  tokens (with `@layer base` colour overrides to outrank Kumo's utility-layer
  `!important` classes).

**The surfaces the tokens cannot reach.** A palette change is not only a token
change. These hold copied values and must move with it:

- `src/pages/og/[slug].png.ts` — the fixed social-card palette
- `src/pages/site.webmanifest.ts` — installed theme and background colours
- `public/favicon.svg`, `tools/favicon/build-favicon.sh` and the generated
  raster icons in `public/`
- `public/profile.webp` and `public/profile-dark.webp` — the portrait grounds
  selected by the system preference
- `resume/metadata.yaml` — the PDF palette
- display ads in `public/img/` and `tools/ads/build-ads.mjs`
- the fixed illustration palettes in `tools/mockups/*.html`
- the light and dark brand figures in `public/img/brand/`
- the `@media print` block in `src/styles/app.css`
- the light/dark `theme-color` metas in `Base.astro`

---

## 2. Invariants — every future change must keep these

1. **Token architecture.** One light screen palette, one dark screen palette and
   one print palette. A change that hard-codes colours into components is
   rejected at review, including the copied surfaces listed above.
2. **System theme.** Follows `prefers-color-scheme` without JavaScript. There
   is no manual toggle that can lie when JavaScript is unavailable; print always
   pins the light document palette.
3. **Print.** The print block pins white paper and dark cobalt marks with `1px`
   card hairlines and no shadows so a résumé or article prints cleanly.
4. **A readable long-form column.** Posts are the product. The reading column
   keeps a `48rem` measure, `1.75` leading and Inter sans-serif prose; code
   remains visibly monospace. Headings inside a post are still re-based by
   `prepareBody`, never in a template.
5. **JS-off parity.** Search filtering, the contents list, the copy buttons and
   the topline work without a script. Motion is enhancement only and dies under
   `prefers-reduced-motion`.
6. **No new runtime.** Everything stays plain Astro, Kumo for the two controls
   it earns, and `src/scripts` for behaviour.
7. **Two variants, one design.** Any difference between `seanbehan.ca` and
   `codebam.ca` is data in `site.data.js`, not a branch in CSS.
8. **Contrast discipline.** Text clears 4.5:1; control boundaries, icons and
   focus rings clear 3:1. Muted text is never used for a primary action.
9. **Perf envelope.** Public pages use the already-shipped subsetted
   `Inter Variable` and `Newsreader Variable` woff2 files with metric-matched
   fallbacks and local-first monospace. New assets must not cost more than the
   ones they replace.
10. **Keyboard and touch targets.** Navigation links keep a 44px minimum target,
    focus remains visible (`2px solid var(--focus-ring)` with `3px` offset), and
    horizontal code/file-tree regions are named, focusable and scrollable.

---

## 3. The design, as shipped

**1. The wordmark pairs with the brand mark.** `Sean Behan.` is set in
title-case `Newsreader Variable` (`500`) with the `--accent` period, matching
the `SB` favicon and share cards. The sticky header is a translucent paper bar
with a `1px` bottom rule, quiet sans-serif navigation links with tinted
active pills, and one sentence-case primary action.

**2. The hero is a clean material index.** The left side carries the monospace
eyebrow and byline, a Newsreader `400` display statement with one italic
`--accent` phrase, a focused introduction, and the variant's primary button plus
quiet receipt links. The right side is a crisp 2×2 specimen grid of `--panel`
tiles (`Rust`, `TypeScript`, `NixOS`, `Workers`) with monospace indices and
uses, followed by the calm `Availability` card.

**3. Work is a stack of tangible projects.** `Selected work` pairs every project
plate with its story inside self-contained `--panel` cards (`1px` border,
`--radius-lg`, `--shadow-sm`). Every mockup is contained rather than cropped and
separated by a hairline border. Between the title and the story sits one tinted
`outcome` receipt bar with a `2px` accent left rule. No scroll-driven opacity
dimming reduces legibility.

**4. Writing and archive.** `Latest writing` uses a Newsreader `500` lead card
(`2px` accent top border, monospace `Latest` badge) above a responsive grid of
Inter `600` cards. The archive keeps its server-rendered rows with monospace
tabular dates, clean desktop hover fills, and JS-off `?q=` filtering.

**5. The facts strip is proof, not telemetry.** Four tabular Newsreader `500`
figures with monospace labels sit on the `--surface-alt` tonal band, separated
by vertical hairlines on desktop. Three link to their receipts (résumé, archive,
repositories); the fourth word cell links nowhere.

**6. About, Services, Contact, and Résumé.** Inner pages share `Masthead`, the
alternating `--bg` / `--surface-alt` band rhythm, and unified `--panel` card
surfaces. `About` leads with `How I work` (`01`–`03` monospace indices);
`Contact` keeps every channel label visible on narrow phones; `Résumé` keeps
its pandoc `.resume-doc` class contract intact with Newsreader `500` headings
and monospace tabular dates.

**7. Footer and close.** Every post ends with one quiet ask (`site.postCta`)
inside an `--accent-wash` callout. The footer sits on `--surface-alt` with a
`1px` top border, responsive 1/2/4-column grid, unified compact subscribe
button, and a monospace base line stating JS-off parity and AA contrast.

**8. Motion.** Short, restrained transitions only: subtle hover border/shadow
lifts gated to `@media (hover: hover)`, a zero-opacity-penalty hero headline
rise, short accent rule draws under section headings, `@starting-style` mobile
menu reveal, and cross-document `@view-transition`. Everything degrades cleanly
under `prefers-reduced-motion: reduce` and with JS off.

---

## 4. Roads not taken

- **Zine photocopy-punk skin.** Replaced in this refresh: the halftone dot
  screen, hero conic sunburst, masking-tape strips on `.card::before`, brutalist
  offset shadows, cyan highlighter bars behind `<em>`, `4px` heavy chrome rules,
  and scroll-driven card dimming competed with the technical writing and work.
- **Quiet Mode.** The dark terminal direction read too strongly as a hacker
  aesthetic for the person the site represents.
- **The Marginalia Column.** Warm editorial publication layout, less specific to
  Sean's systems and Cloudflare Workers work.
- **The broadsheet.** Imposed a decoding step before the work and résumé.
- **A literal terminal.** Made the site harder to read and maintain.
- **A manual theme toggle.** System preference (`prefers-color-scheme`) works
  without JS or state.
