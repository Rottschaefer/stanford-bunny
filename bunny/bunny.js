/**
 * @file bunny/bunny.js
 * @owner Integrante B (Stanford Bunny & Half-Edge)
 * @description Orquestra o carregamento de `bun_zipper.ply`, construção da `HalfEdgeMesh`,
 * cálculo da bounding box para apoiar e centralizar o Bunny sobre o tampo plano da mesa
 * (`y = 1.6`) e montagem do `SceneObjectDescriptor` com material claro e especular discreto.
 */

import {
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
 * @param {Float32Array} positions   - Coordenadas `[x, y, z, 1, ...]` dos vértices.
 * @param {Uint32Array} [indices]    - Índices das faces (usado para ignorar vértices isolados do scan).
 * @param {number} [targetHeight=1.1]
 * @param {number} [tableTopY=SCENE_CONSTANTS.TABLE_TOP_Y]
 * @returns {Float32Array} Matriz `4x4` column-major.
 */
export function createBunnyModelMatrix(
    positions,
    indices,
    targetHeight = 1.1,
    tableTopY = SCENE_CONSTANTS.TABLE_TOP_Y,
) {
    let minX = Infinity;
    let minY = Infinity;
    let minZ = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let maxZ = -Infinity;

    if (indices && indices.length > 0) {
        for (let i = 0; i < indices.length; i++) {
            const base = indices[i] * 4;
            const x = positions[base];
            const y = positions[base + 1];
            const z = positions[base + 2];
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (z < minZ) minZ = z;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
            if (z > maxZ) maxZ = z;
        }
    } else {
        for (let base = 0; base < positions.length; base += 4) {
            const x = positions[base];
            const y = positions[base + 1];
            const z = positions[base + 2];
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (z < minZ) minZ = z;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
            if (z > maxZ) maxZ = z;
        }
    }

    const centerX = (minX + maxX) * 0.5;
    const centerZ = (minZ + maxZ) * 0.5;
    const height = maxY - minY;
    const scale = height > 0 ? targetHeight / height : 1.0;

    // Ordem de aplicação (direita -> esquerda):
    // 1. Alinha base em y=0 e centraliza em X/Z;
    // 2. Escala uniformemente para `targetHeight`;
    // 3. Translada para apoiar sobre o tampo da mesa em `y = tableTopY`.
    const alignBaseAndCenter = createTranslationMat4(-centerX, -minY, -centerZ);
    const uniformScale = createScaleMat4(scale, scale, scale);
    const liftToTableTop = createTranslationMat4(0.0, tableTopY, 0.0);

    let model = multiplyMat4(uniformScale, alignBaseAndCenter);
    model = multiplyMat4(liftToTableTop, model);
    return model;
}

/**
 * Constrói e retorna o `SceneObjectDescriptor` completo do Stanford Bunny.
 *
 * @param {Object} [options]
 * @param {URL|string} [options.url]          - URL do arquivo `.ply` (default: `assets/models/bun_zipper.ply`).
 * @param {number} [options.targetHeight]     - Altura desejada no espaço do mundo (default: `1.1`).
 * @returns {Promise<import('../contracts.js').SceneObjectDescriptor>}
 */
export async function createBunnyObject(options = {}) {
    const url = options.url ?? DEFAULT_BUNNY_URL;
    const targetHeight = options.targetHeight ?? 1.1;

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
            // Cor sólida clara (marfim/creme suave, coerente com bunny.png) e especular discreto
            baseColor: [0.97, 0.93, 0.85, 1.0],
            ka: 0.45,
            kd: 0.85,
            ks: 0.16,
            shininess: 28.0,
            useTexture: false,
            texture: null,
            sampler: null,
        },
    };
}
