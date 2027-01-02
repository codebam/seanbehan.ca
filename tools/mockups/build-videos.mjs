/**
 * Animated previews for the Selected work cards.
 *
 * Every project card ships a static WebP as its poster and JS-off fallback.
 * This script renders a six-second, silent, seamlessly looping preview of the
 * same composition so the card can come alive once JS has loaded it.
 *
 * Why video and not GIF: a 1280x800, 15 fps, 6 s GIF of these interfaces is
 * several megabytes and banded to 256 colours; VP9 WebM is tens to hundreds of
 * kilobytes and keeps the gradients. MP4/H.264 is the fallback for the one
 * browser family that still cannot play VP9 everywhere.
 *
 * The four drawn mockups are animated by injecting tools/mockups/motion.css
 * after load; Viewport is the real capture wrapped in viewport-motion.html.
 * Frames are driven by CDP, never by wall-clock timing: every CSS animation is
 * paused and its currentTime is set to i * (6000 / 90) ms before the frame is
 * captured, so the motion is identical whether the machine captures a frame in
 * 5 ms or 500 ms. (The encoders are not guaranteed bit-exact between runs;
 * the motion is.)
 *
 * Uses only Node's built-in fetch and WebSocket plus the system chromium and
 * ffmpeg (which is what builds the stills already). No new npm dependencies,
 * no network.
 *
 *     npm run mockups:video     # or: node tools/mockups/build-videos.mjs
 */

import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(here, '../../public/media/projects');
const motionCss = readFileSync(join(here, 'motion.css'), 'utf8');

const FPS = 15;
const DURATION_MS = 6000;
const FRAME_COUNT = (FPS * DURATION_MS) / 1000;
const VIEWPORT = { width: 1600, height: 1000 };
const OUTPUT_SCALE = '1280:800:flags=lanczos,format=yuv420p';
/** Hard ceiling for one asset; the aim is well below it. */
const MAX_BYTES = 1024 * 1024;

/** Page file → slug under public/media/projects, in featuredProjects order. */
const pages = [
	{ html: 'agent-fleet.html', slug: 'agent-fleet' },
	{ html: 'artery.html', slug: 'artery' },
	// The real capture is a photograph: every pixel changes on every frame of the
	// zoom, so it costs far more bits than the flat drawn mockups. A higher CRF
	// keeps it under the 500 KB target without the zoom becoming the only thing
	// you can see.
	{ html: 'viewport-motion.html', slug: 'viewport', crf: { webm: 41, mp4: 31 } },
	{ html: 'matrix.html', slug: 'matrix-workers' },
	{ html: 'telegram-sdk.html', slug: 'cloudflare-telegram-bot' }
];

const DEFAULT_CRF = { webm: 34, mp4: 25 };

const webmArgs = (crf) => [
	'-c:v',
	'libvpx-vp9',
	'-pix_fmt',
	'yuv420p',
	'-b:v',
	'0',
	'-crf',
	String(crf),
	'-row-mt',
	'1',
	'-color_range',
	'tv',
	'-an'
];
const mp4Args = (crf) => [
	'-c:v',
	'libx264',
	'-pix_fmt',
	'yuv420p',
	'-crf',
	String(crf),
	'-preset',
	'slow',
	'-movflags',
	'+faststart',
	'-color_range',
	'tv',
	'-an'
];

function freePort() {
	return new Promise((resolvePort, reject) => {
		const server = createServer();
		server.on('error', reject);
		server.listen(0, '127.0.0.1', () => {
			const { port } = server.address();
			server.close(() => resolvePort(port));
		});
	});
}

const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

async function waitForPageTarget(port) {
	for (let attempt = 0; attempt < 200; attempt++) {
		try {
			const response = await fetch('http://127.0.0.1:' + port + '/json/list');
			if (response.ok) {
				const targets = await response.json();
				const page = targets.find((target) => target.type === 'page');
				if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
			}
		} catch {
			// Chromium has not opened the debugging port yet.
		}
		await sleep(100);
	}
	throw new Error('build-videos: chromium did not expose a page target in 20s');
}

/**
 * Minimal CDP client over the built-in WebSocket: one command channel and a
 * one-shot event hook. That is all the capture loop needs.
 */
