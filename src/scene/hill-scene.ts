import {
    Color,
    DirectionalLight,
    HemisphereLight,
    LinearSRGBColorSpace,
    MathUtils,
    Mesh,
    MeshLambertMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    Vector3,
    WebGLRenderer,
} from "three";
import type { Theme } from "@/lib/theme";
import { groundFarEdge, hillHeight, layoutFor, type HillLayout } from "./hill";
import { easeOut, moveToward } from "./motion";
import { day, night } from "./palette";
import { createSky, sunRadius } from "./sky";
import { lightAt } from "./sunset";
import { createTrees } from "./trees";

export type SkySpot = { x: number; y: number; radius: number };

export type HillScene = {
    setTheme(theme: Theme, fadeMs: number): void;
    setSkyHover(hovered: boolean): void;
    resize(width: number, height: number): SkySpot;
    dispose(): void;
};

const fullLight = Math.PI;
const lightDistance = 14;
const hoverMs = 200;
const hoverGrowth = 0.12;
const dayLight = { sunStrength: 0.55, skyStrength: 0.8, slopeShade: 0.105, shadowShade: 0.055 };
const nightLight = { sunStrength: 0.34, skyStrength: 0.92, slopeShade: 0.36, shadowShade: 0.09 };

const grassShading = `
    float facing = clamp(dot(normal, directionalLights[0].direction) / sunHeight, 0.0, 1.6);
    vec3 outgoingLight = (reflectedLight.indirectDiffuse + diffuseColor.rgb * flatSunlight)
        * (1.0 + slopeShade * (facing - 1.0) - shadowShade * (1.0 - getShadowMask()) * min(facing, 1.0));
`;

const grassUniforms = `
    uniform float sunHeight;
    uniform vec3 flatSunlight;
    uniform float slopeShade;
    uniform float shadowShade;
    #include <shadowmask_pars_fragment>
`;

function createSunLight(): DirectionalLight {
    const light = new DirectionalLight();
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.normalBias = 0.03;
    light.shadow.bias = -0.0006;
    Object.assign(light.shadow.camera, { left: -9, right: 9, top: 8, bottom: -6, near: 0.5, far: 40 });
    return light;
}

function createGrass() {
    const uniforms = {
        sunHeight: { value: 1 },
        flatSunlight: { value: new Color() },
        slopeShade: { value: 0 },
        shadowShade: { value: 0 },
    };
    const material = new MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader
            .replace("void main() {", `${grassUniforms}void main() {`)
            .replace(/vec3 outgoingLight = [^;]+;/, grassShading);
    };
    return { material, uniforms };
}

function createGround(layout: HillLayout): PlaneGeometry {
    const geometry = new PlaneGeometry(44, 36, 220, 180).rotateX(-Math.PI / 2).translate(0, 0, groundFarEdge + 18);
    const positions = geometry.attributes.position;

    for (let index = 0; index < positions.count; index += 1) {
        positions.setY(index, hillHeight(layout, positions.getX(index), positions.getZ(index)));
    }

    geometry.computeVertexNormals();
    return geometry;
}

