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
 * @property {number} faceCount     - Total de triângulos gerados a partir das faces do `.ply`.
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
    const lines = text.split(/\r?\n/);
    if (lines.length === 0 || lines[0].trim() !== 'ply') {
        throw new Error('Arquivo PLY inválido: cabeçalho não inicia com "ply".');
    }

    let isAscii = false;
    let vertexCount = 0;
    let faceCount = 0;
    let currentElement = null;
    const vertexProps = [];
    let headerEndIndex = -1;

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line || line.startsWith('comment')) {
            continue;
        }

        const tokens = line.split(/\s+/);
        const keyword = tokens[0];

        if (keyword === 'format') {
            isAscii = tokens[1] === 'ascii';
        } else if (keyword === 'element') {
            currentElement = tokens[1];
            const count = parseInt(tokens[2], 10);
            if (!Number.isInteger(count) || count < 0) {
                throw new Error(`Contagem inválida para element ${currentElement}: ${tokens[2]}`);
            }
            if (currentElement === 'vertex') {
                vertexCount = count;
            } else if (currentElement === 'face') {
                faceCount = count;
            }
        } else if (keyword === 'property' && currentElement === 'vertex') {
            // Ex.: "property float x" -> nome da propriedade está na última posição.
            vertexProps.push(tokens[tokens.length - 1]);
        } else if (keyword === 'end_header') {
            headerEndIndex = i;
            break;
        }
    }

    if (!isAscii) {
        throw new Error('Apenas arquivos PLY em formato ASCII 1.0 são suportados.');
    }
    if (headerEndIndex < 0 || vertexCount <= 0 || faceCount <= 0) {
        throw new Error('Cabeçalho PLY incompleto (vertex/face/end_header ausentes).');
    }

    const xCol = vertexProps.indexOf('x') >= 0 ? vertexProps.indexOf('x') : 0;
    const yCol = vertexProps.indexOf('y') >= 0 ? vertexProps.indexOf('y') : 1;
    const zCol = vertexProps.indexOf('z') >= 0 ? vertexProps.indexOf('z') : 2;
    const minCols = Math.max(xCol, yCol, zCol) + 1;

    const coords = new Float32Array(vertexCount * 4);
    let lineCursor = headerEndIndex + 1;
    let readVertices = 0;

    while (readVertices < vertexCount && lineCursor < lines.length) {
        const line = lines[lineCursor++].trim();
        if (!line) {
            continue;
        }
        const parts = line.split(/\s+/);
        if (parts.length < minCols) {
            throw new Error(`Linha de vértice #${readVertices} malformada no PLY.`);
        }

        const x = Number(parts[xCol]);
        const y = Number(parts[yCol]);
        const z = Number(parts[zCol]);
        if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
            throw new Error(`Coordenada não finita no vértice #${readVertices}.`);
        }

        const base = readVertices * 4;
        coords[base] = x;
        coords[base + 1] = y;
        coords[base + 2] = z;
        coords[base + 3] = 1.0;
        readVertices++;
    }

    if (readVertices !== vertexCount) {
        throw new Error(`PLY truncado: esperados ${vertexCount} vértices, lidos ${readVertices}.`);
    }

    const triangleIndices = [];
    let readFaces = 0;

    while (readFaces < faceCount && lineCursor < lines.length) {
        const line = lines[lineCursor++].trim();
        if (!line) {
            continue;
        }
        const parts = line.split(/\s+/);
        const n = parseInt(parts[0], 10);
        if (!Number.isInteger(n) || n < 3 || parts.length < n + 1) {
            throw new Error(`Face #${readFaces} malformada no PLY.`);
        }

        const v0 = parseInt(parts[1], 10);
        if (!Number.isInteger(v0) || v0 < 0 || v0 >= vertexCount) {
            throw new Error(`Índice de vértice fora do intervalo na face #${readFaces}.`);
        }

        // Triangulação em leque (fan) para suportar triângulos (n=3) e polígonos convexos (n>3).
        for (let k = 1; k < n - 1; k++) {
            const v1 = parseInt(parts[1 + k], 10);
            const v2 = parseInt(parts[2 + k], 10);
            if (!Number.isInteger(v1) || !Number.isInteger(v2)
                || v1 < 0 || v1 >= vertexCount
                || v2 < 0 || v2 >= vertexCount) {
                throw new Error(`Índice de vértice fora do intervalo na face #${readFaces}.`);
            }
            triangleIndices.push(v0, v1, v2);
        }
        readFaces++;
    }

    if (readFaces !== faceCount) {
        throw new Error(`PLY truncado: esperadas ${faceCount} faces, lidas ${readFaces}.`);
    }

    const indices = new Uint32Array(triangleIndices);
    return {
        coords,
        indices,
        vertexCount,
        faceCount: indices.length / 3,
    };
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
