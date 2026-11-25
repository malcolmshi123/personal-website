export function thunderstoreKey(href: string): string {
    return new URL(href).pathname.split("/").filter(Boolean).slice(-2).join("/");
}

export function metricsUrl(key: string): string {
    return `https://thunderstore.io/api/v1/package-metrics/${key}/`;
}

export function liveDownloadsPath(thunderstoreHref: string): string {
    return `/api/thunderstore?package=${thunderstoreKey(thunderstoreHref)}`;
}

export function newerDownloads(current: number, response: unknown): number {
    const downloads = (response as { downloads?: unknown } | null)?.downloads;
    return Number.isInteger(downloads) && (downloads as number) > current ? (downloads as number) : current;
}
