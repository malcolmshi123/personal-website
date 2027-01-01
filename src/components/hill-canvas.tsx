"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import HillPhotos from "@/components/hill-photos";
import type { GalleryPhoto } from "@/content/photos";
import { siteNavigation } from "@/content/site";
import { tinyScreenQuery } from "@/lib/boot-script";
import { prefersReducedMotion } from "@/lib/reduced-motion";
import { bottomSheetQuery, bottomSheetTop, cameraMoveMs, fullSheetPath, sheetOpeningMs } from "@/lib/sheet";
import { switchTheme } from "@/lib/switch-theme";
import { currentTheme, readThemeFadeMs } from "@/lib/theme";
import type { HillScene, HoverTarget, OpenPage } from "@/scene/hill-scene";
import type { PageEdges } from "@/scene/view";

function findRestingCorner(selector: string): { right: number; bottom: number } {
    const element = document.querySelector<HTMLElement>(selector);
    let right = element?.offsetWidth ?? 0;
    let bottom = element?.offsetHeight ?? 0;

    for (let part: Element | null | undefined = element; part instanceof HTMLElement; part = part.offsetParent) {
        right += part.offsetLeft;
        bottom += part.offsetTop;
    }

    return { right, bottom };
}

function findPageEdges(screenHeight: number): PageEdges {
    const text = findRestingCorner(".home-description");
    return {
        header: document.querySelector(".wordmark")?.getBoundingClientRect().bottom ?? 0,
        textBottom: text.bottom,
        textRight: text.right,
        footer: document.querySelector(".site-footer-inner")?.getBoundingClientRect().top ?? screenHeight,
    };
}

function findOpenPage(pathname: string, width: number, height: number, top: number): OpenPage | null {
    if (pathname === "/") {
        return null;
    }

    const index = siteNavigation.findIndex((page) => page.href === pathname);

    if (pathname === fullSheetPath) {
        return { index, hillWindow: { left: 0, top, right: width, bottom: height } };
    }

    const isBottomSheet = window.matchMedia(bottomSheetQuery).matches;
    return {
        index,
        hillWindow: {
            left: 0,
            top,
            right: isBottomSheet ? width : width / 2,
            bottom: isBottomSheet ? height * bottomSheetTop : height,
        },
    };
}

const smallestPhotoButton = 24;
const galleryIndex = siteNavigation.findIndex((page) => page.href === fullSheetPath);

