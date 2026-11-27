/**
 * @file environment/implicit-table.js
 * @owner Integrante C (Marching Cubes & Chão Texturizado)
 * @description Define a função implícita `F(x, y, z)` da mesa hiperboloide truncada,
 * parâmetros de domínio e resolução documentada da grade regular, gerando o
 * `SceneObjectDescriptor` azul sólido com brilho especular discreto.
 */

import { createIdentityMat4 } from '../lib/utils.js';
import { marchingCubes } from './marching-cubes.js';

/**
 * Domínio obrigatório da grade regular para avaliação da mesa implícita:
 * `[-1.6, 1.6] x [-0.2, 1.8] x [-1.6, 1.6]`.
 *
 * @type {import('./marching-cubes.js').GridBounds3D}
 */
export const TABLE_DOMAIN_BOUNDS = Object.freeze({
    minX: -1.6,
    maxX: 1.6,
    minY: -0.2,
    maxY: 1.8,
    minZ: -1.6,
    maxZ: 1.6,
});

/**
 * Resolução padrão `[nx, ny, nz]` da grade regular do Marching Cubes.
 *
 * Justificativa técnica (para documentação no relatório):
 * - Domínio: `3.2 x 2.0 x 3.2` (`[-1.6, 1.6] x [-0.2, 1.8] x [-1.6, 1.6]`).
 * - Com `[128, 97, 128]`, os passos da grade são `dx = dz = 0.025` e `dy ≈ 0.0206`.
 * - A escolha de `ny = 97` evita que planos da grade coincidam exatamente com as superfícies
 *   de corte `y = 0` e `y = 1.6` (prevenindo degenerescências de vértices exatamente em `F = 0`),
 *   enquanto a interpolação linear sobre as funções lineares `-y` e `y - 1.6` posiciona
 *   a base exatamente em `y = 0.0000` e o tampo exatamente em `y = 1.6000`.
 * - Produz contornos circulares nítidos no tampo e na base, curvatura hiperbólica suave na
 *   cintura (`r = 0.6`) e inicialização executada uma única vez no `init()`.
 *
 * @type {Readonly<[number, number, number]>}
 */
export const DEFAULT_TABLE_RESOLUTION = Object.freeze([128, 97, 128]);

/**
 * Avalia a função implícita obrigatória da mesa:
 * `F(x, y, z) = max(x^2 + z^2 - 0.36 - 2.5 * (y - 0.8)^2, -y, y - 1.6)`
 * onde `F(x, y, z) < 0` define o interior do sólido e `F(x, y, z) = 0` a superfície.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} z
 * @returns {number}
 */
export function evaluateTableImplicit(x, y, z) {
    const hyperboloid = (x * x) + (z * z) - 0.36 - 2.5 * ((y - 0.8) * (y - 0.8));
    return Math.max(hyperboloid, -y, y - 1.6);
}

/**
 * Constrói uma única vez na inicialização o `SceneObjectDescriptor` da mesa azul implícita.
 *
 * @param {Object} [options]
 * @param {number|[number, number, number]} [options.resolution=DEFAULT_TABLE_RESOLUTION]
 * @returns {Promise<import('../contracts.js').SceneObjectDescriptor>}
 */
export async function createTableObject(options = {}) {
    const resolution = options.resolution ?? DEFAULT_TABLE_RESOLUTION;

    const geometry = marchingCubes(evaluateTableImplicit, {
        bounds: TABLE_DOMAIN_BOUNDS,
        resolution,
        isoLevel: 0.0,
    });

    return {
        name: 'table',
        geometry,
        modelMatrix: createIdentityMat4(),
        material: {
            // Azul sólido apoiado no chão (y=0..1.6, coerente com bunny.png) e especular discreto
            baseColor: [0.27, 0.50, 0.96, 1.0],
            ka: 0.42,
            kd: 0.85,
            ks: 0.24,
            shininess: 36.0,
            useTexture: false,
            texture: null,
            sampler: null,
        },
    };
}
