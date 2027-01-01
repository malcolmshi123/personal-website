import { Vector3, type Camera, type PerspectiveCamera } from "three";
import { fitFrame } from "./frame";
import { groundFarEdge, hillHeight, type HillLayout, type Point3 } from "./hill";
import { applyPose, createCamera, type HillWindow, type Pose } from "./pose";

export type PageEdges = { header: number; textBottom: number; textRight: number; footer: number };

export type SunPlace = { position: Point3; scale: number; travel: number; light: { x: number; z: number } };

export const sunRadius = 0.85;
const sunDistance = -12.5;
const crossHeight = 2.2;
export const labelGap = 0.02;
const labelHeight = 50;
const halfLabelWidth = 60;
const gap = 14;

export function toScreen(camera: Camera, point: Vector3, width: number, height: number) {
    const projected = point.clone().project(camera);
    return { x: (projected.x + 1) / 2 * width, y: (1 - projected.y) / 2 * height };
}

function labelAnchor(layout: HillLayout, [x, z]: readonly [number, number]): Vector3 {
    return new Vector3(x, hillHeight(layout, x, z) - 0.11, z + 0.35);
}

export function poseForHill(layout: HillLayout, width: number, height: number, edges: PageEdges, hillWindow?: HillWindow): Pose {
    const view = layout.cameraFor(width / height);
    const position = new Vector3(...view.position);
    const target = new Vector3(...view.target);
    const camera = createCamera();
    applyPose(camera, { position, target, picture: { left: 0, top: 0, width, height }, sunOpacity: 1 }, width, height);

    const [peakX, peakZ] = layout.sites[0];
    const crossTop = new Vector3(peakX, hillHeight(layout, peakX, peakZ) + crossHeight, peakZ);
    const labels = layout.sites.map((site) => toScreen(camera, labelAnchor(layout, site), width, height));
    const scene = {
        left: Math.min(...labels.map((label) => label.x)) - halfLabelWidth,
        right: Math.max(...labels.map((label) => label.x)) + halfLabelWidth,
        top: toScreen(camera, crossTop, width, height).y,
        bottom: Math.max(...labels.map((label) => label.y)) + labelGap * height + labelHeight,
    };
    const room = hillWindow ?? {
        left: layout.textSide === "left" ? edges.textRight + gap : 0,
        right: width,
        top: (layout.textSide === "above" ? edges.textBottom : edges.header) + gap,
        bottom: edges.footer,
    };
    const frame = fitFrame(scene, room, width);

    return {
        position,
        target,
        picture: { left: -frame.offsetX, top: -frame.offsetY, width: width * frame.scale, height: height * frame.scale },
        sunOpacity: 1,
    };
}

function lightToward(position: Vector3, camera: PerspectiveCamera, layout: HillLayout): { x: number; z: number } {
    const toward = position.clone().sub(camera.position).setY(0).setLength(layout.light.distance);
    return { x: toward.x, z: toward.z };
}

export function placeSun(camera: PerspectiveCamera, layout: HillLayout, width: number, height: number): SunPlace {
    const spot = layout.sunSpot?.(width, height);

    if (!spot) {
        return { ...layout.sun, light: lightToward(new Vector3(...layout.sun.position), camera, layout) };
    }

    const direction = new Vector3(spot.x / width * 2 - 1, 1 - spot.y / height * 2, 0.5).unproject(camera).sub(camera.position);
    const position = direction.multiplyScalar((sunDistance - camera.position.z) / direction.z).add(camera.position);
    const pixelsPerUnit = toScreen(camera, position, width, height).y - toScreen(camera, position.clone().add(new Vector3(0, 1, 0)), width, height).y;
    const horizon = toScreen(camera, new Vector3(position.x, 0, groundFarEdge), width, height).y;
    const drop = (horizon - spot.y + spot.radius) / pixelsPerUnit;

    return {
        position: [position.x, position.y, position.z],
        scale: spot.radius / pixelsPerUnit / sunRadius,
        travel: drop * 1.35,
        light: lightToward(position, camera, layout),
    };
}
