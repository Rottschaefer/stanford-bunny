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
 * @property {any} shape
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

        const width = this.gpu.canvas.clientWidth || 1024;
        const height = this.gpu.canvas.clientHeight || 768;
        this.camera = new OrbitCamera({
            target: [...SCENE_CONSTANTS.CAMERA_TARGET],
            aspect: width / height,
        });
        this.camera.attachControls(this.gpu.canvas);

        // Uniform global de câmera e luzes (@group(0) @binding(0)).
        this.sceneUniformBuffer = this.gpu.createUniformBuffer(this.sceneUniformData);
        this.sceneBindGroup = this.gpu.createUniformBindGroup(this.program, this.sceneUniformBuffer, 0, 0);

        // Textura branca 1x1 de fallback (@group(2)) para objetos de cor sólida (mesa e Bunny).
        const fallbackTexture = this.gpu.createTextureFromData(
            new Uint8Array([255, 255, 255, 255]),
            { size: [1, 1], format: 'rgba8unorm' },
        );
        const fallbackSampler = this.gpu.createSampler({
            addressModeU: 'repeat',
            addressModeV: 'repeat',
            magFilter: 'linear',
            minFilter: 'linear',
        });
        this.defaultTextureBindGroup = this.gpu.createBindGroup(this.program, [
            { binding: 0, resource: fallbackSampler },
            { binding: 1, resource: fallbackTexture.createView() },
        ], 2);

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

        const objectUniformBuffer = this.gpu.createUniformBuffer(objectUniformData);
        const objectBindGroup = this.gpu.createUniformBindGroup(this.program, objectUniformBuffer, 0, 1);

        let textureBindGroup = this.defaultTextureBindGroup;
        if (material.useTexture) {
            textureBindGroup = material.textureBindGroup ?? this.gpu.createBindGroup(this.program, [
                { binding: 0, resource: material.sampler },
                { binding: 1, resource: material.texture.createView() },
            ], 2);
        }

        return {
            name,
            shape,
            objectUniformData,
            objectUniformBuffer,
            objectBindGroup,
            textureBindGroup,
        };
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
            clearColor: { r: 0.20, g: 0.20, b: 0.20, a: 1.0 },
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
    // Exposto para inspeção/capturas programáticas de ângulos se desejado via DevTools.
    window.__scene = app.scene;
    app.draw();
} catch (error) {
    console.error(error);
    document.body.insertAdjacentHTML('beforeend', `<p>${error.message}</p>`);
}
