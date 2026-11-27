/**
 * @file core/lighting.js
 * @owner Integrante A (Pipeline, Câmera & Iluminação)
 * @description Define as duas fontes de luz pontuais fixas no espaço do mundo e empacota os
 * Uniform Buffers (`SceneUniforms` e `ObjectUniforms`) respeitando o alinhamento de 16 bytes do WGSL.
 */

import { createNormalMat4 } from '../lib/utils.js';
import { SCENE_UNIFORM_FLOATS, OBJECT_UNIFORM_FLOATS } from '../contracts.js';

/**
 * Retorna a configuração padrão de iluminação da cena com **duas luzes pontuais fixas**
 * no espaço do mundo (não se movem com a câmera).
 *
 * @returns {import('../contracts.js').SceneLightingDescriptor}
 */
export function createDefaultSceneLighting() {
    return {
        ambient: [1.0, 1.0, 1.0, 0.42],
        lights: [
            {
                // Luz 1 (key light): fixa no mundo, elevada à frente-esquerda
                position: [-3.2, 5.0, 4.2, 1.0],
                diffuse: [1.0, 0.99, 0.96, 0.78],
                specular: [1.0, 1.0, 1.0, 0.45],
            },
            {
                // Luz 2 (fill light): fixa no mundo, à direita em altura intermediária
                // (ilumina suavemente a concavidade da cintura da mesa e o lado oposto do Bunny)
                position: [4.5, 1.4, 2.8, 1.0],
                diffuse: [0.94, 0.96, 1.0, 0.52],
                specular: [0.95, 0.97, 1.0, 0.30],
            },
        ],
    };
}

/**
 * Empacota `SceneUniforms` (`Float32Array(64)` = 256 bytes) para `@group(0) @binding(0)`.
 *
 * Layout exato (ver /AGENTS.md Seção 3.4):
 * - `[0..15]`  : `view` (`mat4x4f`)
 * - `[16..31]` : `projection` (`mat4x4f`)
 * - `[32..35]` : `cameraPosition` (`vec4f`: `eye.x, eye.y, eye.z, 1.0`)
 * - `[36..39]` : `ambientLight` (`vec4f`: `r, g, b, intensity`)
 * - `[40..51]` : `lights[0]` (`position`, `diffuse`, `specular`)
 * - `[52..63]` : `lights[1]` (`position`, `diffuse`, `specular`)
 *
 * @param {Float32Array} target - Buffer destino com tamanho `SCENE_UNIFORM_FLOATS` (64).
 * @param {Float32Array} view
 * @param {Float32Array} projection
 * @param {[number, number, number]} eyePosition
 * @param {import('../contracts.js').SceneLightingDescriptor} lighting
 * @returns {Float32Array}
 */
export function packSceneUniforms(target, view, projection, eyePosition, lighting) {
    if (target.length < SCENE_UNIFORM_FLOATS) {
        throw new RangeError(`SceneUniforms exige ${SCENE_UNIFORM_FLOATS} floats.`);
    }

    target.set(view, 0);
    target.set(projection, 16);
    target[32] = eyePosition[0];
    target[33] = eyePosition[1];
    target[34] = eyePosition[2];
    target[35] = 1.0;

    target.set(lighting.ambient, 36);

    const [light0, light1] = lighting.lights;
    target.set(light0.position, 40);
    target.set(light0.diffuse, 44);
    target.set(light0.specular, 48);

    target.set(light1.position, 52);
    target.set(light1.diffuse, 56);
    target.set(light1.specular, 60);

    return target;
}

/**
 * Empacota `ObjectUniforms` (`Float32Array(44)` = 176 bytes) para `@group(1) @binding(0)`.
 * Calcula a matriz normal `(M^-1)^T` usando `createNormalMat4(modelMatrix)` de `lib/utils.js`.
 *
 * Layout exato (ver /AGENTS.md Seção 3.4):
 * - `[0..15]`  : `model` (`mat4x4f`)
 * - `[16..31]` : `normalMatrix` (`mat4x4f` = `(M^-1)^T`)
 * - `[32..35]` : `baseColor` (`vec4f`)
 * - `[36..39]` : `materialParams` (`vec4f`: `[ka, kd, ks, shininess]`)
 * - `[40..43]` : `textureFlags` (`vec4f`: `[useTexture ? 1.0 : 0.0, 0.0, 0.0, 0.0]`)
 *
 * @param {Float32Array} target - Buffer destino com tamanho `OBJECT_UNIFORM_FLOATS` (44).
 * @param {Float32Array} modelMatrix
 * @param {import('../contracts.js').MaterialDescriptor} material
 * @returns {Float32Array}
 */
export function packObjectUniforms(target, modelMatrix, material) {
    if (target.length < OBJECT_UNIFORM_FLOATS) {
        throw new RangeError(`ObjectUniforms exige ${OBJECT_UNIFORM_FLOATS} floats.`);
    }

    const normalMatrix = createNormalMat4(modelMatrix);

    target.set(modelMatrix, 0);
    target.set(normalMatrix, 16);
    target.set(material.baseColor, 32);

    target[36] = material.ka;
    target[37] = material.kd;
    target[38] = material.ks;
    target[39] = material.shininess;

    target[40] = material.useTexture ? 1.0 : 0.0;
    target[41] = 0.0;
    target[42] = 0.0;
    target[43] = 0.0;

    return target;
}