async function connect(wsUrl) {
	const socket = new WebSocket(wsUrl);
	await new Promise((resolveOpen, reject) => {
		socket.addEventListener('open', resolveOpen, { once: true });
		socket.addEventListener('error', () => reject(new Error('build-videos: CDP socket error')), {
			once: true
		});
	});
	let lastId = 0;
	const pending = new Map();
	const eventWaiters = new Map();
	socket.addEventListener('message', (event) => {
		const message = JSON.parse(event.data);
		if (message.id && pending.has(message.id)) {
			const { resolveCommand, rejectCommand } = pending.get(message.id);
			pending.delete(message.id);
			if (message.error) rejectCommand(new Error(message.error.message));
			else resolveCommand(message.result);
			return;
		}
		if (message.method && eventWaiters.has(message.method)) {
			const waiter = eventWaiters.get(message.method);
			eventWaiters.delete(message.method);
			waiter(message.params);
		}
	});
	return {
		send(method, params = {}) {
			return new Promise((resolveCommand, rejectCommand) => {
				const id = ++lastId;
				pending.set(id, { resolveCommand, rejectCommand });
				socket.send(JSON.stringify({ id, method, params }));
			});
		},
		once(method) {
			return new Promise((resolveEvent) => eventWaiters.set(method, resolveEvent));
		},
		close() {
			socket.close();
		}
	};
}

async function evaluate(cdp, expression, awaitPromise = false) {
	const result = await cdp.send('Runtime.evaluate', {
		expression,
		awaitPromise,
		returnByValue: true
	});
	if (result.exceptionDetails) {
		throw new Error(
			'build-videos: evaluate failed: ' + (result.exceptionDetails.text || 'unknown')
		);
	}
	return result.result ? result.result.value : undefined;
}

/**
 * Capture the frames for one page: navigate, settle fonts, inject the motion
 * stylesheet, then step every animation to each frame's timestamp and grab a
 * JPEG of the surface.
 */
async function captureFrames(cdp, page, frameDir) {
	const loaded = cdp.once('Page.loadEventFired');
	await cdp.send('Page.navigate', {
		url: pathToFileURL(join(here, page.html)).href
	});
	await loaded;

	await evaluate(cdp, 'document.fonts.ready.then(() => true)', true);

	await evaluate(
		cdp,
		'(() => {' +
			"const style = document.createElement('style');" +
			"style.id = 'mockups-motion';" +
			'style.textContent = ' +
			JSON.stringify(motionCss) +
			';' +
			'document.head.append(style);' +
			'return true;' +
			'})()'
	);

	// Pause everything before any frame is taken: from here on the timeline is
	// ours. Setting currentTime on a paused animation is exact, so the video
	// does not depend on how fast this machine can capture a screenshot.
	const animationCount = await evaluate(
		cdp,
		'(() => {' +
			'const animations = document.getAnimations();' +
			'for (const animation of animations) animation.pause();' +
			'return animations.length;' +
			'})()'
	);
	if (animationCount === 0) {
		throw new Error('build-videos: ' + page.html + ' has no animations to capture');
	}

	const seek = (ms) =>
		'(() => {' +
		'const time = ' +
		ms +
		';' +
		'for (const animation of document.getAnimations()) {' +
		'try { animation.currentTime = time; } catch {}' +
		'}' +
		'return new Promise((resolveFrame) => {' +
		'requestAnimationFrame(() => requestAnimationFrame(() => resolveFrame(true)));' +
		'});' +
		'})()';

	for (let frame = 0; frame < FRAME_COUNT; frame++) {
		await evaluate(cdp, seek((frame * DURATION_MS) / FRAME_COUNT), true);
		const shot = await cdp.send('Page.captureScreenshot', {
			format: 'jpeg',
			quality: 90,
			fromSurface: true
		});
		writeFileSync(
			join(frameDir, 'frame-' + String(frame).padStart(3, '0') + '.jpg'),
			Buffer.from(shot.data, 'base64')
		);
	}

	// The frame at exactly t = 6000 ms, which is not part of the 90-frame video:
	// it proves the first frame and the wrap point are the same picture.
	await evaluate(cdp, seek(DURATION_MS), true);
	const loopShot = await cdp.send('Page.captureScreenshot', {
		format: 'jpeg',
		quality: 90,
		fromSurface: true
	});
	writeFileSync(join(frameDir, 'loop.jpg'), Buffer.from(loopShot.data, 'base64'));

	return animationCount;
}

