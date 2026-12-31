export type Theme = "light" | "dark";

export function cssTimeToMs(value: string): number {
    const time = Number.parseFloat(value);
    return /^\s*[\d.]+ms/.test(value) ? time : time * 1000;
}

export function readThemeFadeMs(): number {
    return cssTimeToMs(getComputedStyle(document.documentElement).getPropertyValue("--theme-fade"));
}

export function currentTheme(): Theme {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export const themeStorageKey = "theme";
export const toggleSeenKey = "theme-toggled";
export const darkFaviconHref = "/icon-dark.svg";

export function resolveTheme(stored: string | null, prefersDark: boolean): Theme {
    if (stored === "light" || stored === "dark") {
        return stored;
    }

    return prefersDark ? "dark" : "light";
}

export function nextTheme(current: Theme): Theme {
    return current === "dark" ? "light" : "dark";
}

type ThemeStorage = {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
};

export function readStoredTheme(storage: ThemeStorage): Theme | null {
    try {
        const stored = storage.getItem(themeStorageKey);
        return stored === "light" || stored === "dark" ? stored : null;
    } catch {
        return null;
    }
}

export function saveThemeChoice(storage: ThemeStorage, theme: Theme): void {
    try {
        storage.setItem(themeStorageKey, theme);
        storage.setItem(toggleSeenKey, "true");
    } catch {
    }
}

export function shouldFollowSystem(stored: Theme | null, toggledThisVisit: boolean): boolean {
    return stored === null && !toggledThisVisit;
}

export function faviconHrefFor(theme: Theme, lightHref: string): string {
    return theme === "dark" ? darkFaviconHref : lightHref;
}

type IconLink = {
    dataset: { lightHref?: string };
    getAttribute(name: string): string | null;
    setAttribute(name: string, value: string): void;
};

export function syncFaviconLinks(links: Iterable<IconLink>, theme: Theme): void {
    for (const link of links) {
        link.dataset.lightHref ??= link.getAttribute("href") ?? "";
        link.setAttribute("href", faviconHrefFor(theme, link.dataset.lightHref));
    }
}
