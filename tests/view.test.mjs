import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { Vector3 } from "three";

registerHooks({
    resolve: (name, context, next) => next(/^\.\/[\w-]+$/.test(name) ? `${name}.ts` : name, context),
});
const { layoutFor } = await import("../src/scene/hill.ts");
const { applyPose, createCamera } = await import("../src/scene/pose.ts");
const { placeSun, poseForHill, toScreen } = await import("../src/scene/view.ts");

const edges = { header: 100, textBottom: 250, textRight: 300, footer: 740 };

test("shadows fall straight away from where the sun is drawn, on every kind of screen", () => {
    for (const [width, height] of [[1440, 810], [1024, 768], [1920, 1080], [390, 740], [360, 640], [844, 390], [768, 1024]]) {
        const layout = layoutFor(width, height);
        const camera = createCamera();
        applyPose(camera, poseForHill(layout, width, height, { ...edges, footer: height - 70 }), width, height);
        const sun = placeSun(camera, layout, width, height);
        const underSun = toScreen(camera, new Vector3(sun.position[0], 0, sun.position[2]), width, height);

        const reach = (camera.position.z - sun.position[2]) / -sun.light.z;
        const followed = new Vector3(camera.position.x + sun.light.x * reach, 0, camera.position.z + sun.light.z * reach);
        const end = toScreen(camera, followed, width, height);
        assert.ok(Math.abs(end.x - underSun.x) < 1, `${width}x${height} is off by ${Math.round(end.x - underSun.x)}px`);
        assert.ok(Math.abs(Math.hypot(sun.light.x, sun.light.z) - layout.light.distance) < 1e-6);
    }
});
