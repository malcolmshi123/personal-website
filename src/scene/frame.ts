export type Frame = { scale: number; offsetX: number; offsetY: number };
type Box = { left: number; right: number; top: number; bottom: number };

export function fitFrame(scene: Box, room: Box, screenWidth: number): Frame {
    const scale = Math.min(1, (room.bottom - room.top) / (scene.bottom - scene.top), (room.right - room.left) / (scene.right - scene.left));
    const top = Math.max(room.top, scene.top * scale);
    const centered = (scale * screenWidth - room.left - room.right) / 2;
    const leftLimit = scene.left * scale - room.left;
    const rightLimit = scene.right * scale - room.right;
    return {
        scale,
        offsetX: Math.max(rightLimit, Math.min(leftLimit, centered)),
        offsetY: scene.top * scale - top,
    };
}