function encode(framePattern, output, codecArgs) {
	execFileSync(
		'ffmpeg',
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-framerate',
			String(FPS),
			'-start_number',
			'0',
			'-i',
			framePattern,
			'-vf',
			'scale=' + OUTPUT_SCALE,
			...codecArgs,
			output
		],
		{ stdio: ['ignore', 'inherit', 'inherit'] }
	);
}

function probe(file) {
	const output = execFileSync(
		'ffprobe',
		[
			'-v',
			'error',
			'-show_entries',
			'stream=codec_type,codec_name,width,height,r_frame_rate,avg_frame_rate,pix_fmt,duration,nb_frames',
			'-show_entries',
			'format=duration,size',
			'-of',
			'json',
			file
		],
		{ encoding: 'utf8' }
	);
	return JSON.parse(output);
}

/**
 * ffmpeg writes its PSNR line to stderr and exits 0, so capture both streams;
 * a decode failure that exits non-zero must still surface as an error.
 */
function ffmpegLog(command, args) {
	const result = spawnSync(command, args, {
		encoding: 'utf8',
		stdio: ['ignore', 'pipe', 'pipe']
	});
	if (result.error) throw result.error;
	const log = String(result.stdout || '') + String(result.stderr || '');
	if (result.status !== 0 && !log.includes('average:')) {
		throw new Error('build-videos: ' + command + ' exited ' + result.status + ': ' + log.trim());
	}
	return log;
}

/** Peak signal-to-noise between two stills; "inf" means pixel-identical. */
function psnr(fileA, fileB) {
	const log = ffmpegLog('ffmpeg', [
		'-hide_banner',
		'-i',
		fileA,
		'-i',
		fileB,
		'-lavfi',
		'psnr',
		'-f',
		'null',
		'-'
	]);
	const match = /average:([^\s]+)/.exec(log);
	return match ? match[1] : 'unknown';
}

function extractFrame(file, frame, output) {
	execFileSync(
		'ffmpeg',
		[
			'-hide_banner',
			'-loglevel',
			'error',
			'-y',
			'-i',
			file,
			'-vf',
			'select=eq(n\\,' + frame + ')',
			'-frames:v',
			'1',
			output
		],
		{ stdio: ['ignore', 'inherit', 'inherit'] }
	);
}

function verify(file, codec, tempDir) {
	const info = probe(file);
	const streams = info.streams || [];
	const video = streams.find((stream) => stream.codec_type === 'video');
	const audio = streams.filter((stream) => stream.codec_type === 'audio');
	const duration = Number(info.format.duration || video.duration);
	const fps = video.avg_frame_rate || video.r_frame_rate;
	const size = Number(info.format.size || 0);

	const problems = [];
	if (!video) problems.push('no video stream');
	if (audio.length) problems.push(audio.length + ' audio stream(s)');
	if (video.codec_name !== codec) {
		problems.push('codec ' + video.codec_name + ', expected ' + codec);
	}
	if (video.width !== 1280 || video.height !== 800) {
		problems.push('dimensions ' + video.width + 'x' + video.height + ', expected 1280x800');
	}
	if (fps !== '15/1') problems.push('frame rate ' + fps + ', expected 15/1');
	if (!(Math.abs(duration - 6) < 0.05)) {
		problems.push('duration ' + duration + ', expected 6.0');
	}
	if (!(size > 0 && size <= MAX_BYTES)) {
		problems.push('size ' + size + ' bytes, expected 1..' + MAX_BYTES);
	}
	if (video.pix_fmt !== 'yuv420p') {
		problems.push('pix_fmt ' + video.pix_fmt + ', expected yuv420p');
	}

	// The first frame and the last frame are one 15 fps step apart across the
	// loop boundary, so they should look like ordinary neighbours. The frame at
	// t = 6 s (checked against t = 0 in the capture loop) is exact.
	const first = join(tempDir, codec + '-first.png');
	const last = join(tempDir, codec + '-last.png');
	extractFrame(file, 0, first);
	extractFrame(file, FRAME_COUNT - 1, last);
	const loopPsnr = psnr(first, last);

	if (problems.length) {
		throw new Error('build-videos: ' + file + ' failed verification: ' + problems.join('; '));
	}

	return {
		codec: video.codec_name,
		width: video.width,
		height: video.height,
		fps,
		duration: Number(duration.toFixed(3)),
		audioStreams: audio.length,
		bytes: size,
		nbFrames: video.nb_frames,
		loopPsnr
	};
}

