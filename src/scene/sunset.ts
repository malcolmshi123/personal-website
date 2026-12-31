const travel = 7.5;

export function sunRise(nightAmount: number): number {
    return -travel * Math.min(1, nightAmount * 1.7);
}

export function moonRise(nightAmount: number): number {
    return -travel * (1 - Math.max(0, nightAmount * 2 - 1));
}

export type Light = {
    source: "sun" | "moon";
    height: number;
    strength: number;
};

export function lightAt(nightAmount: number, skyHeight: number): Light {
    const source = nightAmount < 0.55 ? "sun" : "moon";
    const height = skyHeight + (source === "sun" ? sunRise(nightAmount) : moonRise(nightAmount));
    return { source, height, strength: Math.min(1, Math.max(0, (height + 0.2) / 2.2)) };
}
