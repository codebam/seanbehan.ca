# `resume/` — the résumé source

`resume.md` in, three formats out: the PDF people download, the HTML fragment
`/resume` renders inline, and the plain text an application form or an ATS
reads. How the artifacts reach the site — bucket, Worker routes, CI,
credentials — is [`docs/resume.md`](../docs/resume.md). This file is about
writing the document and about the knobs that change how it looks.

```bash
npm run resume                    # from the repo root; all three outputs into resume/out/
nix run .#cover-letter            # from the repo root; cover-letter.md -> cover-letter.pdf
./build.sh                        # from here; all three outputs into .
./build.sh --cover-letter         # from here; cover-letter.md -> cover-letter.pdf
./build.sh --html --outdir /tmp/o # just the fragment: pandoc, no TeX, no bundle
./build.sh --txt --outdir /tmp/o  # just the plain text: pandoc, no TeX, no bundle
./build.sh --pdf --keep-tex       # just the PDF, and the .tex it came from
./build.sh --font "TeX Gyre Heros"
./build.sh --open
PANDOC=pandoc ./lint-template.sh  # compile-check the LaTeX template alone
```

## Writing the Markdown

The filter reads intent out of ordinary Markdown. Nothing here is a syntax one
output understands and another does not — all three get the same structure.

| Written                             | Becomes
| ----------------------------------- | ------------------------------------------------
| `# EXPERIENCE`                      | A section: accent title, double rule beneath.
| `## LANGUAGES`                      | A quiet subsection label, no rule.
| `### Role · Company`                | One entry: bold role, accent company.
| `*Apr. 2021 – Oct. 2021*` under it  | That entry's right-hand column; its own line in the text.
| `*Peterborough, ON* \| *2016 – 2023*` | Both parts, in the same column.
| `**Expert:**` then `- short items`  | One line: `Expert: TypeScript · Rust · Nix`.
| `- a longer item`                   | A real bullet list, kept as bullets.
| `---`                               | Nothing. Sections already have rules.

An entry heading pairs with the italic line *directly* below it — the blank
line between them is optional, and a `- item` line with no blank line above it
is still read as a list, which is how resumes get written in a hurry.

The `·` in `Role · Company` is the separator the split happens on; change the
character with `entry_separator`, or turn the split off with
`split_entries: false`.

### Front matter

```yaml
title: "SEAN BEHAN"                    # rendered as the name
subtitle: "Senior Full-Stack Developer · TypeScript & Rust"
location: "Greater Toronto Area"
email: "sean@seanbehan.ca"
website: "https://seanbehan.ca"        # the scheme is trimmed for display
github: "codebam"                      # shown as github.com/codebam
linkedin: "sean-behan"
phone: "555-555-0100"                  # omit it for a document you host publicly
abstract: "One paragraph under the header rule."
```

Those six contact keys are normalised into the header line in the order above,
and whatever is absent is simply not there — on the PDF they separate with
pipes, in the text with `·`, and on the page they stack to the right. `title`,
`subtitle` and `abstract` are the only front matter the body does not see.

## Knobs

`metadata.yaml` holds them; `resume.md`'s front matter wins over the file for
keys it defines. `build.sh` also accepts `--font "<family>"` to override the
body face; edit `metadata.yaml` for everything else.

| Key | Default | Effect
| --- | ------- | -------
| `papersize` | `letter` | `letter` or `a4`.
| `fontsize` | `10.5` | Body size in pt; fractional sizes work.
| `margin`, `top`…`right` | `0.62in` sides, `0.5in` top | Page margins.
| `mainfont` | TeX Gyre Pagella | Body face.
| `sansfont` | TeX Gyre Heros | Name, section titles, entry titles.
| `monofont` | DejaVu Sans Mono | `\texttt{}`.
| `fallbackfont`, `fallbacksans`, `fallbackmono` | — | Second choice when a family is missing.
| `accentcolor`, `linkcolor` | `C1350E`, `9E2909` | Rules, section titles, company names; coloured links (hex, no `#`).
| `inkcolor`, `mutedcolor`, `rulecolor` | `111216`, `4D515E`, `D6D3C9` | Body, dates and contacts, hairlines.
| `namesize`, `nameTracking`, `titleTracking`, `subtitleTracking` | `21`, `4`, `2`, `0` | Name height; letter-spacing as a percentage.
| `links` | `true` | Colourised but clickable links.
| `nofooter` | `true` | `true` drops the "Page 2 of 2" footer.
| `contactSep` | `\,\textbar\,` | Between contact items (PDF only).
| `icons` | `false` | FontAwesome glyphs in the contact line (PDF only; needs `fontawesome5`).

The filter's own switches, each `true` unless noted: `dash_lists`, `drop_rules`,
`date_rows`, `split_entries`, `entry_separator` (`·`), `inline_bullets`,
`inline_bullet_max` (40), `inline_bullet_join` (`,`), `uppercase_sections`
(`false`), `build_contacts`, `plain_text` (`false`; `build.sh` sets it for the
txt pass).

`tex_markup` decides between two of the three outputs — `true` for the PDF's
macros, `false` for the fragment's classes and the text. `plain_text` is the
other half of the txt pass: it moves each entry's date out of the right-hand
column and onto its own line, because plain text has no column and a parser
would otherwise read "AssetDashApr. 2021". `build.sh` sets both; the hooks are
`hook()` in the filter and the five `.resume-*` classes in `src/styles/app.css`.

Fonts are resolved through **fontconfig**, so a family has to be visible to the
system or to `XDG_DATA_DIRS` — which is what `nix run .#resume` arranges and
`resumeFonts` in `flake.nix` decides. A name that resolves to nothing is silent
on the page and loud in the TeX log; CI treats that line as an error.

## Notes

- The current content is 2 pages. The last page's footer reports the total via
  `lastpage`.
- `pdftotext resume.pdf -` extracts in reading order, and `resume.txt` is the
  deliberate ATS copy: the same words, each date on its own line, no layout to
  reconstruct. With `icons: true` the glyphs are decorative and do not extract.
- PDF bookmarks come from the headings and carry the plain entry text.
- `★`, `✓`, `●`, `■`, `◆` and friends are mapped onto AMS symbols by the LaTeX
  template, so a pasted star count renders whatever the body font is. On the
  page they are the characters you typed, and the site's fonts carry them.
- Any Unicode engine works: `--pdf-engine=xelatex` or `lualatex` if a full TeX
  Live is installed. tectonic needs none.
- The PDF is not byte-reproducible: tectonic stamps a creation date, so two
  builds of the same commit differ. Compare `pdftotext` output, not hashes.
