/**
 * @file core/shaders/phong.vert.js
 * @owner Integrante A (Pipeline, Câmera & Iluminação)
 * @description Vertex shader WGSL unificado: transforma vértices por `P * V * M`,
 * calcula posição no espaço do mundo, transforma normais por `(M^-1)^T` e repassa UVs.
 */

export default /* wgsl */ `
struct PointLight {
  position : vec4f,
  diffuse  : vec4f,
  specular : vec4f,
};

struct SceneUniforms {
  view           : mat4x4f,
  projection     : mat4x4f,
  cameraPosition : vec4f,
  ambientLight   : vec4f,
  lights         : array<PointLight, 2>,
};

struct ObjectUniforms {
  model          : mat4x4f,
  normalMatrix   : mat4x4f,
  baseColor      : vec4f,
  materialParams : vec4f, // (ka, kd, ks, shininess)
  textureFlags   : vec4f, // (useTexture, 0, 0, 0)
};

struct VertexOutput {
  @builtin(position) clipPosition : vec4f,
  @location(0) worldPosition      : vec3f,
  @location(1) worldNormal        : vec3f,
  @location(2) uv                 : vec2f,
};

@group(0) @binding(0) var<uniform> scene  : SceneUniforms;
@group(1) @binding(0) var<uniform> object : ObjectUniforms;

@vertex
fn main(
  @location(0) position : vec4f,
  @location(1) normal   : vec4f,
  @location(2) uv       : vec2f,
) -> VertexOutput {
  // TODO (Integrante A):
  // 1. Calcular worldPos = object.model * position.
  // 2. Projetar em clip space: scene.projection * scene.view * worldPos.
  // 3. Transformar normal pela matriz normal (M^-1)^T: (object.normalMatrix * normal).xyz
  //    (sem normalizar obrigatoriamente apenas no vértice — a normalização final ocorre no fragment shader).
  // 4. Repassar coordenadas uv para o fragment shader.
  let worldPos = object.model * position;

  var output : VertexOutput;
  output.clipPosition  = scene.projection * scene.view * worldPos;
  output.worldPosition = worldPos.xyz;
  output.worldNormal   = (object.normalMatrix * normal).xyz;
  output.uv            = uv;
  return output;
}
`;
