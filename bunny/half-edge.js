/**
 * @file bunny/half-edge.js
 * @owner Integrante B (Stanford Bunny & Half-Edge)
 * @description Implementação própria da estrutura de dados Half-Edge (`Vertex`, `HalfEdge`, `Face`,
 * `HalfEdgeMesh`) com cálculo de normais por vértice percorrendo efetivamente as faces incidentes
 * a cada vértice e tratando corretamente arestas de bordo (`opposite === null`, como nas 5 aberturas
 * existentes na base do `bun_zipper.ply`).
 */

/**
 * Vértice da malha Half-Edge.
 */
export class Vertex {
    /**
     * @param {number} id - Índice zero-based do vértice.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     */
    constructor(id, x, y, z) {
        this.id = id;
        /** @type {[number, number, number, number]} Posição homogênea `(x, y, z, 1)`. */
        this.position = [x, y, z, 1.0];
        /** @type {[number, number, number, number]} Normal unitária `(nx, ny, nz, 0)`. */
        this.normal = [0.0, 0.0, 0.0, 0.0];
        /** @type {HalfEdge|null} Uma semi-aresta com origem neste vértice (preferencialmente de bordo, se houver). */
        this.he = null;
    }
}

/**
 * Semi-aresta orientada com origem em `this.vertex` e destino em `this.next.vertex`.
 */
export class HalfEdge {
    /**
     * @param {Vertex} vertex - Vértice de origem desta semi-aresta.
     */
    constructor(vertex) {
        /** @type {Vertex} */
        this.vertex = vertex;
        /** @type {HalfEdge|null} Próxima semi-aresta no ciclo CCW da face (`he0 -> he1 -> he2 -> he0`). */
        this.next = null;
        /** @type {HalfEdge|null} Semi-aresta anterior no ciclo da face (`he.next.next` em triângulos). */
        this.prev = null;
        /** @type {HalfEdge|null} Semi-aresta gémea/oposta (`null` se esta aresta estiver no bordo da malha!). */
        this.opposite = null;
        /** @type {Face|null} Face incidente à esquerda desta semi-aresta. */
        this.face = null;
    }
}

/**
 * Face triangular da malha Half-Edge.
 */
export class Face {
    /**
     * @param {number} id
     * @param {HalfEdge} baseHe
     */
    constructor(id, baseHe) {
        this.id = id;
        /** @type {HalfEdge} */
        this.baseHe = baseHe;
    }
}

/**
 * Estrutura Half-Edge completa para malhas triangulares orientáveis com suporte a bordos.
 */
export class HalfEdgeMesh {
    constructor() {
        /** @type {Vertex[]} */
        this.vertices = [];
        /** @type {HalfEdge[]} */
        this.halfEdges = [];
        /** @type {Face[]} */
        this.faces = [];
        /** @type {number} Quantidade de semi-arestas de bordo (`opposite === null`). */
        this.boundaryEdgeCount = 0;
    }

    /**
     * Constrói vértices, faces, ciclos `next`/`prev`, ponteiros `opposite`, referências `vertex.he`
     * e calcula as normais por vértice percorrendo a estrela de faces incidentes.
     *
     * @param {Float32Array|number[]} coords  - Coordenadas `[x, y, z, 1, ...]`.
     * @param {Uint32Array|number[]} indices  - Índices triangulares `[i0, i1, i2, ...]`.
     */
    build(coords, indices) {
        const vertexCount = coords.length / 4;
        const faceCount = indices.length / 3;

        this.vertices = new Array(vertexCount);
        this.faces = new Array(faceCount);
        this.halfEdges = new Array(faceCount * 3);

        for (let vid = 0; vid < vertexCount; vid++) {
            const base = vid * 4;
            this.vertices[vid] = new Vertex(vid, coords[base], coords[base + 1], coords[base + 2]);
        }

        for (let fid = 0; fid < faceCount; fid++) {
            const iBase = fid * 3;
            const v0 = this.vertices[indices[iBase]];
            const v1 = this.vertices[indices[iBase + 1]];
            const v2 = this.vertices[indices[iBase + 2]];

            const he0 = new HalfEdge(v0);
            const he1 = new HalfEdge(v1);
            const he2 = new HalfEdge(v2);

            const face = new Face(fid, he0);

            he0.face = face;
            he1.face = face;
            he2.face = face;

            he0.next = he1;
            he1.next = he2;
            he2.next = he0;

            he0.prev = he2;
            he1.prev = he0;
            he2.prev = he1;

            this.faces[fid] = face;
            this.halfEdges[iBase] = he0;
            this.halfEdges[iBase + 1] = he1;
            this.halfEdges[iBase + 2] = he2;
        }

        this.linkOpposites();
        this.assignVertexHalfEdges();
        this.computeVertexNormals();
    }

