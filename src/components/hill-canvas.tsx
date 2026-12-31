"use client";

import { useEffect, useRef } from "react";
import { currentTheme, themeFadeMs } from "@/lib/theme";
import type { HillScene } from "@/scene/hill-scene";

export default function HillCanvas() {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        const root = document.documentElement;

        if (!canvas || root.dataset.scene !== "on") {
            return;
        }

        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
        let scene: HillScene | null = null;
        let stopped = false;

        const sizeObserver = new ResizeObserver(() => {
            if (canvas.clientWidth > 0 && canvas.clientHeight > 0) {
                scene?.resize(canvas.clientWidth, canvas.clientHeight);
            }
        });
        const themeObserver = new MutationObserver(() => scene?.setTheme(currentTheme(), reducedMotion.matches ? 0 : themeFadeMs));

        function stop() {
            stopped = true;
            sizeObserver.disconnect();
            themeObserver.disconnect();
            scene?.dispose();
            scene = null;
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

                scene = createHillScene(target, currentTheme());
                scene.resize(target.clientWidth, target.clientHeight);
                sizeObserver.observe(target);
                themeObserver.observe(root, { attributeFilter: ["data-theme"] });
                target.dataset.ready = "true";
            } catch {
                showList();
            }
        }

        canvas.addEventListener("webglcontextlost", showList);
        start(canvas);

        return () => {
            canvas.removeEventListener("webglcontextlost", showList);
            stop();
        };
    }, []);

    return <canvas ref={canvasRef} className="hill-canvas" aria-hidden="true" />;
}
