import { readdir, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { tinyScreenQuery } from "../src/lib/boot-script.ts";

const sceneMarker = "THREE.WebGLRenderer";

function roomForHillQuery() {
    const tooSmall = tinyScreenQuery.split(", ").map((query) => `(${query})`).join(" or ");
    return `not (${tooSmall})`;
}

function findScriptAddress(html) {
    const match = html.match(/<script src="(\/_next\/static\/[^"?]*\/)[^"/?]+\.js(\?[^"]*)?"/);
    return match && { folder: match[1], version: match[2] ?? "" };
}

async function findSceneChunks(directory, folder) {
    const chunks = join(directory, folder);
    const names = (await readdir(chunks)).filter((name) => name.endsWith(".js"));
    const contents = await Promise.all(names.map((name) => readFile(join(chunks, name), "utf8")));
    return names.filter((_, index) => contents[index].includes(sceneMarker));
}

export async function preloadScene(directory) {
    const address = findScriptAddress(await readFile(join(directory, "index.html"), "utf8"));

    if (!address) {
        return 0;
    }

    const chunks = await findSceneChunks(directory, address.folder);
    const links = chunks
        .map((name) => `<link rel="preload" as="script" fetchpriority="low" href="${address.folder}${name}${address.version}" media="${roomForHillQuery()}"/>`)
        .join("");
    const pages = (await readdir(directory)).filter((name) => name.endsWith(".html"));

    await Promise.all(pages.map(async (name) => {
        const path = join(directory, name);
        const html = await readFile(path, "utf8");
        await writeFile(path, html.replace("</head>", `${links}</head>`));
    }));

    return chunks.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const count = await preloadScene(resolve("out"));

    if (count === 1) {
        console.log("Added the 3D hill's preload link to every page.");
    } else {
        console.warn(`Expected one chunk with the 3D hill's code but found ${count}.`);
    }
}
