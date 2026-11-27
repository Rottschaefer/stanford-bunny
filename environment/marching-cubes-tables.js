/**
 * @file environment/marching-cubes-tables.js
 * @owner Integrante C (Marching Cubes & Chão Texturizado)
 * @description Indexação de vértices/arestas da célula cúbica e tabelas topológicas canônicas
 * de Lorensen & Cline (`EDGE_TABLE[256]` e `TRI_TABLE[256][16]`) para o Marching Cubes 3D.
 */

/**
 * Deslocamentos `(dx, dy, dz)` dos 8 cantos do voxel unitário na convenção padrão de Paul Bourke / Lorensen & Cline:
 *
 *        4 -------- 5
 *       /|         /|
 *      7 -------- 6 |      +Y   +Z
 *      | |        | |       |  /
 *      | 0 -------|-1       | /
 *      |/         |/        +---- +X
 *      3 -------- 2
 *
 * @type {ReadonlyArray<[number, number, number]>}
 */
export const CORNER_OFFSETS = Object.freeze([
    [0, 0, 0], // v0
    [1, 0, 0], // v1
    [1, 0, 1], // v2
    [0, 0, 1], // v3
    [0, 1, 0], // v4
    [1, 1, 0], // v5
    [1, 1, 1], // v6
    [0, 1, 1], // v7
]);

/**
 * Pares de cantos `[cA, cB]` que definem cada uma das 12 arestas do cubo (`e0..e11`).
 *
 * @type {ReadonlyArray<[number, number]>}
 */
export const EDGE_CORNERS = Object.freeze([
    [0, 1], [1, 2], [2, 3], [3, 0], // face inferior (y = y0)
    [4, 5], [5, 6], [6, 7], [7, 4], // face superior (y = y0 + dy)
    [0, 4], [1, 5], [2, 6], [3, 7], // arestas verticais
]);

/**
 * Máscara de 12 bits indicando quais arestas são interceptadas para cada `cubeIndex` em `[0..255]`.
 *
 * TODO (Integrante C): Preencher os 256 inteiros hexadecimais da `EDGE_TABLE` canônica
 * garantindo consistência de sinal com `F(x, y, z) < 0` no interior e orientação CCW externa.
 *
 * @type {Int32Array|ReadonlyArray<number>}
 */
export const EDGE_TABLE = [];

/**
 * Tabela de triangulação `256 x 16` terminada por `-1` listando trincas de arestas `(eA, eB, eC)`
 * para cada configuração `cubeIndex` em `[0..255]`.
 *
 * TODO (Integrante C): Preencher as 256 entradas da `TRI_TABLE` canônica verificando a ordem
 * de enrolamento (`frontFace = 'ccw'` apontando na direção de `+∇F`, para fora do sólido `F < 0`).
 *
 * @type {ReadonlyArray<ReadonlyArray<number>>}
 */
export const TRI_TABLE = [];
