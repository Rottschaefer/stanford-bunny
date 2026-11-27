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
        ambient: [1.0, 1.0, 1.0, 0.22],
        lights: [
            {
                // Luz principal (key light) elevada à frente-esquerda
                position: [-3.5, 4.5, 3.8, 1.0],
                diffuse: [1.0, 0.98, 0.94, 0.70],
                specular: [1.0, 1.0, 1.0, 0.45],
            },
            {
                // Luz de preenchimento (fill/rim light) fixa à direita-trás
                position: [3.8, 3.2, -3.0, 1.0],
                diffuse: [0.88, 0.93, 1.0, 0.45],
                specular: [0.90, 0.95, 1.0, 0.30],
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

    // TODO (Integrante A): Copiar view, projection, [eyePosition, 1], ambient e lights[0..1]
    // exatamente nos offsets documentados acima.
    void view;
    void projection;
    void eyePosition;
    void lighting;
    throw new Error('Not implemented (Integrante A): packSceneUniforms');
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

    // TODO (Integrante A): Preencher `target` nos offsets 0, 16, 32, 36 e 40.
    void normalMatrix;
    void material;
    throw new Error('Not implemented (Integrante A): packObjectUniforms');
}
