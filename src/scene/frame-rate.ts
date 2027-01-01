const slowestFrameMs = 30;
const pausedMs = 500;
const fullRatio = { still: 3, moving: 2 };
const lightRatio = { still: 2, moving: 1.25 };

export function createSharpness() {
    let frames = 0;
    let spentMs = 0;
    let isLight = false;

    return {
        note(elapsedMs: number) {
            if (elapsedMs < pausedMs) {
                frames += 1;
                spentMs += elapsedMs;
            }
        },
        finishGlide() {
            isLight ||= frames > 0 && spentMs / frames > slowestFrameMs;
            frames = 0;
            spentMs = 0;
        },
        ratioFor(screenRatio: number, isStill: boolean): number {
            const ratio = isLight ? lightRatio : fullRatio;
            return Math.min(screenRatio, isStill ? ratio.still : ratio.moving);
        },
    };
}
