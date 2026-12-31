import assert from "node:assert/strict";
import test from "node:test";
import { ShaderChunk, ShaderLib } from "three";

test("three's Lambert shader still has the lines the grass replaces", () => {
    const shader = ShaderLib.lambert.fragmentShader;

    assert.equal(shader.split("void main() {").length, 2);
    assert.equal([...shader.matchAll(/vec3 outgoingLight = [^;]+;/g)].length, 1);
    assert.match(ShaderChunk.shadowmask_pars_fragment, /float getShadowMask\(\)/);
});
