import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { preloadScene } from "../scripts/preload-scene.mjs";
import { tinyScreenQuery } from "../src/lib/boot-script.ts";

async function createExport(t, chunks) {
    const directory = await mkdtemp(join(tmpdir(), "website-export-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const chunkDirectory = join(directory, "_next", "static", "chunks");
    await mkdir(chunkDirectory, { recursive: true });
    await writeFile(join(directory, "index.html"), "<head><title>Home</title></head><body></body>");

    for (const [name, code] of Object.entries(chunks)) {
        await writeFile(join(chunkDirectory, name), code);
    }

    return directory;
}

test("links the chunk with the 3D code before the end of the head, and no other chunk", async (t) => {
    const directory = await createExport(t, { "page.js": "menu()", "scene.js": 'warn("THREE.WebGLRenderer: lost")' });

    assert.equal(await preloadScene(directory), 1);
    const html = await readFile(join(directory, "index.html"), "utf8");
    assert.match(html, /<\/title><link rel="preload"[^>]*href="\/_next\/static\/chunks\/scene\.js"[^>]*\/><\/head>/);
    assert.ok(!html.includes("page.js"));

    for (const query of tinyScreenQuery.split(", ")) {
        assert.ok(html.includes(query), query);
    }
});

test("leaves pages alone when it can't find the 3D code", async (t) => {
    const directory = await createExport(t, { "page.js": "menu()" });

    assert.equal(await preloadScene(directory), 0);
    assert.equal(await readFile(join(directory, "index.html"), "utf8"), "<head><title>Home</title></head><body></body>");
});
