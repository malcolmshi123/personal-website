import { Box3, MathUtils, PerspectiveCamera, Vector3 } from "three";

export type Pose = {
    position: Vector3;
    target: Vector3;
    picture: { left: number; top: number; width: number; height: number };
    sunOpacity: number;
};

export type HillWindow = { left: number; top: number; right: number; bottom: number };

export const fieldOfView = 38;
const fill = { across: 0.66, down: 0.56 };
const rise = 0.3;

export function createCamera(): PerspectiveCamera {
    return new PerspectiveCamera(fieldOfView, 1, 0.1, 80);
}

export function applyPose(camera: PerspectiveCamera, pose: Pose, width: number, height: number) {
    const { left, top, width: pictureWidth, height: pictureHeight } = pose.picture;
    camera.aspect = pictureWidth / pictureHeight;
    camera.position.copy(pose.position);
    camera.lookAt(pose.target);
    camera.setViewOffset(pictureWidth, pictureHeight, -left, -top, width, height);
    camera.updateMatrixWorld();
}

export function mixPoses(from: Pose, to: Pose, amount: number): Pose {
    const mix = (key: keyof Pose["picture"]) => MathUtils.lerp(from.picture[key], to.picture[key], amount);
    return {
        position: from.position.clone().lerp(to.position, amount),
        target: from.target.clone().lerp(to.target, amount),
        picture: { left: mix("left"), top: mix("top"), width: mix("width"), height: mix("height") },
        sunOpacity: MathUtils.lerp(from.sunOpacity, to.sunOpacity, amount),
    };
}

export function poseForObject(bounds: Box3, hillWindow: HillWindow): Pose {
    const size = bounds.getSize(new Vector3());
    const target = bounds.getCenter(new Vector3());
    const width = hillWindow.right - hillWindow.left;
    const height = hillWindow.bottom - hillWindow.top;
    const visibleHeight = Math.max(size.y / fill.down, size.x / fill.across / (width / height));
    const distance = visibleHeight / 2 / Math.tan(MathUtils.degToRad(fieldOfView / 2)) + size.z / 2;

    return {
        position: target.clone().add(new Vector3(0, distance * rise, distance)),
        target,
        picture: { left: hillWindow.left, top: hillWindow.top, width, height },
        sunOpacity: 1,
    };
}
