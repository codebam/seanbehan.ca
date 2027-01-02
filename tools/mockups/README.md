# Project mockups

The five pictures in Selected work, and on each project's case-study page.

Viewport is a real 1600×1000 capture of the compositor running nested with its
built-in default config and btop open. The other four are drawn as HTML rather
than screenshotted from live products: a running service changes without asking,
and a photograph of it would be a picture of what it used to be. Those four say
what the row claims.

## Rendering the HTML illustrations

```sh
npm run mockups        # or: node tools/mockups/build.mjs
```

The four generated screenshots land in `src/assets/projects/`, where
`src/lib/projects.ts` imports them. `Work.astro` and `projects/[slug].astro`
render them through `astro:assets`, so Astro generates the responsive `srcset`
and the browser downloads a card-sized variant instead of the 1600×1000 original.
Chromium writes WebP when the screenshot file ends in `.webp`, so the only
requirement is a `chromium` on `PATH`. Nothing runs this in CI — redraw by hand
when a row changes.

`project-viewport.webp` is deliberately not in the generator. Replacing it with
an illustration would make `npm run mockups` silently undo the real capture.

## Animated previews (motion + video)

```sh
npm run mockups:video    # or: node tools/mockups/build-videos.mjs
```

Each Selected work card can play a 6-second, silent, seamlessly looping preview of
the same mockup. The static `.webp` above stays the poster, the alt-text
carrier and the JS-off fallback; the video is a progressive enhancement.
Video rather than GIF because the same 6 seconds is 65–450 KB as VP9 WebM
instead of several megabytes of 256-colour banding.

Output lands in `public/media/projects/` as `<slug>.webm` (VP9) and
`<slug>.mp4` (H.264), 1280×800 at 15 fps, yuv420p, no audio stream, MP4
`+faststart`. The files are checked in — nothing generates them at deploy time.

| File                   | What it is                                                                                                  |
| ---------------------- | ----------------------------------------------------------------------------------------------------------- |
| `motion.css`           | Capture-only keyframes and selectors for the four HTML mockups, injected as a `<style>` element after load  |
| `viewport-motion.html` | Capture-only wrapper around the real `src/assets/projects/project-viewport.webp` with a slow Ken Burns zoom |
| `build-videos.mjs`     | The capture and encode driver                                                                               |

### How the frames are made

`build-videos.mjs` starts one headless `chromium` with a remote-debugging port
and drives it over CDP using Node's built-in `fetch` and `WebSocket` — no
puppeteer or playwright. For each page it:

1. sets the viewport to 1600×1000 (`Emulation.setDeviceMetricsOverride`),
   navigates to the page and waits for `document.fonts.ready`;
2. injects `motion.css` (or, for Viewport, uses the wrapper's own style);
3. pauses every animation (`document.getAnimations()`), then for each of 90
   frames sets every animation's `currentTime` to `i * (6000 / 90)` ms and
   captures a JPEG.

Nothing depends on wall-clock time, so a slow machine still produces the same
frames. `motion.css` only animates `transform`, `opacity`, `background-color`,
`border-color` and `box-shadow`, so no animation can reflow the layout and the
composition is identical to the still at every frame. Every animation is 6 s,
infinite, and starts and ends on the page's resting style, so frame 0 matches
the still and the last frame runs straight back into the first. Staggered items
use negative `animation-delay`, which keeps each item's phase exact at both
`t = 0` and `t = 6000` ms.

Viewport's wrapper holds the capture at 96 % of the frame and zooms 1.0 → 1.04,
so the largest frame is 99.84 % of the stage: the whole capture, btop header
included, stays visible for the entire loop. The real capture is photographic
(and a zoom changes every pixel on every frame), so Viewport is encoded at a
higher CRF than the flat illustrations to stay under the 500 KB target.

`ffmpeg` does the encoding:

```sh
ffmpeg -framerate 15 -start_number 0 -i frame-%03d.jpg -vf scale=1280:800:flags=lanczos,format=yuv420p \
  -c:v libvpx-vp9 -pix_fmt yuv420p -b:v 0 -crf 34 -row-mt 1 -color_range tv -an <slug>.webm
ffmpeg -framerate 15 -start_number 0 -i frame-%03d.jpg -vf scale=1280:800:flags=lanczos,format=yuv420p \
  -c:v libx264 -pix_fmt yuv420p -crf 25 -preset slow -movflags +faststart -color_range tv -an <slug>.mp4
```

After encoding, the script verifies every file with `ffprobe` (codec,
dimensions, 15 fps, 6.0 s, yuv420p, zero audio streams, 1 byte–1 MB) and checks
the loop by comparing the captured frame at `t = 0` with the frame at
`t = 6000` ms; a failed check exits non-zero. Temp frames are removed after each
project, and each output's name, size and measurements are printed. It needs
`chromium` and `ffmpeg` on `PATH` and no network.

### What the site does with the files

`src/lib/projects.ts` gives each project its `video: { webm, mp4 }` URLs;
`Work.astro` keeps rendering the `<Image>` exactly as before and adds
`data-video-webm` / `data-video-mp4` to `.project-media`. `src/scripts/project-video.ts`
only runs when motion is welcome, `IntersectionObserver` exists and data saver
is off; when a card comes within 200px of the viewport it builds one muted,
looping, `inline` `<video class="project-video" aria-hidden="true">` over the
still and fades it in on `playing`. Playing stops when the card leaves, a failed
load or rejected `play()` removes the video and leaves the still, and reduced
motion means no video is ever created.

The static HTML pages, not the videos, are the source of truth. When a mockup
page changes, re-run both `npm run mockups` and `npm run mockups:video` and
commit the stills and the videos together.

## Recapturing Viewport

Run `viewport` nested with an isolated `HOME` (so it uses the built-in defaults),
no `--config` flag and a writable, short `XDG_RUNTIME_DIR`; the host's
`WAYLAND_DISPLAY` must be an absolute socket path so winit does not connect back
to the nested server. Set
`VIEWPORT_DUMP_OUTPUT=/path/nested.ppm`, open a client inside the nested display,
and resize the host window to 1600×1000 with the host compositor's `view.layout`
message. The dump is a binary PPM; convert it to WebP and replace
`src/assets/projects/project-viewport.webp`.

## Art direction

`frame.css` is only a reset for the HTML illustrations: page dimensions,
typography defaults and a monospace helper. Each page owns its palette and
composition. There is deliberately no shared ordinal, technology-stack header,
grid or footer; the project name and stack already live in the card beside the
picture, and repeating them inside every image made different projects look
interchangeable at thumbnail size.

The four HTML source pages are fixed at 1600×1000. Content must fit that source
box: the site contains the complete image rather than cropping it, so anything
clipped here would stay clipped in the generated asset. Open the HTML directly
at 1600×1000 when changing a layout, then regenerate and inspect the WebP at the
size the project cards actually display.
