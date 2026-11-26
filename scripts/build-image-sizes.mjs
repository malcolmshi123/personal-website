import { readdirSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

export const portrait = { source: "public/photos/portrait.webp", widths: [160, 320] };
export const projectWidths = [800];

export function sizedPath(source, width) {
    return source.replace(/\.webp$/, `-${width}.webp`);
}

export function projectSources(directory = "public/projects") {
    return readdirSync(directory)
        .filter((name) => /^[a-z-]+\.webp$/.test(name) && !/-\d+\.webp$/.test(name))
        .map((name) => path.join(directory, name).replaceAll("\\", "/"));
}

export async function writeSizes(source, widths) {
    for (const width of widths) {
        const output = sizedPath(source, width);
        await sharp(source).resize({ width, withoutEnlargement: true }).webp({ quality: 82 }).toFile(output);
        console.log(`Wrote ${output}.`);
    }
}

async function main() {
    await writeSizes(portrait.source, portrait.widths);
    for (const source of projectSources()) {
        await writeSizes(source, projectWidths);
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    await main();
}
