export function thunderstoreHrefs(projectsSource) {
    return [...projectsSource.matchAll(/thunderstoreHref:\s*"([^"]+)"/g)].map((match) => match[1]);
}

export function thunderstoreKey(href) {
    return new URL(href).pathname.split("/").filter(Boolean).slice(-2).join("/");
}

export function metricsUrl(key) {
    return `https://thunderstore.io/api/v1/package-metrics/${key}/`;
}

export async function loadDownloads({ hrefs, fetchJson, fallback }) {
    const downloads = {};

    for (const href of hrefs) {
        let count = null;
        try {
            const metrics = await fetchJson(metricsUrl(thunderstoreKey(href)));
            count = Number.isInteger(metrics?.downloads) ? metrics.downloads : null;
        } catch {
            count = null;
        }

        count ??= fallback[href] ?? null;
        if (count !== null) {
            downloads[href] = count;
        }
    }

    return downloads;
}
