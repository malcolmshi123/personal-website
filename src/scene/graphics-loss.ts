export const graphicsWaitMs = 4000;

export type GraphicsLossOptions = {
    onRestore: () => void;
    onGiveUp: () => void;
};

export function watchGraphicsLoss(canvas: EventTarget, page: Document, { onRestore, onGiveUp }: GraphicsLossOptions): () => void {
    let isLost = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function wait() {
        clearTimeout(timer);

        if (isLost && !page.hidden) {
            timer = setTimeout(onGiveUp, graphicsWaitMs);
        }
    }

    function handleLoss() {
        isLost = true;
        wait();
    }

    function handleRestore() {
        isLost = false;
        clearTimeout(timer);
        onRestore();
    }

    canvas.addEventListener("webglcontextlost", handleLoss);
    canvas.addEventListener("webglcontextrestored", handleRestore);
    page.addEventListener("visibilitychange", wait);

    return () => {
        clearTimeout(timer);
        canvas.removeEventListener("webglcontextlost", handleLoss);
        canvas.removeEventListener("webglcontextrestored", handleRestore);
        page.removeEventListener("visibilitychange", wait);
    };
}
