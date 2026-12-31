import {
    Color,
    ColorManagement,
    DirectionalLight,
    HemisphereLight,
    LinearSRGBColorSpace,
    MathUtils,
    Mesh,
    MeshLambertMaterial,
    PerspectiveCamera,
    PlaneGeometry,
    Scene,
    WebGLRenderer,
} from "three";
import type { Theme } from "@/lib/theme";
import { hillHeight, layoutForWidth, type HillLayout } from "./hill";

export type HillScene = {
    setTheme(theme: Theme, fadeMs: number): void;
    resize(width: number, height: number): void;
    dispose(): void;
};

ColorManagement.enabled = false;

const fullLight = Math.PI;
const day = { grass: new Color("#b9c9ab"), sun: new Color("#ffe2bd"), sunStrength: 0.55, skyStrength: 0.8, slopeShade: 0.105 };
const night = { grass: new Color("#333f2a"), sun: new Color("#a9b4d6"), sunStrength: 0.34, skyStrength: 0.92, slopeShade: 0.36 };

const slopeShading = `
    float facing = clamp(dot(normal, directionalLights[0].direction) / sunHeight, 0.0, 1.6);
    vec3 outgoingLight = (reflectedLight.indirectDiffuse + diffuseColor.rgb * flatSunlight) * (1.0 + slopeShade * (facing - 1.0));
`;

function createGrass() {
    const uniforms = {
        sunHeight: { value: 1 },
        flatSunlight: { value: new Color() },
        slopeShade: { value: 0 },
    };
    const material = new MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.fragmentShader = shader.fragmentShader
            .replace("void main() {", "uniform float sunHeight;\nuniform vec3 flatSunlight;\nuniform float slopeShade;\nvoid main() {")
            .replace(/vec3 outgoingLight = [^;]+;/, slopeShading);
    };
    return { material, uniforms };
}

function createGround(layout: HillLayout): PlaneGeometry {
    const geometry = new PlaneGeometry(44, 36, 220, 180).rotateX(-Math.PI / 2).translate(0, 0, 7);
    const positions = geometry.attributes.position;

    for (let index = 0; index < positions.count; index += 1) {
        positions.setY(index, hillHeight(layout, positions.getX(index), positions.getZ(index)));
    }

    geometry.computeVertexNormals();
    return geometry;
}

export function createHillScene(canvas: HTMLCanvasElement, theme: Theme): HillScene {
    const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.outputColorSpace = LinearSRGBColorSpace;

    const scene = new Scene();
    const camera = new PerspectiveCamera(38, 1, 0.1, 80);
    const skyLight = new HemisphereLight("#ffffff", "#b0a58c");
    const sunLight = new DirectionalLight();
    const grass = createGrass();
    const ground = new Mesh(new PlaneGeometry(), grass.material);
    scene.add(skyLight, sunLight, ground);

    let layout: HillLayout | null = null;
    let nightTarget = theme === "dark" ? 1 : 0;
    let nightAmount = nightTarget;
    let frame = 0;
    let lastFrameTime = 0;
    let fadeDuration = 0;

    function applyLight() {
        const amount = MathUtils.smoothstep(nightAmount, 0, 1);
        const sunStrength = MathUtils.lerp(day.sunStrength, night.sunStrength, amount);
        const sunHeight = sunLight.position.y / sunLight.position.length();

        grass.material.color.lerpColors(day.grass, night.grass, amount);
        skyLight.intensity = MathUtils.lerp(day.skyStrength, night.skyStrength, amount) * fullLight;
        sunLight.color.lerpColors(day.sun, night.sun, amount);
        sunLight.intensity = sunStrength * fullLight;
        grass.uniforms.sunHeight.value = sunHeight;
        grass.uniforms.flatSunlight.value.copy(sunLight.color).multiplyScalar(sunStrength * sunHeight);
        grass.uniforms.slopeShade.value = MathUtils.lerp(day.slopeShade, night.slopeShade, amount);
    }

    function render() {
        applyLight();
        renderer.render(scene, camera);
    }

    function fadeTheme(time: number) {
        const step = (time - lastFrameTime) / fadeDuration;
        lastFrameTime = time;
        nightAmount = nightTarget > nightAmount ? Math.min(nightTarget, nightAmount + step) : Math.max(nightTarget, nightAmount - step);
        render();
        frame = nightAmount === nightTarget ? 0 : requestAnimationFrame(fadeTheme);
    }

    return {
        setTheme(nextTheme, fadeMs) {
            nightTarget = nextTheme === "dark" ? 1 : 0;
            fadeDuration = fadeMs;

            if (fadeMs === 0) {
                nightAmount = nightTarget;
                render();
                return;
            }

            if (nightAmount === nightTarget || frame !== 0) {
                return;
            }

            lastFrameTime = performance.now();
            frame = requestAnimationFrame(fadeTheme);
        },
        resize(width, height) {
            const nextLayout = layoutForWidth(width);

            if (nextLayout !== layout) {
                layout = nextLayout;
                ground.geometry.dispose();
                ground.geometry = createGround(layout);
                sunLight.position.set(...layout.light);
            }

            const view = layout.cameraFor(width / height);
            camera.aspect = width / height;
            camera.position.set(...view.position);
            camera.lookAt(...view.target);
            camera.updateProjectionMatrix();
            renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
            renderer.setSize(width, height, false);
            render();
        },
        dispose() {
            cancelAnimationFrame(frame);
            ground.geometry.dispose();
            grass.material.dispose();
            renderer.dispose();
        },
    };
}
