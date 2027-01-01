"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type PointerEvent } from "react";
import { siteNavigation } from "@/content/site";
import { tinyScreenQuery } from "@/lib/boot-script";
import { switchTheme } from "@/lib/switch-theme";
import { currentTheme, readThemeFadeMs } from "@/lib/theme";
import type { HillScene, HoverTarget } from "@/scene/hill-scene";
import type { PageEdges } from "@/scene/view";

function findPageEdges(screenHeight: number): PageEdges {
    const text = document.querySelector(".home-description")?.getBoundingClientRect();
    return {
        header: document.querySelector(".wordmark")?.getBoundingClientRect().bottom ?? 0,
        textBottom: text?.bottom ?? 0,
        textRight: text?.right ?? 0,
        footer: document.querySelector(".site-footer-inner")?.getBoundingClientRect().top ?? screenHeight,
    };
}

export default function HillCanvas() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const skyButtonRef = useRef<HTMLButtonElement>(null);
    const labelRefs = useRef<(HTMLAnchorElement | null)[]>([]);
    const sceneRef = useRef<HillScene | null>(null);
    const sizeObserverRef = useRef<ResizeObserver | null>(null);

    const isHome = usePathname() === "/";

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
                fitScene(sceneRef.current, canvas);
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

        function fitScene(scene: HillScene, target: HTMLCanvasElement) {
            const { sky, objects } = scene.resize(target.clientWidth, target.clientHeight, findPageEdges(target.clientHeight));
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
        }

        function stop() {
            stopped = true;
            tinyScreen.removeEventListener("change", followScreenSize);
            sizeObserver.disconnect();
            themeObserver.disconnect();
            sceneRef.current?.dispose();
            sceneRef.current = null;
            sizeObserverRef.current = null;
        }

        function showList() {
            stop();
            delete root.dataset.scene;
        }

        async function start(target: HTMLCanvasElement) {
            try {
                const { createHillScene } = await import("@/scene/hill-scene");

                if (stopped) {
                    return;
                }

                sceneRef.current = createHillScene(target, { theme: currentTheme(), onFail: showList });
                themeObserver.observe(root, { attributeFilter: ["data-theme"] });
                target.dataset.ready = "true";

                const isVisible = target.clientWidth > 0;
                sceneRef.current.setHidden(!isVisible);
                if (isVisible) {
                    fitScene(sceneRef.current, target);
                }
            } catch {
                showList();
            }
        }

        canvas.addEventListener("webglcontextlost", showList);
        tinyScreen.addEventListener("change", followScreenSize);
        followScreenSize();
        sizeObserver.observe(canvas);
        sizeObserverRef.current = sizeObserver;

        return () => {
            canvas.removeEventListener("webglcontextlost", showList);
            stop();
        };
    }, []);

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
        if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            sceneRef.current?.setHover(target, hovered);
        }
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
                    <button
                        ref={skyButtonRef}
                        className="sky-button"
                        type="button"
                        tabIndex={-1}
                        aria-hidden="true"
                        onClick={switchTheme}
                        onMouseDown={(event) => event.preventDefault()}
                        onPointerEnter={(event) => hover(event, "sky", true)}
                        onPointerLeave={(event) => hover(event, "sky", false)}
                    />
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
                </>
            )}
        </>
    );
}
