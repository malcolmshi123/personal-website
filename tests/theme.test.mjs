import assert from "node:assert/strict";
import test from "node:test";
import { bootDocument, bootScript, tinyScreenQuery } from "../src/lib/boot-script.ts";
import { darkFaviconHref, faviconHrefFor, nextTheme, readStoredTheme, saveThemeChoice, shouldFollowSystem, syncFaviconLinks } from "../src/lib/theme.ts";

function createStorage(entries = {}) {
    const values = new Map(Object.entries(entries));

    return {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value)),
    };
}

function createThrowingStorage() {
    const fail = () => {
        throw new Error("storage blocked");
    };

    return { getItem: fail, setItem: fail };
}

function createWindow({ local = createStorage(), session = createStorage(), prefersDark = false, reducedMotion = false, path = "/" } = {}) {
    return {
        localStorage: local,
        sessionStorage: session,
        location: { pathname: path },
        matchMedia: (query) => ({
            matches: query.includes("prefers-color-scheme: dark") ? prefersDark : query.includes("prefers-reduced-motion: reduce") ? reducedMotion : false,
        }),
        document: { documentElement: { dataset: {} } },
    };
}

function bootTheme(stored, prefersDark) {
    const win = createWindow({ local: createStorage(stored === null ? {} : { theme: stored }), prefersDark });
    bootDocument(win);
    return win.document.documentElement.dataset.theme;
}

test("bootDocument uses a stored light or dark choice over the system theme", () => {
    assert.equal(bootTheme("dark", false), "dark");
    assert.equal(bootTheme("light", true), "light");
});

test("bootDocument falls back to the system theme when nothing is stored", () => {
    assert.equal(bootTheme(null, true), "dark");
    assert.equal(bootTheme(null, false), "light");
});

test("bootDocument ignores invalid stored themes", () => {
    assert.equal(bootTheme("system", true), "dark");
    assert.equal(bootTheme("garbage", false), "light");
});

test("nextTheme flips between light and dark", () => {
    assert.equal(nextTheme("light"), "dark");
    assert.equal(nextTheme("dark"), "light");
});

test("bootDocument applies the stored theme and toggle flag", () => {
    const win = createWindow({ local: createStorage({ theme: "dark", "theme-toggled": "true" }) });

    bootDocument(win);

    assert.equal(win.document.documentElement.dataset.theme, "dark");
    assert.equal(win.document.documentElement.dataset.themeToggled, "true");
});

test("bootDocument no longer sets a greeting flag", () => {
    const win = createWindow();

    bootDocument(win);

    assert.equal(win.document.documentElement.dataset.greeting, undefined);
});

test("bootDocument survives blocked storage and follows the system theme", () => {
    const win = createWindow({ local: createThrowingStorage(), session: createThrowingStorage(), prefersDark: true });

    assert.doesNotThrow(() => bootDocument(win));
    assert.equal(win.document.documentElement.dataset.theme, "dark");
    assert.equal(win.document.documentElement.dataset.themeToggled, undefined);
});

test("bootDocument plays the homepage intro once per visit", () => {
    const session = createStorage();
    const first = createWindow({ session });

    bootDocument(first);

    assert.equal(first.document.documentElement.dataset.intro, "play");

    const second = createWindow({ session });

    bootDocument(second);

    assert.equal(second.document.documentElement.dataset.intro, undefined);
});

test("bootDocument skips the intro on other pages, for reduced motion, and when storage is blocked", () => {
    const otherPage = createWindow({ path: "/work/" });
    const reduced = createWindow({ reducedMotion: true });
    const blocked = createWindow({ session: createThrowingStorage() });

    bootDocument(otherPage);
    bootDocument(reduced);
    bootDocument(blocked);

    assert.equal(otherPage.document.documentElement.dataset.intro, undefined);
    assert.equal(reduced.document.documentElement.dataset.intro, undefined);
    assert.equal(blocked.document.documentElement.dataset.intro, undefined);
});

test("bootScript runs on its own against a window global", () => {
    const win = createWindow({ prefersDark: true });

    new Function("window", bootScript)(win);

    assert.equal(win.document.documentElement.dataset.theme, "dark");
});

test("saveThemeChoice stores the theme and marks the toggle as seen", () => {
    const storage = createStorage();

    saveThemeChoice(storage, "dark");

    assert.equal(storage.getItem("theme"), "dark");
    assert.equal(storage.getItem("theme-toggled"), "true");
});

test("saveThemeChoice does not throw when storage is blocked", () => {
    assert.doesNotThrow(() => saveThemeChoice(createThrowingStorage(), "light"));
});

test("readStoredTheme returns null for blocked storage or invalid values", () => {
    assert.equal(readStoredTheme(createThrowingStorage()), null);
    assert.equal(readStoredTheme(createStorage({ theme: "system" })), null);
    assert.equal(readStoredTheme(createStorage({ theme: "dark" })), "dark");
});

test("shouldFollowSystem follows only when the visitor has not chosen a theme", () => {
    assert.equal(shouldFollowSystem(null, false), true);
    assert.equal(shouldFollowSystem("dark", false), false);
});

test("shouldFollowSystem respects a choice made this visit even when storage is blocked", () => {
    assert.equal(shouldFollowSystem(null, true), false);
});

test("bootDocument survives a localStorage getter that throws", () => {
    const win = createWindow({ prefersDark: true });
    Object.defineProperty(win, "localStorage", {
        get() {
            throw new Error("storage blocked");
        },
    });

    assert.doesNotThrow(() => bootDocument(win));
    assert.equal(win.document.documentElement.dataset.theme, "dark");
});

test("the favicon uses the dark icon in dark mode and the original icon in light mode", () => {
    const lightHref = "/icon.svg?icon.abc123.svg";

    assert.equal(faviconHrefFor("dark", lightHref), darkFaviconHref);
    assert.equal(darkFaviconHref, "/icon-dark.svg");
    assert.equal(faviconHrefFor("light", lightHref), lightHref);
});

function createIconLink(href) {
    const attributes = new Map([["href", href]]);
    return {
        dataset: {},
        getAttribute: (name) => attributes.get(name) ?? null,
        setAttribute: (name, value) => attributes.set(name, value),
    };
}

test("syncFaviconLinks switches every icon link, including the copy Next adds after hydration", () => {
    const original = createIconLink("/icon.svg?icon.abc123.svg");
    const added = createIconLink("/icon.svg?icon.abc123.svg");

    syncFaviconLinks([original, added], "dark");
    assert.deepEqual([original, added].map((link) => link.getAttribute("href")), ["/icon-dark.svg", "/icon-dark.svg"]);

    syncFaviconLinks([original, added], "light");
    assert.deepEqual([original, added].map((link) => link.getAttribute("href")), ["/icon.svg?icon.abc123.svg", "/icon.svg?icon.abc123.svg"]);
});

test("bootDocument keeps the list on tiny screens, using the same query as the hill", () => {
    const tiny = { ...createWindow(), WebGL2RenderingContext: class {} };
    const matchMedia = tiny.matchMedia;
    tiny.matchMedia = (query) => (query === tinyScreenQuery ? { matches: true } : matchMedia(query));

    bootDocument(tiny);

    assert.equal(tiny.document.documentElement.dataset.scene, "tiny");
});

test("bootDocument turns the 3D hill on only when the browser has WebGL 2", () => {
    const plain = createWindow();
    const capable = { ...createWindow(), WebGL2RenderingContext: class {} };

    bootDocument(plain);
    bootDocument(capable);

    assert.equal(plain.document.documentElement.dataset.scene, undefined);
    assert.equal(capable.document.documentElement.dataset.scene, "on");
});
