type BootStorage = {
    getItem(key: string): string | null;
};

type BootSessionStorage = BootStorage & {
    setItem(key: string, value: string): void;
};

export type BootWindow = {
    localStorage: BootStorage;
    sessionStorage: BootSessionStorage;
    location: { pathname: string };
    WebGL2RenderingContext?: unknown;
    matchMedia(query: string): { matches: boolean };
    document: { documentElement: { dataset: Record<string, string | undefined> } };
};

export const tinyScreenQuery = "(max-width: 340px), (max-height: 340px), (orientation: portrait) and (max-height: 600px)";

export function bootDocument(win: BootWindow): void {
    const dataset = win.document.documentElement.dataset;

    function read(storage: () => BootStorage, key: string): string | null {
        try {
            return storage().getItem(key);
        } catch {
            return null;
        }
    }

    const stored = read(() => win.localStorage, "theme");
    const prefersDark = win.matchMedia("(prefers-color-scheme: dark)").matches;
    dataset.theme = stored === "light" || stored === "dark" ? stored : prefersDark ? "dark" : "light";

    if (read(() => win.localStorage, "theme-toggled") === "true") {
        dataset.themeToggled = "true";
    }

    if (win.WebGL2RenderingContext) {
        const isTiny = win.matchMedia("(max-width: 340px), (max-height: 340px), (orientation: portrait) and (max-height: 600px)").matches;
        dataset.scene = isTiny ? "tiny" : "on";
    }

    if (win.location.pathname === "/" && !win.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        try {
            if (win.sessionStorage.getItem("intro-seen") === null) {
                win.sessionStorage.setItem("intro-seen", "true");
                dataset.intro = "play";
            }
        } catch {
        }
    }
}

export const bootScript = `(${bootDocument.toString()})(window)`;
