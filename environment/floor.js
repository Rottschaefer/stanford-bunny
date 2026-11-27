/**
 * @file environment/floor.js
 * @owner Integrante C (Marching Cubes & Chão Texturizado)
 * @description Geração da malha triangular plana do chão apoiada em `y = 0` com coordenadas UV
 * configuradas para repetição e carregamento/binding da textura difusa `Tiles074` (`1K-JPG`, ambientCG).
 */

import { createIdentityMat4 } from '../lib/utils.js';
import { SCENE_CONSTANTS } from '../contracts.js';

const DEFAULT_TILES_COLOR_URL = new URL(
    '../assets/textures/Tiles074_1K-JPG/Tiles074_1K-JPG_Color.jpg',
    import.meta.url,
);

/**
 * Gera a malha plana do chão em `y = 0` centrada na origem `[-halfExtent, +halfExtent]^2`
 * composta por triângulos orientados em sentido anti-horário (`frontFace = 'ccw'`, normal `+Y`)
 * e coordenadas UV escaladas por `uvRepeat` para repetição de ladrilhos.
 *
 * @param {Object} [options]
 * @param {number} [options.halfExtent=6.0] - Metade da largura/profundidade do piso em X e Z.
 * @param {number} [options.uvRepeat=6.0]   - Quantidade de repetições da textura ao longo de cada eixo.
 * @returns {import('../contracts.js').GeometryData}
 */
export function createFloorGeometry(options = {}) {
    const { halfExtent = 6.0, uvRepeat = 6.0 } = options;

    // TODO (Integrante C):
    // Construir vértices em `y = SCENE_CONSTANTS.FLOOR_Y` (`0.0`), normais `[0, 1, 0, 0]`,
    // coordenadas `uvs` em `[0, uvRepeat]` e `indices` (`Uint32Array`) em ordem CCW visto de +Y.
    void halfExtent;
    void uvRepeat;
    void SCENE_CONSTANTS;
    throw new Error('Not implemented (Integrante C): createFloorGeometry');
}

/**
 * Carrega a textura `Tiles074_1K-JPG_Color.jpg`, configura o `GPUSampler` em modo `'repeat'`
 * e, se `program` for informado, monta também o `GPUBindGroup` correspondente ao `@group(2)`.
 *
 * @param {any} gpu                  - Instância `GPUCanvas` (`lib/webgpu.js`).
 * @param {GPURenderPipeline|null} [program=null]
 * @param {URL|string} [textureUrl=DEFAULT_TILES_COLOR_URL]
 * @returns {Promise<{ texture: GPUTexture, sampler: GPUSampler, textureBindGroup: GPUBindGroup|null }>}
 */
export async function loadFloorTilesMaterialResources(gpu, program = null, textureUrl = DEFAULT_TILES_COLOR_URL) {
    // TODO (Integrante C):
    // 1. Carregar imagem via `await gpu.createTextureFromImage(textureUrl)` tratando erro amigável se o asset faltar.
    // 2. Criar sampler via `gpu.createSampler({ addressModeU: 'repeat', addressModeV: 'repeat', magFilter: 'linear', minFilter: 'linear' })`.
    // 3. Se `program` não for nulo, criar `gpu.createBindGroup(program, [{ binding: 0, resource: sampler }, { binding: 1, resource: texture.createView() }], 2)`.
    void gpu;
    void program;
    void textureUrl;
    throw new Error('Not implemented (Integrante C): loadFloorTilesMaterialResources');
}

/**
 * Constrói e retorna o `SceneObjectDescriptor` completo do chão texturizado em `y = 0`.
 *
 * @param {any} gpu
 * @param {GPURenderPipeline|null} [program=null]
 * @param {Object} [options]
 * @param {number} [options.halfExtent=6.0]
 * @param {number} [options.uvRepeat=6.0]
 * @param {URL|string} [options.textureUrl=DEFAULT_TILES_COLOR_URL]
 * @returns {Promise<import('../contracts.js').SceneObjectDescriptor>}
 */
export async function createFloorObject(gpu, program = null, options = {}) {
    const geometry = createFloorGeometry(options);
    const { texture, sampler, textureBindGroup } = await loadFloorTilesMaterialResources(
        gpu,
        program,
        options.textureUrl ?? DEFAULT_TILES_COLOR_URL,
    );

    return {
        name: 'floor',
        geometry,
        modelMatrix: createIdentityMat4(),
        material: {
            baseColor: [1.0, 1.0, 1.0, 1.0],
            ka: 0.25,
            kd: 0.85,
            ks: 0.08,
            shininess: 16.0,
            useTexture: true,
            texture,
            sampler,
            textureBindGroup,
        },
    };
}
