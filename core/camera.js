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
        this.radius = options.radius ?? 5.2;
        this.minRadius = options.minRadius ?? 2.0;
        this.maxRadius = options.maxRadius ?? 15.0;

        // Ângulo inicial em 3/4 elevado, semelhante à composição de referência (bunny.png).
        this.azimuth = options.azimuth ?? 0.35;
        this.elevation = options.elevation ?? 0.34;
        this.minElevation = 0.06;
        this.maxElevation = Math.PI * 0.48;

        this.fovy = options.fovy ?? Math.PI / 4;
        this.aspect = options.aspect ?? (1024 / 768);
        this.near = options.near ?? 0.1;
        this.far = options.far ?? 60.0;

        this.up = [0, 1, 0];

        this._dragging = false;
        this._lastPointerX = 0;
        this._lastPointerY = 0;
    }

    /**
     * Registra o listener obrigatório de `wheel` (controle de distância ao centro da cena)
     * e listeners auxiliares de órbita no elemento `<canvas>`.
     *
     * @param {HTMLCanvasElement} canvas
     */
    attachControls(canvas) {
        if (!canvas) {
            return;
        }

        // Controle obrigatório: roda do mouse aproxima/afasta a câmera mantendo o olhar no centro.
        canvas.addEventListener('wheel', (event) => {
            event.preventDefault();
            const zoomFactor = Math.exp(event.deltaY * 0.0012);
            this.setRadius(this.radius * zoomFactor);
        }, { passive: false });

        // Controle auxiliar: arraste com botão esquerdo orbita ao redor de `this.target`
        // para facilitar inspeção da cena e captura de imagens sob múltiplos ângulos.
        canvas.addEventListener('pointerdown', (event) => {
            if (event.button !== 0) {
                return;
            }
            this._dragging = true;
            this._lastPointerX = event.clientX;
            this._lastPointerY = event.clientY;
            canvas.setPointerCapture?.(event.pointerId);
        });

        canvas.addEventListener('pointermove', (event) => {
            if (!this._dragging) {
                return;
            }
            const dx = event.clientX - this._lastPointerX;
            const dy = event.clientY - this._lastPointerY;
            this._lastPointerX = event.clientX;
            this._lastPointerY = event.clientY;

            const sensitivity = 0.006;
            this.azimuth -= dx * sensitivity;
            this.elevation = Math.max(
                this.minElevation,
                Math.min(this.maxElevation, this.elevation + dy * sensitivity),
            );
        });

        const stopDragging = (event) => {
            if (!this._dragging) {
                return;
            }
            this._dragging = false;
            if (canvas.hasPointerCapture?.(event.pointerId)) {
                canvas.releasePointerCapture(event.pointerId);
            }
        };

        canvas.addEventListener('pointerup', stopDragging);
        canvas.addEventListener('pointercancel', stopDragging);
    }

    /**
     * Atualiza o raio radial respeitando os limites `[minRadius, maxRadius]`.
     *
     * @param {number} radius
     */
    setRadius(radius) {
        this.radius = Math.max(this.minRadius, Math.min(this.maxRadius, radius));
    }

    /**
     * Calcula a posição cartesiana `[x, y, z]` do olho da câmera no espaço do mundo
     * a partir de `(target, radius, azimuth, elevation)`.
     *
     * @returns {[number, number, number]}
     */
    getEyePosition() {
        const cosElev = Math.cos(this.elevation);
        const sinElev = Math.sin(this.elevation);
        const sinAzim = Math.sin(this.azimuth);
        const cosAzim = Math.cos(this.azimuth);

        const x = this.target[0] + this.radius * cosElev * sinAzim;
        const y = Math.max(0.15, this.target[1] + this.radius * sinElev);
        const z = this.target[2] + this.radius * cosElev * cosAzim;

        return [x, y, z];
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
