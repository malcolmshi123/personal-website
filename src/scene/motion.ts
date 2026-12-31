export function moveToward(value: number, target: number, elapsedMs: number, durationMs: number): number {
    const step = durationMs === 0 ? 1 : Math.max(0, elapsedMs) / durationMs;
    return target > value ? Math.min(target, value + step) : Math.max(target, value - step);
}

export function easeOut(amount: number): number {
    return 1 - (1 - amount) ** 3;
}
