export function sunDrop(nightAmount: number): number {
    return Math.min(1, nightAmount * 1.7);
}

export function moonDrop(nightAmount: number): number {
    return 1 - Math.max(0, nightAmount * 2 - 1);
}

export type Light = {
    source: "sun" | "moon";
    height: number;
    strength: number;
};

const lightTravel = 7.5;

export function lightAt(nightAmount: number, skyHeight: number): Light {
    const source = nightAmount < 0.55 ? "sun" : "moon";
    const height = skyHeight - lightTravel * (source === "sun" ? sunDrop(nightAmount) : moonDrop(nightAmount));
    return { source, height, strength: Math.min(1, Math.max(0, (height + 0.2) / 2.2)) };
}
