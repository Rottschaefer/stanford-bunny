/**
 * @file environment/marching-cubes.js
 * @owner Integrante C (Marching Cubes & Chão Texturizado)
 * @description Implementação do zero do algoritmo Marching Cubes 3D em grade regular com
 * interpolação linear nas arestas e cálculo de normais (executado uma única vez na inicialização).
 */

import { calculateTriangleNormal } from '../lib/utils.js';
import {
    CORNER_OFFSETS,
    EDGE_CORNERS,
    EDGE_TABLE,
    TRI_TABLE,
} from './marching-cubes-tables.js';

/**
 * Limites espaciais 3D do domínio de amostragem.
 *
 * @typedef {Object} GridBounds3D
 * @property {number} minX
 * @property {number} maxX
 * @property {number} minY
 * @property {number} maxY
 * @property {number} minZ
 * @property {number} maxZ
 */

/**
 * Opções de configuração da extração de isosuperfície via Marching Cubes.
 *
 * @typedef {Object} MarchingCubesOptions
 * @property {GridBounds3D} bounds                      - Domínio 3D regular `[min..max]`.
 * @property {number|[number, number, number]} resolution - Contagem de células `n` ou `[nx, ny, nz]`.
 * @property {number} [isoLevel=0.0]                    - Nível da isosuperfície `F(x, y, z) = isoLevel`.
 */

/**
 * Interpola linearmente o ponto onde `F = isoLevel` ao longo da aresta `(pA, valA) -- (pB, valB)`.
 *
 * @param {[number, number, number]} pA
 * @param {[number, number, number]} pB
 * @param {number} valA
 * @param {number} valB
 * @param {number} [isoLevel=0.0]
 * @returns {[number, number, number]}
 */
export function interpolateIsoVertex(pA, pB, valA, valB, isoLevel = 0.0) {
    const diff = valB - valA;
    if (Math.abs(diff) < 1e-12) {
        return [
            (pA[0] + pB[0]) * 0.5,
            (pA[1] + pB[1]) * 0.5,
            (pA[2] + pB[2]) * 0.5,
        ];
    }

    const t = Math.max(0.0, Math.min(1.0, (isoLevel - valA) / diff));
    return [
        pA[0] + t * (pB[0] - pA[0]),
        pA[1] + t * (pB[1] - pA[1]),
        pA[2] + t * (pB[2] - pA[2]),
    ];
}

/**
 * Estima a normal unitária externa `∇F / |∇F|` por diferenças finitas centrais.
 * Como `F < isoLevel` define o interior e `F > isoLevel` o exterior, `+∇F` aponta para fora.
 *
 * @param {(x: number, y: number, z: number) => number} field
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @param {number} eps
 * @returns {[number, number, number]|null}
 */
function computeGradientNormal(field, x, y, z, eps) {
    const gx = field(x + eps, y, z) - field(x - eps, y, z);
    const gy = field(x, y + eps, z) - field(x, y - eps, z);
    const gz = field(x, y, z + eps) - field(x, y, z - eps);
    const len = Math.hypot(gx, gy, gz);

    if (len < 1e-12) {
        return null;
    }

    return [gx / len, gy / len, gz / len];
}

/**
 * Extrai a malha triangular da superfície implícita `field(x, y, z) = isoLevel` (com interior `field < isoLevel`)
 * em uma grade regular 3D e retorna um objeto compatível com `GeometryData` (`contracts.js`).
 *
 * Estratégia de normais (executada uma única vez na inicialização):
 * - Em cada vértice extraído, calcula o gradiente unitário externo `∇F / |∇F|` por
 *   diferenças finitas centrais (`eps = 0.5 * min(dx, dy, dz)`), garantindo sombreamento
 *   contínuo de Phong sobre toda a superfície e transição suave nas bordas de corte,
 *   com fallback para a normal geométrica do triângulo apenas se `|∇F| ≈ 0`.
 *
 * @param {(x: number, y: number, z: number) => number} field - Função implícita escalar `F(x, y, z)`.
 * @param {MarchingCubesOptions} options
 * @returns {import('../contracts.js').GeometryData}
 */
