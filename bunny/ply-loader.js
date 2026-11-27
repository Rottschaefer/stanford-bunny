/**
 * @file bunny/ply-loader.js
 * @owner Integrante B (Stanford Bunny & Half-Edge)
 * @description Parser e loader assíncrono para arquivos ASCII `.ply` (especialmente `bun_zipper.ply`),
 * extraindo coordenadas homogêneas dos vértices e conectividade triangular zero-based.
 */

/**
 * Resultado bruto do parsing de um arquivo `.ply` antes da construção da estrutura Half-Edge.
 *
 * @typedef {Object} RawPlyMesh
 * @property {Float32Array} coords  - Coordenadas homogêneas [x, y, z, 1, ...] (`length === 4 * vertexCount`).
 * @property {Uint32Array} indices  - Índices zero-based dos triângulos CCW (`length === 3 * faceCount`).
 * @property {number} vertexCount   - Total de vértices lidos do cabeçalho (`element vertex N`).
 * @property {number} faceCount     - Total de faces triangulares lidas (`element face M`).
 */

/**
 * Faz o parsing do texto de um arquivo `.ply` em formato `ascii 1.0`.
 *
 * Observação sobre `bun_zipper.ply`:
 * - Cabeçalho contém `element vertex 35947` (com propriedades `x y z confidence intensity`)
 *   e `element face 69451` (linhas `3 i0 i1 i2`) finalizado por `end_header`.
 *
 * @param {string} text - Conteúdo textual completo do arquivo `.ply`.
 * @returns {RawPlyMesh}
 */
export function parsePly(text) {
    // TODO (Integrante B):
    // 1. Ler cabeçalho até `end_header`, identificando `element vertex <nv>` e `element face <nf>`.
    // 2. Ler as `<nv>` linhas seguintes extraindo `(x, y, z)` (ignorando colunas extras como confidence/intensity)
    //    e empacotando `[x, y, z, 1.0]` em `Float32Array(4 * nv)`.
    // 3. Ler as `<nf>` linhas seguintes validando faces triangulares (`3 v0 v1 v2`) ou triangulando polígonos,
    //    empacotando em `Uint32Array`.
    void text;
    throw new Error('Not implemented (Integrante B): parsePly');
}

/**
 * Carrega um arquivo `.ply` via `fetch` e retorna sua malha bruta.
 *
 * @param {URL|string} url - Caminho resolvido com `new URL(..., import.meta.url)`.
 * @returns {Promise<RawPlyMesh>}
 */
export async function loadPly(url) {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(
            `Não foi possível carregar "${url}" (HTTP ${response.status}). `
            + 'Verifique se bun_zipper.ply está em assets/models/bun_zipper.ply.',
        );
    }

    return parsePly(await response.text());
}
