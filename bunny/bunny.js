/**
 * @file bunny/bunny.js
 * @owner Integrante B (Stanford Bunny & Half-Edge)
 * @description Orquestra o carregamento de `bun_zipper.ply`, construção da `HalfEdgeMesh`,
 * cálculo da bounding box para apoiar e centralizar o Bunny sobre o tampo plano da mesa
 * (`y = 1.6`) e montagem do `SceneObjectDescriptor` com material claro e especular discreto.
 */

import {
    createIdentityMat4,
    createScaleMat4,
    createTranslationMat4,
    multiplyMat4,
} from '../lib/utils.js';
import { SCENE_CONSTANTS } from '../contracts.js';
import { loadPly } from './ply-loader.js';
import { HalfEdgeMesh } from './half-edge.js';

const DEFAULT_BUNNY_URL = new URL('../assets/models/bun_zipper.ply', import.meta.url);

/**
 * Calcula a matriz de modelo 4x4 column-major que:
 * 1. Centraliza o Bunny horizontalmente em `(x = 0, z = 0)` e desloca sua base `minY` para `0`;
 * 2. Aplica escala uniforme para atingir `targetHeight` (cabendo com folga sobre o tampo de raio `1.4`);
 * 3. Translada verticalmente para apoiar a base exatamente em `tableTopY` (`y = 1.6`).
 *
 * @param {Float32Array} positions   - Coordenadas `[x, y, z, 1, ...]` dos vértices ativos.
 * @param {Uint32Array} [indices]    - Índices das faces (útil para ignorar vértices soltos de scan no `.ply`).
 * @param {number} [targetHeight=0.85]
 * @param {number} [tableTopY=SCENE_CONSTANTS.TABLE_TOP_Y]
 * @returns {Float32Array} Matriz `4x4` column-major.
 */
export function createBunnyModelMatrix(
    positions,
    indices,
    targetHeight = 0.85,
    tableTopY = SCENE_CONSTANTS.TABLE_TOP_Y,
) {
    // TODO (Integrante B):
    // 1. Calcular bounding box `[minX..maxX, minY..maxY, minZ..maxZ]` considerando os vértices
    //    referenciados por `indices` (pois `bun_zipper.ply` pode conter vértices não-referenciados).
    // 2. Compor `translateToTableTop * uniformScale * alignBaseAndCenterXZ` usando `lib/utils.js`.
    void positions;
    void indices;
    void targetHeight;
    void tableTopY;
    void createIdentityMat4;
    void createScaleMat4;
    void createTranslationMat4;
    void multiplyMat4;
    throw new Error('Not implemented (Integrante B): createBunnyModelMatrix');
}

/**
 * Constrói e retorna o `SceneObjectDescriptor` completo do Stanford Bunny.
 *
 * @param {Object} [options]
 * @param {URL|string} [options.url]          - URL do arquivo `.ply` (default: `assets/models/bun_zipper.ply`).
 * @param {number} [options.targetHeight]     - Altura desejada no espaço do mundo (default: `0.85`).
 * @returns {Promise<import('../contracts.js').SceneObjectDescriptor>}
 */
export async function createBunnyObject(options = {}) {
    const url = options.url ?? DEFAULT_BUNNY_URL;
    const targetHeight = options.targetHeight ?? 0.85;

    const rawPly = await loadPly(url);
    const halfEdgeMesh = new HalfEdgeMesh();
    halfEdgeMesh.build(rawPly.coords, rawPly.indices);

    const geometry = halfEdgeMesh.toGeometryData();
    const modelMatrix = createBunnyModelMatrix(geometry.positions, geometry.indices, targetHeight);

    return {
        name: 'bunny',
        geometry,
        modelMatrix,
        material: {
            // Cor sólida clara (marfim/creme suave) com brilho especular discreto
            baseColor: [0.93, 0.90, 0.84, 1.0],
            ka: 0.25,
            kd: 0.80,
            ks: 0.18,
            shininess: 32.0,
            useTexture: false,
            texture: null,
            sampler: null,
        },
    };
}
