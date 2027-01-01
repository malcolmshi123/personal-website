import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { preloadScene } from "../scripts/preload-scene.mjs";
import { tinyScreenQuery } from "../src/lib/boot-script.ts";

const localFolder = "/_next/static/chunks/";
const sceneCode = 'warn("THREE.WebGLRenderer: lost")';

async function createExport(t, chunks, folder = localFolder, version = "") {
    const directory = await mkdtemp(join(tmpdir(), "website-export-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    await mkdir(join(directory, folder), { recursive: true });
    await writeFile(join(directory, "index.html"), `<head><script src="${folder}page.js${version}" async=""></script></head>`);

    for (const [name, code] of Object.entries(chunks)) {
        await writeFile(join(directory, folder, name), code);
    }

    return directory;
}

function readPage(directory) {
    return readFile(join(directory, "index.html"), "utf8");
}

test("links the chunk with the 3D code before the end of the head, and no other chunk", async (t) => {
    const directory = await createExport(t, { "page.js": "menu()", "scene.js": sceneCode });

    assert.equal(await preloadScene(directory), 1);
    const html = await readPage(directory);
    assert.equal(html.match(/<link rel="preload"/g).length, 1);
    assert.match(html, /<link rel="preload"[^>]*href="\/_next\/static\/chunks\/scene\.js"[^>]*\/><\/head>/);

    assert.ok(html.includes('media="not ('));
    for (const query of tinyScreenQuery.split(", ")) {
        assert.ok(html.includes(query), query);
    }
});

test("follows the page's own scripts to the folder and version Vercel's builds use", async (t) => {
    const folder = "/_next/static/immutable/chunks/";
    const immutable = await createExport(t, { "page.js": "menu()", "scene.js": sceneCode }, folder);
    const versioned = await createExport(t, { "page.js": "menu()", "scene.js": sceneCode }, localFolder, "?dpl=dpl_1");

    assert.equal(await preloadScene(immutable), 1);
    assert.ok((await readPage(immutable)).includes(`href="${folder}scene.js"`));
    assert.equal(await preloadScene(versioned), 1);
    assert.ok((await readPage(versioned)).includes(`href="${localFolder}scene.js?dpl=dpl_1"`));
});

test("leaves pages alone when it can't find the 3D code", async (t) => {
    const directory = await createExport(t, { "page.js": "menu()" });
    const before = await readPage(directory);

    assert.equal(await preloadScene(directory), 0);
    assert.equal(await readPage(directory), before);
});
