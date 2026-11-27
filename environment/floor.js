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
 * @param {number} [options.halfExtent=12.0] - Metade da largura/profundidade do piso em X e Z.
 * @param {number} [options.uvRepeat=6.0]    - Quantidade de repetições da textura ao longo de cada eixo.
 * @returns {import('../contracts.js').GeometryData}
 */
export function createFloorGeometry(options = {}) {
    const { halfExtent = 12.0, uvRepeat = 6.0 } = options;
    const y = SCENE_CONSTANTS.FLOOR_Y;

    // 4 vértices do plano horizontal y = 0:
    // v0: (-h, 0, +h) frente-esquerda
    // v1: (+h, 0, +h) frente-direita
    // v2: (+h, 0, -h) fundo-direita
    // v3: (-h, 0, -h) fundo-esquerda
    // Visto de +Y: (v0, v1, v2) e (v0, v2, v3) possuem orientação CCW com normal (0, 1, 0).
    const positions = new Float32Array([
        -halfExtent, y,  halfExtent, 1.0,
         halfExtent, y,  halfExtent, 1.0,
         halfExtent, y, -halfExtent, 1.0,
        -halfExtent, y, -halfExtent, 1.0,
    ]);

    const normals = new Float32Array([
        0.0, 1.0, 0.0, 0.0,
        0.0, 1.0, 0.0, 0.0,
        0.0, 1.0, 0.0, 0.0,
        0.0, 1.0, 0.0, 0.0,
    ]);

    const uvs = new Float32Array([
        0.0,      uvRepeat,
        uvRepeat, uvRepeat,
        uvRepeat, 0.0,
        0.0,      0.0,
    ]);

    const indices = new Uint32Array([
        0, 1, 2,
        0, 2, 3,
    ]);

    return {
        positions,
        normals,
        uvs,
        indices,
        vertexCount: 4,
    };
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
    let texture;
    try {
        texture = await gpu.createTextureFromImage(textureUrl);
    } catch (error) {
        throw new Error(
            `Não foi possível carregar a textura do chão "${textureUrl}". `
            + 'Verifique se Tiles074_1K-JPG_Color.jpg está em assets/textures/Tiles074_1K-JPG/. '
            + `Detalhe: ${error.message}`,
        );
    }

    const sampler = gpu.createSampler({
        addressModeU: 'repeat',
        addressModeV: 'repeat',
        magFilter: 'linear',
        minFilter: 'linear',
    });

    const textureBindGroup = program
        ? gpu.createBindGroup(program, [
            { binding: 0, resource: sampler },
            { binding: 1, resource: texture.createView() },
        ], 2)
        : null;

    return { texture, sampler, textureBindGroup };
}

/**
 * Constrói e retorna o `SceneObjectDescriptor` completo do chão texturizado em `y = 0`.
 *
 * @param {any} gpu
 * @param {GPURenderPipeline|null} [program=null]
 * @param {Object} [options]
 * @param {number} [options.halfExtent=12.0]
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
            ka: 0.30,
            kd: 0.85,
            ks: 0.06,
            shininess: 16.0,
            useTexture: true,
            texture,
            sampler,
            textureBindGroup,
        },
    };
}
