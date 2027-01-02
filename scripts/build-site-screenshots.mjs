import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { joinWebpFrames } from "./animated-webp.mjs";
import { projectWidths, writeSizes } from "./build-image-sizes.mjs";
import { findBrowser } from "./browser.mjs";

const dealSeed = 7;
const shots = [
    { theme: "light", width: 1280, height: 720, output: "public/projects/personal-website.webp", sizes: projectWidths },
    { theme: "dark", width: 1280, height: 720, output: "public/projects/personal-website-dark.webp", sizes: projectWidths },
    { theme: "light", width: 1200, height: 630, outputWidth: 1600, output: "assets/social-hill.webp", hide: ".site-header, .home, .hill-labels, .site-footer" },
];
const recording = { width: 1280, height: 720, outputWidth: 960, output: "assets/theme-toggle.webp" };
const restMs = 1800;
const settleMs = 4000;
const sunsetMs = 2000;
const frameMs = 40;
const hillTimeoutMs = 20000;
const mimeTypes = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript",
    ".css": "text/css",
    ".woff2": "font/woff2",
    ".webp": "image/webp",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
    ".json": "application/json",
    ".txt": "text/plain",
};

function isFile(file) {
    return existsSync(file) && statSync(file).isFile();
}

export function fileForPath(root, urlPath) {
    let pathname;
    try {
        pathname = decodeURIComponent(new URL(urlPath, "http://site").pathname);
    } catch {
        return null;
    }
    const file = path.resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + path.sep)) {
        return null;
    }
    const candidates = pathname.endsWith("/") ? [path.join(file, "index.html")] : [file, `${file}.html`];
    return candidates.find(isFile) ?? null;
}

function serve(root) {
    const server = createServer((request, response) => {
        const file = fileForPath(root, request.url ?? "/");
        if (!file) {
            response.writeHead(404).end();
            return;
        }
        response.writeHead(200, { "content-type": mimeTypes[path.extname(file)] ?? "application/octet-stream" });
        response.end(readFileSync(file));
    });
    return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(server)));
}

function launchBrowser(profile) {
    const browser = spawn(findBrowser(), [
        "--headless=new",
        "--enable-unsafe-swiftshader",
        "--hide-scrollbars",
        "--remote-debugging-port=0",
        `--user-data-dir=${profile}`,
        "about:blank",
    ]);
    return new Promise((resolve, reject) => {
        let output = "";
        browser.stderr.on("data", (chunk) => {
            output += chunk;
            const match = output.match(/DevTools listening on (ws:\/\/\S+)/);
            if (match) {
                resolve({ browser, debuggerUrl: match[1] });
            }
        });
        browser.on("exit", () => reject(new Error(`The browser exited before it was ready.\n${output}`)));
    });
}

async function openPage(debuggerUrl) {
    const port = new URL(debuggerUrl).port;
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const target = targets.find((item) => item.type === "page");
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
        socket.onopen = resolve;
        socket.onerror = reject;
    });
    let nextId = 0;
    const pending = new Map();
    const listeners = new Map();
    socket.onmessage = ({ data }) => {
        const message = JSON.parse(data);
        if (message.id !== undefined) {
            const { resolve, reject } = pending.get(message.id);
            pending.delete(message.id);
            message.error ? reject(new Error(message.error.message)) : resolve(message.result);
        } else {
            listeners.get(message.method)?.(message.params);
        }
    };
    return {
        send(method, params = {}) {
            const id = ++nextId;
            socket.send(JSON.stringify({ id, method, params }));
            return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
        },
        once(method) {
            return new Promise((resolve) => listeners.set(method, resolve));
        },
        on(method, listener) {
            listeners.set(method, listener);
        },
        close() {
            socket.close();
        },
    };
}

const pause = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForHill(page) {
    for (let waited = 0; waited < hillTimeoutMs; waited += 250) {
        const { result } = await page.send("Runtime.evaluate", { expression: "document.querySelector('.hill-canvas[data-ready]') !== null" });

        if (result.value) {
            return;
        }
        await pause(250);
    }
    throw new Error("The 3D hill didn't load, so the screenshots would be wrong.");
}

