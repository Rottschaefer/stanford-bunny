/**
 * @file contracts.js
 * @description Definições de tipos JSDoc compartilhados e validador em tempo de execução
 * para garantir consistência estrita entre os módulos dos Integrantes A, B e C.
 *
 * Consulte /AGENTS.md na raiz do repositório antes de alterar qualquer assinatura.
 */

/**
 * Dados de malha geométrica prontos para upload nos buffers de vértice/índice da GPU.
 *
 * @typedef {Object} GeometryData
 * @property {Float32Array} positions     - Posições homogêneas [x, y, z, 1, ...], length === 4 * vertexCount.
 * @property {Float32Array} normals       - Normais por vértice [nx, ny, nz, 0, ...], length === 4 * vertexCount.
 * @property {Float32Array|null} [uvs]    - Coordenadas UV [u, v, ...], length === 2 * vertexCount (opcional; se null, main.js aloca zeros).
 * @property {Uint32Array|null} [indices] - Índices triangulares CCW (length múltiplo de 3) ou null para draw direto.
 * @property {number} vertexCount         - Quantidade de vértices (positions.length / 4).
 */

/**
 * Parâmetros de material de Phong e recursos opcionais de textura difusa 2D.
 *
 * @typedef {Object} MaterialDescriptor
 * @property {[number, number, number, number]} baseColor - Cor base RGBA em [0, 1].
 * @property {number} ka                                  - Coeficiente ambiente escalar em [0, 1].
 * @property {number} kd                                  - Coeficiente difuso escalar em [0, 1].
 * @property {number} ks                                  - Coeficiente especular escalar em [0, 1].
 * @property {number} shininess                           - Expoente de brilho especular de Phong (> 0).
 * @property {boolean} useTexture                         - true se usa textura difusa no @group(2); false para cor sólida.
 * @property {GPUTexture|null} [texture]                  - Textura 2D WebGPU (obrigatória quando useTexture === true).
 * @property {GPUSampler|null} [sampler]                  - Sampler WebGPU (obrigatório quando useTexture === true).
 * @property {GPUBindGroup|null} [textureBindGroup]       - BindGroup do @group(2) pré-criado (opcional).
 */

/**
 * Objeto completo da cena retornado pelas fábricas dos Integrantes B e C e consumido pelo Integrante A.
 *
 * @typedef {Object} SceneObjectDescriptor
 * @property {string} name                 - Nome identificador ('floor' | 'table' | 'bunny').
 * @property {GeometryData} geometry       - Geometria da malha.
 * @property {Float32Array} modelMatrix    - Matriz 4x4 column-major (16 floats) local -> mundo.
 * @property {MaterialDescriptor} material - Descrição do material Phong e textura opcional.
 */

/**
 * Fonte de luz pontual fixa no espaço do mundo.
 *
 * @typedef {Object} PointLightDescriptor
 * @property {[number, number, number, number]} position - Posição no mundo [x, y, z, 1.0].
 * @property {[number, number, number, number]} diffuse  - Cor difusa [r, g, b, intensidade].
 * @property {[number, number, number, number]} specular - Cor especular [r, g, b, intensidade].
 */

/**
 * Configuração global de iluminação da cena (ambiente + 2 luzes pontuais fixas).
 *
 * @typedef {Object} SceneLightingDescriptor
 * @property {[number, number, number, number]} ambient              - Luz ambiente global [r, g, b, intensidade].
 * @property {[PointLightDescriptor, PointLightDescriptor]} lights   - Exatamente duas luzes pontuais fixas no mundo.
 */

/** Constantes de tamanho dos Uniform Buffers (em quantidade de float32). */
export const SCENE_UNIFORM_FLOATS = 64;  // 256 bytes (@group(0) @binding(0))
export const OBJECT_UNIFORM_FLOATS = 44; // 176 bytes (@group(1) @binding(0))

/** Constantes geométricas compartilhadas da composição da cena. */
export const SCENE_CONSTANTS = Object.freeze({
    FLOOR_Y: 0.0,
    TABLE_TOP_Y: 1.6,
    TABLE_TOP_RADIUS: 1.4,
    TABLE_WAIST_Y: 0.8,
    TABLE_WAIST_RADIUS: 0.6,
    CAMERA_TARGET: Object.freeze([0.0, 1.15, 0.0]),
});

/**
 * Valida se um `SceneObjectDescriptor` respeita integralmente o contrato entre módulos.
 * Útil na inicialização da cena para detectar inconsistências imediatamente.
 *
 * @param {SceneObjectDescriptor} descriptor - Objeto produzido por `bunny.js`, `implicit-table.js` ou `floor.js`.
 * @returns {SceneObjectDescriptor} O próprio descritor validado.
 */
export function validateSceneObjectDescriptor(descriptor) {
    if (!descriptor || typeof descriptor !== 'object') {
        throw new TypeError('SceneObjectDescriptor inválido.');
    }

    const { name, geometry, modelMatrix, material } = descriptor;
    if (typeof name !== 'string' || name.length === 0) {
        throw new TypeError('SceneObjectDescriptor.name deve ser uma string não vazia.');
    }

    if (!geometry || !(geometry.positions instanceof Float32Array) || !(geometry.normals instanceof Float32Array)) {
        throw new TypeError(`[${name}] geometry.positions e geometry.normals devem ser Float32Array.`);
    }

    if (!Number.isInteger(geometry.vertexCount) || geometry.vertexCount <= 0) {
        throw new RangeError(`[${name}] geometry.vertexCount deve ser um inteiro positivo.`);
    }

    if (geometry.positions.length !== 4 * geometry.vertexCount) {
        throw new RangeError(`[${name}] positions.length (${geometry.positions.length}) !== 4 * vertexCount (${4 * geometry.vertexCount}).`);
    }

    if (geometry.normals.length !== 4 * geometry.vertexCount) {
        throw new RangeError(`[${name}] normals.length (${geometry.normals.length}) !== 4 * vertexCount (${4 * geometry.vertexCount}).`);
    }

    if (geometry.uvs != null) {
        if (!(geometry.uvs instanceof Float32Array) || geometry.uvs.length !== 2 * geometry.vertexCount) {
            throw new RangeError(`[${name}] geometry.uvs deve ser null ou Float32Array de tamanho 2 * vertexCount.`);
        }
    }

    if (geometry.indices != null) {
        if (!(geometry.indices instanceof Uint32Array) || geometry.indices.length === 0 || geometry.indices.length % 3 !== 0) {
            throw new RangeError(`[${name}] geometry.indices deve ser null ou Uint32Array com tamanho múltiplo de 3.`);
        }
    }

    if (!(modelMatrix instanceof Float32Array) || modelMatrix.length !== 16) {
        throw new TypeError(`[${name}] modelMatrix deve ser um Float32Array(16) column-major.`);
    }

    if (!material || !Array.isArray(material.baseColor) || material.baseColor.length !== 4) {
        throw new TypeError(`[${name}] material.baseColor deve ser um array [r, g, b, a].`);
    }

    if (material.useTexture && (!material.texture || !material.sampler)) {
        throw new Error(`[${name}] material com useTexture=true exige material.texture e material.sampler.`);
    }

    return descriptor;
}
