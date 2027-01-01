import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { loadBuiltStyles } from "./built-css.mjs";
import { assertDeclaration, readExport } from "./helpers.mjs";

test("the photos page is called Gallery in its heading and the navigation", async () => {
    const html = await readExport("photos.html");

    assert.match(html, /<h1>Gallery<\/h1>/);
    assert.match(html, /<title>Gallery \| Malcolm Shi<\/title>/);
    assert.match(html, /<a[^>]*href="\/photos"[^>]*>Gallery<\/a>/);
    assert.doesNotMatch(html.replace(/<[^>]+>/g, " "), /\bPhotos\b/);
});

test("the gallery is one Pinterest-style board fed by every processed photo", async () => {
    const html = await readExport("photos.html");
    const gallery = JSON.parse(await readFile(new URL("../../src/content/gallery.json", import.meta.url), "utf8"));
    assert.match(html, /class="introduction">Malcolm core! All shot by me\.</);
    assert.match(gallery.updated, /^\d{4}-\d{2}-\d{2}$/);
    const shown = new Date(gallery.updated).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    assert.match(html, new RegExp(`<h1>Gallery</h1><p class="page-meta">Updated <time dateTime="${gallery.updated}">${shown}</time></p><p class="introduction">`));
    assert.match(html, /class="photo-board"/);
    assert.doesNotMatch(html, /album-grid|class="gear"|coming soon/);

    const photos = gallery.photos;
    assert.ok(photos.length > 0);
    for (const photo of photos) {
        assert.match(photo.id, /^[a-z0-9-]+$/);
        assert.ok(photo.caption && !/[-_]/.test(photo.caption), photo.id);
        for (const width of [320, 640, 1280]) {
            const file = await readFile(new URL(`../../out/photos/board/${photo.id}-${width}.webp`, import.meta.url));
            assert.ok(!file.includes("EXIF") && !file.includes("Exif"), `${photo.id}-${width} still has metadata`);
        }
    }
    assert.ok(photos.some((photo) => photo.folder === "food"));
    assert.ok(photos.some((photo) => photo.folder === "places"));
});

test("the original photos never reach git", async () => {
    const ignore = await readFile(new URL("../../.gitignore", import.meta.url), "utf8");
    assert.match(ignore, /^photo-inbox\/$/m);
});

test("the board fades into a Show more button and the viewer can close", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-board[data-more]", "mask-image", /^linear-gradient\(/);
    assert.ok(styles.hasRule(".photo-board-more"));
    assert.ok(styles.hasRule(".photo-viewer::backdrop"));
    assertDeclaration(styles, ".photo-pin-caption", "opacity", "0");
});

test("the enlarged photo fades and sharpens in over its placeholder instead of popping", async () => {
    const styles = await loadBuiltStyles();
    assertDeclaration(styles, ".photo-viewer-frame img", "opacity", "0");
    assertDeclaration(styles, ".photo-viewer-frame img", "transition", "opacity 240ms var(--ease-out), filter 240ms var(--ease-out)");
    assertDeclaration(styles, ".photo-viewer-frame img[data-loaded]", "opacity", "1");
    assertDeclaration(styles, ".photo-viewer-frame", "aspect-ratio", "var(--photo-ratio)");
});
