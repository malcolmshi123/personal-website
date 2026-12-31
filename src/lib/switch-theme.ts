import { currentTheme, nextTheme, readThemeFadeMs, saveThemeChoice, type Theme } from "@/lib/theme";

export const themeChangeEvent = "theme-toggle-change";

let themeSwitchTimer: number | undefined;

function markThemeSwitching(root: HTMLElement) {
    root.dataset.themeSwitching = "";
    window.clearTimeout(themeSwitchTimer);
    themeSwitchTimer = window.setTimeout(() => delete root.dataset.themeSwitching, readThemeFadeMs());
}

export function getLocalStorage(): Storage | null {
    try {
        return window.localStorage;
    } catch {
        return null;
    }
}

export function switchTheme() {
    const chosen = nextTheme(currentTheme());
    const root = document.documentElement;
    markThemeSwitching(root);
    root.dataset.theme = chosen;
    root.dataset.themeToggled = "true";

    const storage = getLocalStorage();
    if (storage) {
        saveThemeChoice(storage, chosen);
    }

    window.dispatchEvent(new CustomEvent<Theme>(themeChangeEvent, { detail: chosen }));
}
