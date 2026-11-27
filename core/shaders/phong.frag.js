/**
 * @file core/shaders/phong.frag.js
 * @owner Integrante A (Pipeline, Câmera & Iluminação)
 * @description Fragment shader WGSL para o modelo de iluminação de Phong por fragmento
 * (ambiente + difusa + especular) com duas fontes de luz pontuais fixas no mundo e
 * amostragem opcional de textura 2D como cor difusa (para o chão Tiles074).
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

@group(0) @binding(0) var<uniform> scene  : SceneUniforms;
@group(1) @binding(0) var<uniform> object : ObjectUniforms;
@group(2) @binding(0) var colorSampler    : sampler;
@group(2) @binding(1) var colorMap        : texture_2d<f32>;

@fragment
fn main(
  @location(0) worldPosition : vec3f,
  @location(1) worldNormal   : vec3f,
  @location(2) uv            : vec2f,
) -> @location(0) vec4f {
  // Amostragem executada em fluxo de controle uniforme (requisito WGSL):
  let sampledTex = textureSample(colorMap, colorSampler, uv);
  let diffuseAlbedo = mix(object.baseColor.rgb, sampledTex.rgb * object.baseColor.rgb, object.textureFlags.x);

  // TODO (Integrante A):
  // 1. Normalizar worldNormal interpolada (let N = normalize(worldNormal);).
  // 2. Calcular vetor de visão V = normalize(scene.cameraPosition.xyz - worldPosition).
  // 3. Calcular termo ambiente: ka * scene.ambientLight.a * scene.ambientLight.rgb * diffuseAlbedo.
  // 4. Acumular em loop for (var i = 0u; i < 2u; i++) a contribuição difusa e especular
  //    (Phong clássico com reflect(-L, N) ou Blinn-Phong, guardado por dot(N, L) > 0.0)
  //    das duas luzes pontuais fixas scene.lights[i], mantendo brilho especular discreto (ks).
  let _unused = worldPosition + worldNormal + scene.cameraPosition.xyz + object.materialParams.xyz;
  return vec4f(diffuseAlbedo + 0.0 * _unused, 1.0);
}
`;