export function createHillScene(canvas: HTMLCanvasElement, theme: Theme, onFail: () => void): HillScene {
    const renderer = new WebGLRenderer({ canvas, antialias: true });
    renderer.outputColorSpace = LinearSRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.debug.onShaderError = (gl, _program, vertexShader, fragmentShader) => {
        console.error("A shader in the 3D hill failed to compile.", gl.getShaderInfoLog(vertexShader), gl.getShaderInfoLog(fragmentShader));
        queueMicrotask(onFail);
    };

    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, 0.1, 80);
    const skyLight = new HemisphereLight("#ffffff", "#b0a58c");
    const sunLight = createSunLight();
    const sky = createSky();
    const grass = createGrass();
    let layout = layoutFor(canvas.clientWidth, canvas.clientHeight);
    const ground = new Mesh(createGround(layout), grass.material);
    ground.receiveShadow = true;
    let trees = createTrees(layout);
    scene.add(skyLight, sunLight, sky.group, ground, trees.group);

    let nightTarget = theme === "dark" ? 1 : 0;
    let nightAmount = nightTarget;
    let frame = 0;
    let lastFrameTime = 0;
    let fadeDuration = 0;
    let hoverTarget = 0;
    let hoverAmount = 0;

    function updateLight() {
        const amount = MathUtils.smoothstep(nightAmount, 0, 1);
        const [x, y, z] = layout.light;
        const light = lightAt(amount, y);
        const sunStrength = (light.source === "sun" ? dayLight : nightLight).sunStrength * light.strength;

        sunLight.position.set(x, Math.max(0.5, light.height), z).setLength(lightDistance);
        const sunHeight = sunLight.position.y / lightDistance;

        grass.material.color.lerpColors(day.grass, night.grass, amount);
        skyLight.intensity = MathUtils.lerp(dayLight.skyStrength, nightLight.skyStrength, amount) * fullLight;
        sunLight.color.lerpColors(day.light, night.light, amount);
        sunLight.intensity = sunStrength * fullLight;
        grass.uniforms.sunHeight.value = sunHeight;
        grass.uniforms.flatSunlight.value.copy(sunLight.color).multiplyScalar(sunStrength * sunHeight);
        grass.uniforms.slopeShade.value = MathUtils.lerp(dayLight.slopeShade, nightLight.slopeShade, amount) * light.strength;
        grass.uniforms.shadowShade.value = MathUtils.lerp(dayLight.shadowShade, nightLight.shadowShade, amount) * light.strength;

        sky.update(layout, camera, amount, 1 + hoverGrowth * easeOut(hoverAmount));
        renderer.setClearColor(sky.color);
    }

    function render() {
        updateLight();
        renderer.render(scene, camera);
    }

    function animate(time: number) {
        const elapsed = time - lastFrameTime;
        lastFrameTime = time;
        nightAmount = moveToward(nightAmount, nightTarget, elapsed, fadeDuration);
        hoverAmount = moveToward(hoverAmount, hoverTarget, elapsed, hoverMs);
        render();

        const settled = nightAmount === nightTarget && hoverAmount === hoverTarget;
        frame = settled ? 0 : requestAnimationFrame(animate);
    }

    function startAnimating() {
        if (frame === 0) {
            lastFrameTime = performance.now();
            frame = requestAnimationFrame(animate);
        }
    }

    function findSkySpot(width: number, height: number): SkySpot {
        const center = new Vector3(...layout.sun);
        const top = new Vector3(0, sunRadius * layout.sunScale, 0).applyQuaternion(camera.quaternion).add(center);
        center.project(camera);
        top.project(camera);
        return {
            x: (center.x + 1) / 2 * width,
            y: (1 - center.y) / 2 * height,
            radius: (top.y - center.y) / 2 * height,
        };
    }

    return {
        setTheme(nextTheme, fadeMs) {
            nightTarget = nextTheme === "dark" ? 1 : 0;
            fadeDuration = fadeMs;
            startAnimating();
        },
        setSkyHover(hovered) {
            hoverTarget = hovered ? 1 : 0;
            startAnimating();
        },
        resize(width, height) {
            const nextLayout = layoutFor(width, height);

            if (nextLayout !== layout) {
                layout = nextLayout;
                ground.geometry.dispose();
                ground.geometry = createGround(layout);
                scene.remove(trees.group);
                trees.dispose();
                trees = createTrees(layout);
                scene.add(trees.group);
            }

            const view = layout.cameraFor(width / height);
            camera.aspect = width / height;
            camera.position.set(...view.position);
            camera.lookAt(...view.target);
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.setSize(width, height, false);
            render();
            return findSkySpot(width, height);
        },
        dispose() {
            cancelAnimationFrame(frame);
            ground.geometry.dispose();
            grass.material.dispose();
            trees.dispose();
            sky.dispose();
            renderer.dispose();
        },
    };
}