async function main() {
	mkdirSync(outDir, { recursive: true });

	const debugPort = await freePort();
	const profile = mkdtempSync(join(tmpdir(), 'mockups-video-'));
	const chromium = spawn(
		'chromium',
		[
			'--headless=new',
			'--disable-gpu',
			'--hide-scrollbars',
			'--force-device-scale-factor=1',
			'--no-first-run',
			'--no-default-browser-check',
			'--disable-extensions',
			'--mute-audio',
			'--remote-debugging-port=' + debugPort,
			'--remote-allow-origins=*',
			'--user-data-dir=' + profile,
			'--window-size=' + VIEWPORT.width + ',' + VIEWPORT.height,
			'about:blank'
		],
		{ stdio: ['ignore', 'ignore', 'ignore'] }
	);

	const results = [];
	try {
		const wsUrl = await waitForPageTarget(debugPort);
		const cdp = await connect(wsUrl);
		await cdp.send('Page.enable');
		await cdp.send('Runtime.enable');
		await cdp.send('Emulation.setDeviceMetricsOverride', {
			width: VIEWPORT.width,
			height: VIEWPORT.height,
			deviceScaleFactor: 1,
			mobile: false
		});

		for (const page of pages) {
			const frameDir = mkdtempSync(join(tmpdir(), 'mockups-frames-' + page.slug + '-'));
			try {
				const animations = await captureFrames(cdp, page, frameDir);

				const pattern = join(frameDir, 'frame-%03d.jpg');
				const webm = join(outDir, page.slug + '.webm');
				const mp4 = join(outDir, page.slug + '.mp4');
				encode(pattern, webm, webmArgs(page.crf?.webm ?? DEFAULT_CRF.webm));
				encode(pattern, mp4, mp4Args(page.crf?.mp4 ?? DEFAULT_CRF.mp4));

				const sourceLoopPsnr = psnr(join(frameDir, 'frame-000.jpg'), join(frameDir, 'loop.jpg'));
				// The frame at t = 6 s is the animation cycle back at its start. JPEG
				// screenshots of the same pixels can differ by a level, so accept
				// anything above 50 dB (imperceptible) and report the exact number.
				const loopScore =
					sourceLoopPsnr === 'inf' ? Number.POSITIVE_INFINITY : Number(sourceLoopPsnr);
				if (!(loopScore >= 50)) {
					throw new Error(
						'build-videos: ' +
							page.slug +
							' does not loop seamlessly (t=0 vs t=6 PSNR ' +
							sourceLoopPsnr +
							')'
					);
				}

				const webmInfo = verify(webm, 'vp9', frameDir);
				const mp4Info = verify(mp4, 'h264', frameDir);

				results.push({
					slug: page.slug,
					animations,
					webm: webmInfo,
					mp4: mp4Info,
					sourceLoopPsnr
				});
				for (const [kind, info] of [
					['webm', webmInfo],
					['mp4', mp4Info]
				]) {
					console.log(
						page.slug +
							'.' +
							kind +
							'\t' +
							info.bytes +
							' bytes\t' +
							info.codec +
							'\t' +
							info.width +
							'x' +
							info.height +
							'\t' +
							info.fps +
							' fps\t' +
							info.duration +
							's\taudio=' +
							info.audioStreams +
							'\tloop(t=0 vs t=6)=' +
							sourceLoopPsnr +
							'/last-frame=' +
							info.loopPsnr +
							'dB'
					);
				}
			} finally {
				rmSync(frameDir, { recursive: true, force: true });
			}
		}

		cdp.close();
	} finally {
		chromium.kill('SIGKILL');
		await sleep(100);
		rmSync(profile, { recursive: true, force: true });
	}

	console.log(
		'mockups:video: ' +
			results.length +
			' projects, ' +
			results.length * 2 +
			' files in public/media/projects'
	);
}

await main();