    /**
     * Associa pares de semi-arestas opostas `(u -> v)` e `(v -> u)` em tempo O(E) usando `Map`.
     * Semi-arestas sem par permanecem com `opposite = null` (arestas de bordo).
     */
    linkOpposites() {
        const stride = this.vertices.length;
        /** @type {Map<number, HalfEdge>} */
        const edgeMap = new Map();

        for (let i = 0; i < this.halfEdges.length; i++) {
            const he = this.halfEdges[i];
            const u = he.vertex.id;
            const v = he.next.vertex.id;

            const reverseKey = v * stride + u;
            const twin = edgeMap.get(reverseKey);

            if (twin !== undefined) {
                twin.opposite = he;
                he.opposite = twin;
                edgeMap.delete(reverseKey);
            } else {
                const forwardKey = u * stride + v;
                edgeMap.set(forwardKey, he);
            }
        }

        this.boundaryEdgeCount = edgeMap.size;
    }

    /**
     * Define `v.he` para cada vértice `v`, priorizando uma semi-aresta de saída na fronteira
     * (`he.opposite === null`) para facilitar a travessia do leque em vértices de bordo.
     */
    assignVertexHalfEdges() {
        for (let i = 0; i < this.halfEdges.length; i++) {
            const he = this.halfEdges[i];
            const v = he.vertex;

            if (v.he === null || he.opposite === null) {
                v.he = he;
            }
        }
    }

    /**
     * Retorna todas as faces incidentes ao vértice `vertex` percorrendo **exclusivamente**
     * os ponteiros da estrutura Half-Edge e tratando aberturas/bordos (`opposite === null`):
     *
     * 1. A partir de `start = vertex.he` (com origem em `vertex`), percorre no sentido anti-horário
     *    via `curr = curr.prev.opposite` (onde `curr.prev` entra em `vertex` e sua oposta sai de `vertex`)
     *    até fechar o ciclo em `start` (vértice interior) ou atingir um bordo (`curr.prev.opposite === null`).
     * 2. Caso tenha atingido um bordo no passo 1, percorre também o sentido horário a partir de `start`
     *    via `curr = curr.opposite.next` até atingir o outro bordo (`curr.opposite === null`), garantindo
     *    que nenhuma face incidente seja omitida mesmo que `vertex.he` não esteja exatamente na extremidade.
     *
     * @param {Vertex} vertex
     * @returns {Face[]} Lista sem repetição das faces incidentes a `vertex`.
     */
    getIncidentFaces(vertex) {
        if (vertex.he === null) {
            return [];
        }

        /** @type {Face[]} */
        const incidentFaces = [];
        /** @type {Set<HalfEdge>} */
        const visitedEdges = new Set();

        const start = vertex.he;
        let curr = start;
        let closedLoop = false;

        // Sentido 1 (CCW em torno do vértice): he -> he.prev.opposite
        while (curr !== null && !visitedEdges.has(curr)) {
            visitedEdges.add(curr);
            if (curr.face !== null) {
                incidentFaces.push(curr.face);
            }

            const nextOut = curr.prev.opposite;
            if (nextOut === start) {
                closedLoop = true;
                break;
            }
            curr = nextOut;
        }

        // Sentido 2 (CW em torno do vértice): só é necessário quando encontramos um bordo.
        if (!closedLoop && start.opposite !== null) {
            curr = start.opposite.next;
            while (curr !== null && !visitedEdges.has(curr)) {
                visitedEdges.add(curr);
                if (curr.face !== null) {
                    incidentFaces.push(curr.face);
                }

                if (curr.opposite === null) {
                    break;
                }
                curr = curr.opposite.next;
            }
        }

        return incidentFaces;
    }

