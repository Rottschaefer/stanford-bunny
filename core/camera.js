/**
 * @file core/camera.js
 * @owner Integrante A (Pipeline, Câmera & Iluminação)
 * @description Câmera perspectiva em coordenadas esféricas permanentemente orientada para o
 * centro da cena (`target`), com distância radial controlada pela roda do mouse (`wheel`)
 * e suporte auxiliar a rotação orbital para inspeção sob múltiplos ângulos.
 */

import { createLookAtMat4, createPerspectiveMat4 } from '../lib/utils.js';
import { SCENE_CONSTANTS } from '../contracts.js';

/**
 * @typedef {Object} OrbitCameraOptions
 * @property {[number, number, number]} [target] - Ponto central observado pela câmera (default: centro mesa/Bunny).
 * @property {number} [radius]                   - Distância inicial ao centro da cena.
 * @property {number} [minRadius]                - Distância mínima permitida no zoom (evita atravessar o Bunny/mesa).
 * @property {number} [maxRadius]                - Distância máxima permitida no zoom.
 * @property {number} [azimuth]                  - Ângulo horizontal inicial em radianos (em torno de +Y).
 * @property {number} [elevation]                - Ângulo vertical inicial em radianos.
 * @property {number} [fovy]                     - Campo de visão vertical em radianos.
 * @property {number} [aspect]                   - Razão de aspecto (largura / altura).
 * @property {number} [near]                     - Plano de recorte próximo (> 0).
 * @property {number} [far]                      - Plano de recorte distante.
 */

export class OrbitCamera {
    /**
     * @param {OrbitCameraOptions} [options]
     */
    constructor(options = {}) {
        this.target = options.target ?? [...SCENE_CONSTANTS.CAMERA_TARGET];
        this.radius = options.radius ?? 5.5;
        this.minRadius = options.minRadius ?? 2.2;
        this.maxRadius = options.maxRadius ?? 14.0;

        this.azimuth = options.azimuth ?? Math.PI * 0.25;
        this.elevation = options.elevation ?? Math.PI * 0.16;

        this.fovy = options.fovy ?? Math.PI / 4;
        this.aspect = options.aspect ?? (1024 / 768);
        this.near = options.near ?? 0.1;
        this.far = options.far ?? 50.0;

        this.up = [0, 1, 0];
    }

    /**
     * Registra o listener obrigatório de `wheel` (controle de distância ao centro da cena)
     * e listeners auxiliares de órbita no elemento `<canvas>`.
     *
     * @param {HTMLCanvasElement} canvas
     */
    attachControls(canvas) {
        // TODO (Integrante A):
        // 1. Adicionar listener 'wheel' com `{ passive: false }`, chamando `event.preventDefault()`
        //    e ajustando `this.radius` limitado a `[this.minRadius, this.maxRadius]`.
        // 2. (Auxiliar p/ capturas do relatório) Adicionar arraste de ponteiro para variar
        //    `this.azimuth` e `this.elevation` (limitando `elevation` para evitar gimbal flip e abaixo de y=0.05),
        //    mantendo `this.target` sempre fixo no centro da cena.
        void canvas;
    }

    /**
     * Calcula a posição cartesiana `[x, y, z]` do olho da câmera no espaço do mundo
     * a partir de `(target, radius, azimuth, elevation)`.
     *
     * @returns {[number, number, number]}
     */
    getEyePosition() {
        // TODO (Integrante A): Converter coordenadas esféricas relativas a `this.target` em [x, y, z].
        throw new Error('Not implemented (Integrante A): OrbitCamera.getEyePosition');
    }

    /**
     * Retorna a matriz de visão 4x4 column-major (`rightHanded = true`) sempre orientada a `this.target`.
     *
     * @returns {Float32Array}
     */
    getViewMatrix() {
        const eye = this.getEyePosition();
        return createLookAtMat4(eye, this.target, this.up, true);
    }

    /**
     * Retorna a matriz de projeção perspectiva 4x4 column-major compatível com profundidade `[0, 1]` do WebGPU.
     *
     * @returns {Float32Array}
     */
    getProjectionMatrix() {
        return createPerspectiveMat4(this.fovy, this.aspect, this.near, this.far);
    }
}
