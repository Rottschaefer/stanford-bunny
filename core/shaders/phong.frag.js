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
  // Amostragem executada em fluxo de controle uniforme (exigência do WGSL).
  let sampledTex = textureSample(colorMap, colorSampler, uv);
  let diffuseAlbedo = mix(
    object.baseColor.rgb,
    sampledTex.rgb * object.baseColor.rgb,
    object.textureFlags.x,
  );

  let N = normalize(worldNormal);
  let V = normalize(scene.cameraPosition.xyz - worldPosition);

  let ka = object.materialParams.x;
  let kd = object.materialParams.y;
  let ks = object.materialParams.z;
  let shininess = object.materialParams.w;

  // Componente ambiente global.
  var litColor = ka * scene.ambientLight.a * scene.ambientLight.rgb * diffuseAlbedo;

  // Acumulação difusa e especular (modelo clássico de Phong) das duas luzes pontuais fixas no mundo.
  for (var i : u32 = 0u; i < 2u; i = i + 1u) {
    let light = scene.lights[i];
    let L = normalize(light.position.xyz - worldPosition);
    let nDotL = max(0.0, dot(N, L));

    let diffuseTerm = kd * nDotL * light.diffuse.a * light.diffuse.rgb * diffuseAlbedo;

    let R = reflect(-L, N);
    let specFactor = select(0.0, pow(max(0.0, dot(R, V)), shininess), nDotL > 0.0);
    let specularTerm = ks * specFactor * light.specular.a * light.specular.rgb;

    litColor += diffuseTerm + specularTerm;
  }

  return vec4f(clamp(litColor, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;