export default function HillCanvas() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const skyButtonRef = useRef<HTMLButtonElement>(null);
    const labelRefs = useRef<(HTMLAnchorElement | null)[]>([]);
    const photoRefs = useRef<(HTMLButtonElement | null)[]>([]);
    const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
    const sceneRef = useRef<HillScene | null>(null);
    const sizeObserverRef = useRef<ResizeObserver | null>(null);
    const fitSceneRef = useRef<((moveMs?: number) => void) | null>(null);
    const pathname = usePathname();
    const lastPathname = useRef(pathname);
    const isHome = pathname === "/";

    useEffect(() => {
        const canvas = canvasRef.current;
        const root = document.documentElement;

        if (!canvas || !root.dataset.scene) {
            return;
        }

        let started = false;
        let stopped = false;

        const sizeObserver = new ResizeObserver(() => {
            const isVisible = canvas.clientWidth > 0 && canvas.clientHeight > 0;
            sceneRef.current?.setHidden(!isVisible);

            if (isVisible && sceneRef.current) {
                fitScene();
            } else if (isVisible && !started) {
                started = true;
                start(canvas);
            }
        });
        const themeObserver = new MutationObserver(() => sceneRef.current?.setTheme(currentTheme(), readThemeFadeMs()));

        const tinyScreen = window.matchMedia(tinyScreenQuery);

        function followScreenSize() {
            root.dataset.scene = tinyScreen.matches ? "tiny" : "on";
        }

        const fitScene = (moveMs = 0) => {
            const { clientWidth: width, clientHeight: canvasHeight } = canvas;

            if (!sceneRef.current || width === 0 || canvasHeight === 0) {
                return;
            }

            const height = Number.parseFloat(getComputedStyle(canvas).minHeight) || canvasHeight;

            const edges = findPageEdges(height);
            const page = findOpenPage(lastPathname.current, width, height, edges.header);
            const { sky, objects, photos: photoSpots } = sceneRef.current.show({ width, height, canvasHeight }, edges, page, moveMs);
            skyButtonRef.current?.style.setProperty("left", `${sky.x}px`);
            skyButtonRef.current?.style.setProperty("top", `${sky.y}px`);
            skyButtonRef.current?.style.setProperty("width", `${sky.radius * 2}px`);

            objects.forEach((spot, index) => {
                const label = labelRefs.current[index];
                label?.style.setProperty("left", `${spot.x}px`);
                label?.style.setProperty("top", `${spot.y}px`);
                label?.style.setProperty("--object-width", `${spot.width}px`);
                label?.style.setProperty("--object-height", `${spot.height}px`);
            });

            const areTooSmall = photoSpots.some((spot) => spot.width < smallestPhotoButton);
            photoSpots.forEach((spot, index) => {
                const button = photoRefs.current[index];
                button?.toggleAttribute("hidden", areTooSmall);
                button?.style.setProperty("left", `${spot.x}px`);
                button?.style.setProperty("top", `${spot.y}px`);
                button?.style.setProperty("width", `${spot.width}px`);
                button?.style.setProperty("height", `${spot.height}px`);
                button?.style.setProperty("rotate", `${spot.angle}rad`);
            });
        };

        function stop() {
            stopped = true;
            tinyScreen.removeEventListener("change", followScreenSize);
            sizeObserver.disconnect();
            themeObserver.disconnect();
            sceneRef.current?.dispose();
            sceneRef.current = null;
            sizeObserverRef.current = null;
            fitSceneRef.current = null;
        }

        function showList() {
            stop();
            delete root.dataset.scene;
            root.style.removeProperty("--hill-sky");
        }

        async function start(target: HTMLCanvasElement) {
            try {
                const { createHillScene } = await import("@/scene/hill-scene");

                if (stopped) {
                    return;
                }

                sceneRef.current = createHillScene(target, {
                    theme: currentTheme(),
                    onFail: showList,
                    onSkyColor: (color) => root.style.setProperty("--hill-sky", color),
                });
                themeObserver.observe(root, { attributeFilter: ["data-theme"] });
                target.dataset.ready = "true";
                setPhotos(sceneRef.current.photos);

                sceneRef.current.setHidden(target.clientWidth === 0);
                fitScene();
            } catch {
                showList();
            }
        }

        tinyScreen.addEventListener("change", followScreenSize);
        followScreenSize();
        sizeObserver.observe(canvas);
        sizeObserverRef.current = sizeObserver;
        fitSceneRef.current = fitScene;

        return stop;
    }, []);

    useLayoutEffect(() => fitSceneRef.current?.(), [photos]);

    useLayoutEffect(() => {
        const previous = lastPathname.current;
        lastPathname.current = pathname;

        if (previous === pathname) {
            return;
        }

        fitSceneRef.current?.(prefersReducedMotion() ? 0 : cameraMoveMs);

        if (isHome) {
            const index = siteNavigation.findIndex((page) => page.href === previous);
            labelRefs.current[index]?.focus({ preventScroll: true });
        } else if (previous === "/") {
            document.getElementById("main-content")?.focus({ preventScroll: true });
        } else {
            return;
        }

        const closing = previous === fullSheetPath ? "closing-full" : "closing";
        document.documentElement.dataset.sheet = isHome ? closing : "opening";
        const timer = window.setTimeout(() => delete document.documentElement.dataset.sheet, isHome ? cameraMoveMs : sheetOpeningMs);
        return () => {
            window.clearTimeout(timer);
            delete document.documentElement.dataset.sheet;
        };
    }, [pathname, isHome]);

    useEffect(() => {
        const description = document.querySelector(".home-description");

        if (!isHome || !description) {
            return;
        }

        const sizeObserver = sizeObserverRef.current;
        sizeObserver?.observe(description);
        return () => sizeObserver?.unobserve(description);
    }, [isHome]);

    function grow(target: HoverTarget, hovered: boolean) {
        if (!prefersReducedMotion()) {
            sceneRef.current?.setHover(target, hovered);
        }
    }

    function growPhoto(index: number, hovered: boolean) {
        grow(galleryIndex, hovered);
        grow(`photo ${index}`, hovered);
    }

    function hover(event: PointerEvent, target: HoverTarget, hovered: boolean) {
        if (event.pointerType === "mouse") {
            grow(target, hovered);
        }
    }

    return (
        <>
            <canvas ref={canvasRef} className="hill-canvas" aria-hidden="true" />
            {isHome && (
                <>
                    <nav className="hill-labels" aria-label="Around the site">
                        {siteNavigation.map((page, index) => (
                            <Link
                                key={page.href}
                                ref={(link) => {
                                    labelRefs.current[index] = link;
                                }}
                                className="hill-label"
                                href={page.href}
                                onPointerEnter={(event) => hover(event, index, true)}
                                onPointerLeave={(event) => hover(event, index, false)}
                                onFocus={(event) => event.currentTarget.matches(":focus-visible") && grow(index, true)}
                                onBlur={() => grow(index, false)}
                            >
                                {page.label}
                            </Link>
                        ))}
                    </nav>
                    <HillPhotos
                        photos={photos}
                        sceneRef={sceneRef}
                        buttonRefs={photoRefs}
                        onHover={(event, index, hovered) => event.pointerType === "mouse" && growPhoto(index, hovered)}
                        onGrow={growPhoto}
                    />
                    <button
                        ref={skyButtonRef}
                        className="sky-button"
                        type="button"
                        aria-label="Switch theme"
                        onClick={switchTheme}
                        onMouseDown={(event) => event.preventDefault()}
                        onPointerEnter={(event) => hover(event, "sky", true)}
                        onPointerLeave={(event) => hover(event, "sky", false)}
                    />
                </>
            )}
        </>
    );
}