    /**
     * Para cada vértice da malha (ignorando vértices isolados sem faces, onde `v.he === null`),
     * obtém suas faces incidentes via `getIncidentFaces(v)`, acumula as normais geométricas
     * ponderadas pela área `(v1 - v0) × (v2 - v0)` e normaliza o vetor resultante em `v.normal`.
     */
    computeVertexNormals() {
        for (let vid = 0; vid < this.vertices.length; vid++) {
            const v = this.vertices[vid];
            const incidentFaces = this.getIncidentFaces(v);

            if (incidentFaces.length === 0) {
                v.normal[0] = 0.0;
                v.normal[1] = 1.0;
                v.normal[2] = 0.0;
                v.normal[3] = 0.0;
                continue;
            }

            let nx = 0.0;
            let ny = 0.0;
            let nz = 0.0;

            for (let f = 0; f < incidentFaces.length; f++) {
                const he0 = incidentFaces[f].baseHe;
                const p0 = he0.vertex.position;
                const p1 = he0.next.vertex.position;
                const p2 = he0.prev.vertex.position;

                const e1x = p1[0] - p0[0];
                const e1y = p1[1] - p0[1];
                const e1z = p1[2] - p0[2];

                const e2x = p2[0] - p0[0];
                const e2y = p2[1] - p0[1];
                const e2z = p2[2] - p0[2];

                // Produto vetorial (p1 - p0) x (p2 - p0): magnitude = 2 * área do triângulo.
                nx += e1y * e2z - e1z * e2y;
                ny += e1z * e2x - e1x * e2z;
                nz += e1x * e2y - e1y * e2x;
            }

            const length = Math.hypot(nx, ny, nz);
            if (length > 1e-12) {
                v.normal[0] = nx / length;
                v.normal[1] = ny / length;
                v.normal[2] = nz / length;
                v.normal[3] = 0.0;
            } else {
                v.normal[0] = 0.0;
                v.normal[1] = 1.0;
                v.normal[2] = 0.0;
                v.normal[3] = 0.0;
            }
        }
    }

    /**
     * Exporta os buffers planos compatíveis com o contrato `GeometryData` (`contracts.js`).
     *
     * @returns {import('../contracts.js').GeometryData}
     */
    toGeometryData() {
        const vertexCount = this.vertices.length;
        const positions = new Float32Array(vertexCount * 4);
        const normals = new Float32Array(vertexCount * 4);
        const indices = new Uint32Array(this.faces.length * 3);

        for (let vid = 0; vid < vertexCount; vid++) {
            const v = this.vertices[vid];
            const base = vid * 4;
            positions[base] = v.position[0];
            positions[base + 1] = v.position[1];
            positions[base + 2] = v.position[2];
            positions[base + 3] = 1.0;

            normals[base] = v.normal[0];
            normals[base + 1] = v.normal[1];
            normals[base + 2] = v.normal[2];
            normals[base + 3] = 0.0;
        }

        for (let fid = 0; fid < this.faces.length; fid++) {
            const he0 = this.faces[fid].baseHe;
            const iBase = fid * 3;
            indices[iBase] = he0.vertex.id;
            indices[iBase + 1] = he0.next.vertex.id;
            indices[iBase + 2] = he0.prev.vertex.id;
        }

        return {
            positions,
            normals,
            uvs: null,
            indices,
            vertexCount,
        };
    }
}
