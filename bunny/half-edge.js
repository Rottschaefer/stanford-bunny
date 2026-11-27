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
    }

    /**
     * Constrói vértices, faces, ciclos `next`/`prev`, ponteiros `opposite`, referências `vertex.he`
     * e calcula as normais por vértice percorrendo a estrela de faces incidentes.
     *
     * @param {Float32Array|number[]} coords  - Coordenadas `[x, y, z, 1, ...]`.
     * @param {Uint32Array|number[]} indices  - Índices triangulares `[i0, i1, i2, ...]`.
     */
    build(coords, indices) {
        // TODO (Integrante B):
        // 1. Instanciar `Vertex` para cada quádrupla `(x, y, z, 1)` em `coords`.
        // 2. Para cada tripla `(i0, i1, i2)` em `indices`, criar `he0, he1, he2` e `Face`,
        //    encadeando `next` e `prev`.
        // 3. Chamar `this.linkOpposites()`, `this.assignVertexHalfEdges()` e `this.computeVertexNormals()`.
        void coords;
        void indices;
        throw new Error('Not implemented (Integrante B): HalfEdgeMesh.build');
    }

    /**
     * Associa pares de semi-arestas opostas `(u -> v)` e `(v -> u)` em tempo O(E) usando `Map`.
     * Semi-arestas sem par permanecem com `opposite = null` (arestas de bordo).
     */
    linkOpposites() {
        // TODO (Integrante B): Associar `he.opposite` usando chave direcionada `${u},${v}` vs `${v},${u}`.
        throw new Error('Not implemented (Integrante B): HalfEdgeMesh.linkOpposites');
    }

    /**
     * Define `v.he` para cada vértice `v`, priorizando uma semi-aresta de saída na fronteira
     * (por exemplo, onde `he.prev.opposite === null` ou `he.opposite === null`) para facilitar
     * a travessia completa do leque em vértices de bordo.
     */
    assignVertexHalfEdges() {
        // TODO (Integrante B): Atribuir `v.he` tratando prioridade para vértices de bordo.
        throw new Error('Not implemented (Integrante B): HalfEdgeMesh.assignVertexHalfEdges');
    }

    /**
     * Retorna todas as faces incidentes ao vértice `vertex` percorrendo **exclusivamente**
     * os ponteiros da estrutura Half-Edge e tratando aberturas/bordos (`opposite === null`):
     * - Em um vértice interior, o giro `curr = curr.opposite.next` (ou `curr.prev.opposite`) fecha um ciclo.
     * - Em um vértice de bordo, ao atingir `opposite === null` em um sentido, percorre-se também o sentido
     *   inverso a partir de `vertex.he` (usando um `Set` de segurança contra vértices não-variedade).
     *
     * @param {Vertex} vertex
     * @returns {Face[]} Lista sem repetição das faces incidentes a `vertex`.
     */
    getIncidentFaces(vertex) {
        // TODO (Integrante B): Implementar travessia bidirecional na estrela do vértice via Half-Edge.
        void vertex;
        throw new Error('Not implemented (Integrante B): HalfEdgeMesh.getIncidentFaces');
    }

    /**
     * Para cada vértice da malha (ignorando vértices isolados sem faces, onde `v.he === null`),
     * obtém suas faces incidentes via `getIncidentFaces(v)`, acumula as normais geométricas
     * `(v1 - v0) × (v2 - v0)` e normaliza o vetor resultante em `v.normal = [nx, ny, nz, 0]`.
     */
    computeVertexNormals() {
        // TODO (Integrante B): Calcular e normalizar `v.normal` usando `this.getIncidentFaces(v)`.
        throw new Error('Not implemented (Integrante B): HalfEdgeMesh.computeVertexNormals');
    }

    /**
     * Exporta os buffers planos compatíveis com o contrato `GeometryData` (`contracts.js`).
     *
     * @returns {import('../contracts.js').GeometryData}
     */
    toGeometryData() {
        // TODO (Integrante B): Montar e retornar `{ positions, normals, uvs: null, indices, vertexCount }`.
        throw new Error('Not implemented (Integrante B): HalfEdgeMesh.toGeometryData');
    }
}
