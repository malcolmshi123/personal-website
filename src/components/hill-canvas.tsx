"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { switchTheme } from "@/lib/switch-theme";
import { currentTheme, readThemeFadeMs } from "@/lib/theme";
import type { HillScene } from "@/scene/hill-scene";

export default function HillCanvas() {
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const skyButtonRef = useRef<HTMLButtonElement>(null);
    const sceneRef = useRef<HillScene | null>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const skyButton = skyButtonRef.current;
        const root = document.documentElement;

        if (!canvas || !skyButton || root.dataset.scene !== "on") {
            return;
        }

        let stopped = false;

        function fitScene(scene: HillScene, target: HTMLCanvasElement, button: HTMLButtonElement) {
            if (target.clientWidth === 0 || target.clientHeight === 0) {
                return;
            }

            const spot = scene.resize(target.clientWidth, target.clientHeight);
            button.style.left = `${spot.x}px`;
            button.style.top = `${spot.y}px`;
            button.style.width = `${spot.radius * 2}px`;
        }

        const sizeObserver = new ResizeObserver(() => {
            if (sceneRef.current) {
                fitScene(sceneRef.current, canvas, skyButton);
            }
        });
        const themeObserver = new MutationObserver(() => sceneRef.current?.setTheme(currentTheme(), readThemeFadeMs()));

        function stop() {
            stopped = true;
            sizeObserver.disconnect();
            themeObserver.disconnect();
            sceneRef.current?.dispose();
            sceneRef.current = null;
        }

        function showList() {
            stop();
            delete root.dataset.scene;
        }

        async function start(target: HTMLCanvasElement, button: HTMLButtonElement) {
            try {
                const { createHillScene } = await import("@/scene/hill-scene");

                if (stopped) {
                    return;
                }

                sceneRef.current = createHillScene(target, currentTheme(), showList);
                fitScene(sceneRef.current, target, button);
                sizeObserver.observe(target);
                themeObserver.observe(root, { attributeFilter: ["data-theme"] });
                target.dataset.ready = "true";
            } catch {
                showList();
            }
        }

        canvas.addEventListener("webglcontextlost", showList);
        start(canvas, skyButton);

        return () => {
            canvas.removeEventListener("webglcontextlost", showList);
            stop();
        };
    }, []);

    function hoverSky(event: PointerEvent, hovered: boolean) {
        if (event.pointerType === "mouse" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
            sceneRef.current?.setSkyHover(hovered);
        }
    }

    return (
        <>
            <canvas ref={canvasRef} className="hill-canvas" aria-hidden="true" />
            <button
                ref={skyButtonRef}
                className="sky-button"
                type="button"
                tabIndex={-1}
                aria-hidden="true"
                onClick={switchTheme}
                onMouseDown={(event) => event.preventDefault()}
                onPointerEnter={(event) => hoverSky(event, true)}
                onPointerLeave={(event) => hoverSky(event, false)}
            />
        </>
    );
}
