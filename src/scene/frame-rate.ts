const slowestFrameMs = 30;
const fullRatio = 2;
const lightRatio = 1.25;

export function createSharpness() {
    let frames = 0;
    let spentMs = 0;
    let isLight = false;

    return {
        note(elapsedMs: number) {
            frames += 1;
            spentMs += elapsedMs;
        },
        finishGlide() {
            isLight ||= frames > 0 && spentMs / frames > slowestFrameMs;
            frames = 0;
            spentMs = 0;
        },
        ratioFor(screenRatio: number): number {
            return Math.min(screenRatio, isLight ? lightRatio : fullRatio);
        },
    };
}