async function capture(page, url, { theme, width, height, outputWidth = width, output, sizes, hide }) {
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: false });
    await page.send("Emulation.setEmulatedMedia", {
        features: [
            { name: "prefers-color-scheme", value: theme },
            { name: "prefers-reduced-motion", value: "reduce" },
        ],
    });
    const loaded = page.once("Page.loadEventFired");
    await page.send("Page.navigate", { url });
    await loaded;
    await waitForHill(page);
    await pause(1500);
    await page.send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true });

    if (hide) {
        await page.send("Runtime.evaluate", { expression: `document.querySelectorAll("${hide}").forEach((part) => { part.style.visibility = "hidden"; })` });
        await pause(300);
    }

    const { data } = await page.send("Page.captureScreenshot", { format: "png" });
    await sharp(Buffer.from(data, "base64")).resize({ width: outputWidth }).webp({ quality: 82 }).toFile(output);
    console.log(`Wrote ${output} (${theme}).`);

    if (sizes) {
        await writeSizes(output, sizes);
    }
}

async function clickToggle(page) {
    const { result } = await page.send("Runtime.evaluate", {
        expression: "(() => { const box = document.querySelector('.theme-toggle').getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; })()",
        returnByValue: true,
    });
    const click = { ...result.value, button: "left", clickCount: 1 };
    await page.send("Input.dispatchMouseEvent", { type: "mousePressed", ...click });
    await page.send("Input.dispatchMouseEvent", { type: "mouseReleased", ...click });
}

export function thinFrames(frames) {
    const last = frames.at(-1);
    const kept = [];
    for (const frame of frames) {
        const isSpaced = kept.length === 0 || frame.time - kept.at(-1).time >= frameMs;
        if (isSpaced && last.time - frame.time >= frameMs) {
            kept.push(frame);
        }
    }
    return [...kept, last];
}

async function recordSwitch(page) {
    const frames = [];
    page.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
        frames.push({ image: Buffer.from(data, "base64"), time: metadata.timestamp * 1000 });
        page.send("Page.screencastFrameAck", { sessionId });
    });
    await page.send("Page.startScreencast", { format: "jpeg", quality: 95 });
    await pause(100);
    await clickToggle(page);
    await pause(sunsetMs);
    await page.send("Page.stopScreencast");
    return thinFrames(frames);
}

function frameDelays(frames) {
    return frames.map((frame, index) => {
        const isEdge = index === 0 || index === frames.length - 1;
        return isEdge ? restMs / 2 : Math.round(frames[index + 1].time - frame.time);
    });
}

async function recordToggle(page, url, { width, height, outputWidth, output }) {
    await page.send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await page.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    const loaded = page.once("Page.loadEventFired");
    await page.send("Page.navigate", { url });
    await loaded;
    await waitForHill(page);
    await pause(settleMs);

    const sunset = await recordSwitch(page);
    const sunrise = await recordSwitch(page);
    const delays = [...frameDelays(sunset), ...frameDelays(sunrise)];
    const frames = await Promise.all([...sunset, ...sunrise].map(async ({ image }, index) => ({
        image: await sharp(image).resize({ width: outputWidth }).webp({ quality: 80 }).toBuffer(),
        delay: delays[index],
    })));
    await writeFile(output, joinWebpFrames(frames, { width: outputWidth, height: Math.round(outputWidth * height / width) }));
    console.log(`Wrote ${output} (${frames.length} frames).`);
}

async function main() {
    const root = path.resolve("out");
    if (!isFile(path.join(root, "index.html"))) {
        throw new Error("No built site in out/. Run `npm run build` first.");
    }
    const server = await serve(root);
    const profile = mkdtempSync(path.join(tmpdir(), "site-screenshots-"));
    const { browser, debuggerUrl } = await launchBrowser(profile);
    try {
        const page = await openPage(debuggerUrl);
        await page.send("Page.enable");
        await page.send("Page.addScriptToEvaluateOnNewDocument", {
            source: `(() => { let state = ${dealSeed} >>> 0; Math.random = () => { state = (state + 0x6d2b79f5) >>> 0; let t = Math.imul(state ^ (state >>> 15), 1 | state); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();`,
        });
        const url = `http://127.0.0.1:${server.address().port}/`;
        for (const shot of shots) {
            await capture(page, url, shot);
        }
        await recordToggle(page, url, recording);
        page.close();
    } finally {
        browser.kill();
        server.close();
        await pause(500);
        rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await main();
}