export function marchingCubes(field, options) {
    if (typeof field !== 'function') {
        throw new TypeError('Marching Cubes exige uma função implícita field(x, y, z).');
    }

    const { bounds, resolution, isoLevel = 0.0 } = options;
    const { minX, maxX, minY, maxY, minZ, maxZ } = bounds;
    const [nx, ny, nz] = Array.isArray(resolution)
        ? resolution
        : [resolution, resolution, resolution];

    if (![minX, maxX, minY, maxY, minZ, maxZ].every(Number.isFinite)
        || minX >= maxX || minY >= maxY || minZ >= maxZ) {
        throw new RangeError('Bounds 3D inválidos para o Marching Cubes.');
    }
    if (![nx, ny, nz].every((n) => Number.isSafeInteger(n) && n > 0)) {
        throw new RangeError('Resolução da grade do Marching Cubes deve conter inteiros positivos.');
    }

    const dx = (maxX - minX) / nx;
    const dy = (maxY - minY) / ny;
    const dz = (maxZ - minZ) / nz;

    const sx = nx + 1;
    const sy = ny + 1;
    const sz = nz + 1;
    const sliceStride = sx * sy;

    // 1. Amostragem única do campo escalar em todos os vértices da grade regular.
    const samples = new Float64Array(sx * sy * sz);
    for (let iz = 0; iz <= nz; iz++) {
        const z = minZ + iz * dz;
        const zOffset = iz * sliceStride;
        for (let iy = 0; iy <= ny; iy++) {
            const y = minY + iy * dy;
            const yzOffset = zOffset + iy * sx;
            for (let ix = 0; ix <= nx; ix++) {
                const x = minX + ix * dx;
                samples[yzOffset + ix] = field(x, y, z);
            }
        }
    }

    const gradEps = Math.min(dx, dy, dz) * 0.5;

    const positionsList = [];
    const normalsList = [];

    /** @type {[number, number, number][]} */
    const cornerPositions = new Array(8);
    const cornerValues = new Float64Array(8);
    /** @type {([number, number, number]|null)[]} */
    const edgeVertices = new Array(12);

    // 2. Percorre todas as células cúbicas da grade e aplica as tabelas canônicas.
    for (let iz = 0; iz < nz; iz++) {
        const z0 = minZ + iz * dz;
        const z1 = minZ + (iz + 1) * dz;
        const zOff0 = iz * sliceStride;
        const zOff1 = (iz + 1) * sliceStride;

        for (let iy = 0; iy < ny; iy++) {
            const y0 = minY + iy * dy;
            const y1 = minY + (iy + 1) * dy;
            const yOff0 = iy * sx;
            const yOff1 = (iy + 1) * sx;

            for (let ix = 0; ix < nx; ix++) {
                // Ordem dos 8 cantos idêntica a CORNER_OFFSETS (Paul Bourke / Lorensen & Cline):
                // 0:(0,0,0) 1:(1,0,0) 2:(1,0,1) 3:(0,0,1) 4:(0,1,0) 5:(1,1,0) 6:(1,1,1) 7:(0,1,1)
                cornerValues[0] = samples[zOff0 + yOff0 + ix];
                cornerValues[1] = samples[zOff0 + yOff0 + ix + 1];
                cornerValues[2] = samples[zOff1 + yOff0 + ix + 1];
                cornerValues[3] = samples[zOff1 + yOff0 + ix];
                cornerValues[4] = samples[zOff0 + yOff1 + ix];
                cornerValues[5] = samples[zOff0 + yOff1 + ix + 1];
                cornerValues[6] = samples[zOff1 + yOff1 + ix + 1];
                cornerValues[7] = samples[zOff1 + yOff1 + ix];

                let cubeIndex = 0;
                if (cornerValues[0] < isoLevel) cubeIndex |= 1;
                if (cornerValues[1] < isoLevel) cubeIndex |= 2;
                if (cornerValues[2] < isoLevel) cubeIndex |= 4;
                if (cornerValues[3] < isoLevel) cubeIndex |= 8;
                if (cornerValues[4] < isoLevel) cubeIndex |= 16;
                if (cornerValues[5] < isoLevel) cubeIndex |= 32;
                if (cornerValues[6] < isoLevel) cubeIndex |= 64;
                if (cornerValues[7] < isoLevel) cubeIndex |= 128;

                const edgeMask = EDGE_TABLE[cubeIndex];
                if (edgeMask === 0) {
                    continue;
                }

                const x0 = minX + ix * dx;
                const x1 = minX + (ix + 1) * dx;
                cornerPositions[0] = [x0, y0, z0];
                cornerPositions[1] = [x1, y0, z0];
                cornerPositions[2] = [x1, y0, z1];
                cornerPositions[3] = [x0, y0, z1];
                cornerPositions[4] = [x0, y1, z0];
                cornerPositions[5] = [x1, y1, z0];
                cornerPositions[6] = [x1, y1, z1];
                cornerPositions[7] = [x0, y1, z1];

                // Interpolação linear apenas nas arestas interceptadas pelo nível isoLevel.
                for (let e = 0; e < 12; e++) {
                    if ((edgeMask & (1 << e)) !== 0) {
                        const [cA, cB] = EDGE_CORNERS[e];
                        edgeVertices[e] = interpolateIsoVertex(
                            cornerPositions[cA],
                            cornerPositions[cB],
                            cornerValues[cA],
                            cornerValues[cB],
                            isoLevel,
                        );
                    }
                }

                const triRow = TRI_TABLE[cubeIndex];
                for (let t = 0; triRow[t] !== -1; t += 3) {
                    const p0 = edgeVertices[triRow[t]];
                    const p1 = edgeVertices[triRow[t + 1]];
                    const p2 = edgeVertices[triRow[t + 2]];

                    const faceNormal = calculateTriangleNormal(p0, p1, p2);
                    if (faceNormal[0] === 0 && faceNormal[1] === 0 && faceNormal[2] === 0) {
                        // Descarta triângulos degenerados (área nula quando um canto cai exatamente em F=0).
                        continue;
                    }

                    const triVerts = [p0, p1, p2];
                    for (let k = 0; k < 3; k++) {
                        const p = triVerts[k];
                        const gradN = computeGradientNormal(field, p[0], p[1], p[2], gradEps);
                        // Usa o gradiente normalizado ∇F/|∇F| (suave e contínuo ao longo de toda a malha),
                        // recorrendo à normal geométrica apenas se |∇F| ≈ 0.
                        const normal = gradN ?? faceNormal;

                        positionsList.push(p[0], p[1], p[2], 1.0);
                        normalsList.push(normal[0], normal[1], normal[2], 0.0);
                    }
                }
            }
        }
    }

    // Referência preservada para inspeção/documentação dos deslocamentos canônicos.
    void CORNER_OFFSETS;

    const positions = new Float32Array(positionsList);
    const normals = new Float32Array(normalsList);

    return {
        positions,
        normals,
        uvs: null,
        indices: null,
        vertexCount: positions.length / 4,
    };
}
