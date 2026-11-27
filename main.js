/**
 * @file main.js
 * @owner Integrante A (Pipeline, Câmera & Iluminação)
 * @description Orquestração principal WebGPU: inicializa o canvas com depth buffer,
 * compila o pipeline unificado de Phong (WGSL), carrega uma única vez os objetos dos
 * Integrantes B e C validando `SceneObjectDescriptor` e executa o loop de renderização.
 */

import WebGPU from './lib/webgpu.js';
import {
    SCENE_CONSTANTS,
    SCENE_UNIFORM_FLOATS,
    OBJECT_UNIFORM_FLOATS,
    validateSceneObjectDescriptor,
} from './contracts.js';
import { OrbitCamera } from './core/camera.js';
import {
    createDefaultSceneLighting,
    packSceneUniforms,
    packObjectUniforms,
} from './core/lighting.js';
import phongVertSrc from './core/shaders/phong.vert.js';
import phongFragSrc from './core/shaders/phong.frag.js';
import { createBunnyObject } from './bunny/bunny.js';
import { createTableObject } from './environment/implicit-table.js';
import { createFloorObject } from './environment/floor.js';

/**
 * Representa um objeto já residente na GPU com seu shape e bind groups prontos para `gpu.draw()`.
 *
 * @typedef {Object} RenderableObject
 * @property {string} name
 * @property {ReturnType<import('../lib/webgpu.js').default>} [shape]
 * @property {Float32Array} objectUniformData
 * @property {GPUBuffer} objectUniformBuffer
 * @property {GPUBindGroup} objectBindGroup
 * @property {GPUBindGroup} textureBindGroup
 */

export class Scene {
    /**
     * @param {any} gpu - Instância de `GPUCanvas` retornada por `WebGPU.createCanvas`.
     */
    constructor(gpu) {
        this.gpu = gpu;
        this.program = null;
        this.camera = null;
        this.lighting = createDefaultSceneLighting();

        /** @type {Float32Array} */
        this.sceneUniformData = new Float32Array(SCENE_UNIFORM_FLOATS);
        /** @type {GPUBuffer|null} */
        this.sceneUniformBuffer = null;
        /** @type {GPUBindGroup|null} */
        this.sceneBindGroup = null;

        /** @type {GPUBindGroup|null} Fallback branco 1x1 para objetos sem textura (@group(2)). */
        this.defaultTextureBindGroup = null;

        /** @type {RenderableObject[]} */
        this.renderables = [];
    }

    /**
     * Inicializa o pipeline WGSL, recursos globais de cena e faz upload único das malhas.
     *
     * @returns {Promise<void>}
     */
    async init() {
        // Layout canônico de Vertex Buffers definido em /AGENTS.md (Seção 3.4):
        //   slot 0 -> @location(0) position : float32x4 (stride 16)
        //   slot 1 -> @location(1) normal   : float32x4 (stride 16)
        //   slot 2 -> @location(2) uv       : float32x2 (stride 8)
        this.program = this.gpu.createProgram(phongVertSrc, phongFragSrc, {
            topology: 'triangle-list',
            frontFace: 'ccw',
            cullMode: 'back',
            depth: true,
            depthCompare: 'less',
            buffers: [
                {
                    arrayStride: 4 * 4,
                    attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x4' }],
                },
                {
                    arrayStride: 4 * 4,
                    attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x4' }],
                },
                {
                    arrayStride: 2 * 4,
                    attributes: [{ shaderLocation: 2, offset: 0, format: 'float32x2' }],
                },
            ],
        });

        const aspect = this.gpu.canvas.clientWidth / this.gpu.canvas.clientHeight;
        this.camera = new OrbitCamera({
            target: [...SCENE_CONSTANTS.CAMERA_TARGET],
            aspect,
        });
        this.camera.attachControls(this.gpu.canvas);

        // TODO (Integrante A): Criar `this.sceneUniformBuffer` e `this.sceneBindGroup` (@group(0)),
        // além de `this.defaultTextureBindGroup` (@group(2) com textura RGBA 1x1 branca via `gpu.createTextureFromData`).

        // Carrega os 3 objetos da cena uma única vez na inicialização:
        const descriptors = await Promise.all([
            createFloorObject(this.gpu, this.program),
            createTableObject(),
            createBunnyObject(),
        ]);

        for (const descriptor of descriptors) {
            validateSceneObjectDescriptor(descriptor);
            this.renderables.push(this.uploadSceneObject(descriptor));
        }
    }

    /**
     * Converte um `SceneObjectDescriptor` (CPU) em buffers e bind groups residentes na GPU.
     *
     * @param {import('./contracts.js').SceneObjectDescriptor} descriptor
     * @returns {RenderableObject}
     */
    uploadSceneObject(descriptor) {
        const { name, geometry, modelMatrix, material } = descriptor;
        const uvs = geometry.uvs ?? new Float32Array(geometry.vertexCount * 2);

        const shape = this.gpu.createShape({
            buffers: [geometry.positions, geometry.normals, uvs],
            indices: geometry.indices ?? null,
            indexFormat: 'uint32',
            vertexCount: geometry.vertexCount,
        });

        const objectUniformData = new Float32Array(OBJECT_UNIFORM_FLOATS);
        packObjectUniforms(objectUniformData, modelMatrix, material);

        // TODO (Integrante A): Criar `objectUniformBuffer`, `objectBindGroup` (@group(1))
        // e resolver `textureBindGroup` (@group(2): usar `material.textureBindGroup`, ou montar
        // a partir de `material.sampler` + `material.texture`, ou `this.defaultTextureBindGroup`).
        throw new Error(`Not implemented (Integrante A): uploadSceneObject para "${name}" (shape=${Boolean(shape)}).`);
    }

    /**
     * Atualiza os uniforms globais de câmera/luzes e agenda o desenho dos objetos.
     */
    draw() {
        const view = this.camera.getViewMatrix();
        const projection = this.camera.getProjectionMatrix();
        const eye = this.camera.getEyePosition();

        packSceneUniforms(this.sceneUniformData, view, projection, eye, this.lighting);
        this.gpu.writeBuffer(this.sceneUniformBuffer, this.sceneUniformData);

        for (const item of this.renderables) {
            this.gpu.draw(this.program, item.shape, [
                this.sceneBindGroup,
                item.objectBindGroup,
                item.textureBindGroup,
            ]);
        }
    }
}

class Main {
    async init() {
        this.gpu = await WebGPU.createCanvas('#glcanvas', 1024, 768, {
            clearColor: { r: 0.08, g: 0.10, b: 0.14, a: 1.0 },
            depth: true,
            depthFormat: 'depth24plus',
        });

        this.scene = new Scene(this.gpu);
        await this.scene.init();
    }

    draw() {
        this.gpu.start();
        this.scene.draw();
        this.gpu.finish();
        requestAnimationFrame(this.draw.bind(this));
    }
}

try {
    const app = new Main();
    await app.init();
    app.draw();
} catch (error) {
    console.error(error);
    document.body.insertAdjacentHTML('beforeend', `<p>${error.message}</p>`);
}
