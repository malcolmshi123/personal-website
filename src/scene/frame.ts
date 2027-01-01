export type Frame = { scale: number; offsetX: number; offsetY: number };
type Room = { width: number; top: number; bottom: number };
type Span = { top: number; bottom: number };

export function fitFrame(scene: Span, room: Room): Frame {
    const scale = Math.min(1, (room.bottom - room.top) / (scene.bottom - scene.top));
    const top = Math.max(room.top, scene.top * scale);
    return {
        scale,
        offsetX: (scale - 1) * room.width / 2,
        offsetY: scene.top * scale - top,
    };
}
