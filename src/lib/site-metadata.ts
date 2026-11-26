import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";

export const siteUrl = new URL("https://malcolmshi.ca");
export const siteDescription = "A bit about my faith, my work, and the things I enjoy.";

// Apps like Discord keep a saved copy of a preview image under its address, so a fingerprint of the card's contents
// goes in the address: a new card gets a new address, and every app fetches it fresh. Runs at build time.
const socialCardVersion = createHash("sha256")
    .update(readFileSync(path.join(process.cwd(), "public/social-card.png")))
    .digest("hex")
    .slice(0, 10);

export function createPageMetadata(title: string, description: string, path: string): Metadata {
    const sharingTitle = path === "/" ? title : `${title} | Malcolm Shi`;
    const image = {
        url: `/social-card.png?v=${socialCardVersion}`,
        width: 1200,
        height: 630,
        alt: "Malcolm Shi and malcolmshi.ca beside his portrait.",
    };

    return {
        title,
        description,
        alternates: { canonical: path },
        openGraph: {
            type: "website",
            siteName: "Malcolm Shi",
            title: sharingTitle,
            description,
            url: path,
            images: [image],
        },
        twitter: {
            card: "summary_large_image",
            title: sharingTitle,
            description,
            images: [image],
        },
    };
}
