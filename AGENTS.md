# AGENTS.md — Arquitetura, Contratos e Divisão de Trabalho (Trabalho 2 — TCC00291 / UFF)

Este documento define a arquitetura de software, as convenções herdadas do repositório `mlage/curso-cg`, os contratos estritos de interface entre módulos (JavaScript + WebGPU + WGSL) e a divisão de responsabilidades sem conflitos de Git para o **Trabalho 2 de Computação Gráfica**.

Qualquer desenvolvedor ou agente de IA atuando neste repositório **deve** respeitar integralmente as regras e assinaturas especificadas abaixo.

---

## 1. Regras Arquiteturais e Convenções do Repositório

1. **WebGPU Puro + WGSL (Zero Bibliotecas Externas):**
   - É **estritamente proibido** usar Three.js, Babylon.js, glMatrix, twgl, Vite, Webpack ou qualquer biblioteca/bundler externo.
   - Toda renderização deve utilizar a API nativa `navigator.gpu` apoiada pelos utilitários existentes em `lib/webgpu.js` e `lib/utils.js`.
2. **Preservação da Pasta `lib/` e `material-curso/`:**
   - **Não modifique** os arquivos originais em `lib/` (`lib/webgpu.js`, `lib/utils.js`, `lib/half-edge.js`) nem os exemplos de referência em `material-curso/` (`03` a `13d`).
   - A estrutura Half-Edge exigida pelo Trabalho 2 deve ser implementada de forma independente em `bunny/half-edge.js`.
3. **Execução Estática (VS Code + Live Server):**
   - O projeto usa ES Modules nativos do navegador (`<script type="module" src="main.js"></script>`).
   - Todos os `import` devem incluir a extensão `.js` explícita e caminhos relativos válidos (`./lib/webgpu.js`, `./core/camera.js`, etc.).
   - O carregamento de arquivos externos (`.ply`, `.jpg`) deve usar `fetch` ou `gpu.createTextureFromImage` com `new URL('...', import.meta.url)` para funcionar independentemente da porta/raiz servida pelo Live Server.
4. **Convenção de Shaders WGSL:**
   - Seguindo o padrão das aulas (`09`, `13b`, `13d`), cada shader reside em um módulo JS (`*.vert.js` e `*.frag.js`) com `export default /* wgsl */ \`...\`;`.
5. **Sistema de Coordenadas, Matrizes e Orientação de Faces:**
   - Sistema destro (*right-handed*): eixo `+Y` para cima, chão apoiado no plano `y = 0`.
   - Câmera com `createLookAtMat4(eye, at, up, true)` (`rightHanded = true`) combinada com `createPerspectiveMat4(fovy, aspect, near, far)` de `lib/utils.js` (profundidade NDC do WebGPU em `[0, 1]`).
   - Matrizes `4x4` representadas como `Float32Array(16)` em ordem **column-major** (`lib/utils.js`).
   - Posições homogêneas com 4 componentes `(x, y, z, 1.0)` e normais com 4 componentes `(nx, ny, nz, 0.0)`.
   - Triângulos com orientação **anti-horária (`frontFace = 'ccw'`)** vista do exterior da superfície.
6. **Inicialização Única de Geometrias Pesadas:**
   - O parser `.ply` + `HalfEdgeMesh` (Stanford Bunny), a extração de isosuperfície via `MarchingCubes` (mesa implícita) e a malha do chão são executados **uma única vez** na inicialização (`init()`), nunca dentro do loop `draw()`.

---

## 2. Estrutura de Diretórios do Projeto

```text
curso-cg/
├── AGENTS.md                        # Este documento (regras, contratos e responsabilidades)
├── README.md                        # Instruções de execução (Live Server) e instalação dos assets
├── contracts.js                     # JSDoc @typedef compartilhados e validador de contratos em runtime
├── main.html                        # Página HTML principal (#glcanvas)
├── main.css                         # Estilização do canvas (1024x768)
├── main.js                          # Entrypoint WebGPU, criação do pipeline, bindGroups e render loop
├── bunny.png                        # Imagem de referência da cena esperada
├── lib/                             # Utilitários originais da disciplina (SOMENTE LEITURA)
│   ├── half-edge.js
│   ├── utils.js
│   └── webgpu.js
├── material-curso/                  # Códigos originais das aulas 03..13d para consulta (SOMENTE LEITURA)
├── core/                            # [Integrante A] Pipeline, Câmera & Iluminação
│   ├── camera.js                    # Câmera perspectiva orbital orientada ao centro + zoom via wheel
│   ├── lighting.js                  # Duas luzes pontuais fixas e empacotamento dos Uniform Buffers
│   └── shaders/
│       ├── phong.vert.js            # Vertex shader WGSL (MVP, posição mundo, normal via (M^-1)^T, UV)
│       └── phong.frag.js            # Fragment shader WGSL (Phong por fragmento com 2 luzes + textura)
├── bunny/                           # [Integrante B] Stanford Bunny & Half-Edge
│   ├── ply-loader.js                # Parser e loader assíncrono de malhas ASCII .ply
│   ├── half-edge.js                 # Estrutura HalfEdgeMesh própria + normais por vértice com bordos
│   └── bunny.js                     # Construção do SceneObjectDescriptor do Bunny sobre a mesa (y=1.6)
├── environment/                     # [Integrante C] Marching Cubes & Chão Texturizado
│   ├── marching-cubes-tables.js     # Tabelas canônicas EDGE_TABLE[256] e TRI_TABLE[256][16]
│   ├── marching-cubes.js            # Algoritmo Marching Cubes 3D + interpolação linear + normais
│   ├── implicit-table.js            # Função implícita F(x,y,z) da mesa azul e SceneObjectDescriptor
│   └── floor.js                     # Malha do chão (y=0) com UVs repetidos + textura/sampler Tiles074
└── assets/
    ├── models/
    │   └── bun_zipper.ply           # Modelo Stanford Bunny (ver README)
    └── textures/
        └── Tiles074_1K-JPG/
            └── Tiles074_1K-JPG_Color.jpg # Cor difusa ambientCG Tiles074 (pacote 1K-JPG)
```

---

## 3. Contratos de Interface entre os Módulos

Para permitir desenvolvimento paralelo sem acoplamento entre **Integrante A**, **Integrante B** e **Integrante C**, toda comunicação entre os geradores de objetos (`bunny/`, `environment/`) e o motor de renderização (`main.js`, `core/`) obedece aos contratos abaixo (também tipados em `trabalho-02/contracts.js`).

### 3.1 Contrato de Geometria (`GeometryData`)

```js
/**
 * @typedef {Object} GeometryData
 * @property {Float32Array} positions     - Vértices homogêneos [x, y, z, 1, ...], length === 4 * vertexCount
 * @property {Float32Array} normals       - Normais unitárias [nx, ny, nz, 0, ...], length === 4 * vertexCount
 * @property {Float32Array|null} [uvs]    - Coordenadas UV [u, v, ...], length === 2 * vertexCount (se null, o renderizador preenche zeros)
 * @property {Uint32Array|null} [indices] - Índices de triângulos CCW (múltiplo de 3) ou null para draw não-indexado
 * @property {number} vertexCount         - Quantidade total de vértices (positions.length / 4)
 */
```

### 3.2 Contrato de Material e Textura (`MaterialDescriptor`)

```js
/**
 * @typedef {Object} MaterialDescriptor
 * @property {[number, number, number, number]} baseColor - Cor RGBA em [0, 1] (usada como cor difusa sólida ou modulador branco [1,1,1,1] na textura)
 * @property {number} ka                                  - Coeficiente ambiente escalar em [0, 1]
 * @property {number} kd                                  - Coeficiente difuso escalar em [0, 1]
 * @property {number} ks                                  - Coeficiente especular escalar em [0, 1] (discreto p/ mesa e Bunny)
 * @property {number} shininess                           - Expoente de brilho especular de Phong (ex.: 24.0 a 64.0)
 * @property {boolean} useTexture                         - true apenas para o chão texturizado; false para mesa e Bunny
 * @property {GPUTexture|null} [texture]                  - Textura difusa WebGPU (obrigatória quando useTexture === true)
 * @property {GPUSampler|null} [sampler]                  - Sampler WebGPU com repeat (obrigatório quando useTexture === true)
 * @property {GPUBindGroup|null} [textureBindGroup]       - BindGroup do @group(2) já montado (opcional; se ausente, main.js cria a partir de texture/sampler ou fallback branco 1x1)
 */
```

### 3.3 Contrato de Objeto de Cena (`SceneObjectDescriptor`)

Cada módulo de geometria exporta uma função `async` que retorna um `SceneObjectDescriptor`:

```js
/**
 * @typedef {Object} SceneObjectDescriptor
 * @property {string} name                 - Identificador único ('floor' | 'table' | 'bunny')
 * @property {GeometryData} geometry       - Buffers de geometria prontos para upload na GPU
 * @property {Float32Array} modelMatrix    - Matriz 4x4 column-major (Float32Array(16)) local -> mundo
 * @property {MaterialDescriptor} material - Parâmetros Phong e recursos de textura
 */
```

Assinaturas obrigatórias das fábricas consumidas por `main.js`:
- **Integrante B (`bunny/bunny.js`):**
  `export async function createBunnyObject(options = {}) -> Promise<SceneObjectDescriptor>`
- **Integrante C (`environment/implicit-table.js`):**
  `export async function createTableObject(options = {}) -> Promise<SceneObjectDescriptor>`
- **Integrante C (`environment/floor.js`):**
  `export async function createFloorObject(gpu, program = null, options = {}) -> Promise<SceneObjectDescriptor>`

### 3.4 Contrato de Vertex Buffers e Bind Groups no Pipeline WGSL

O pipeline unificado criado em `main.js` utiliza **sempre** o mesmo layout de vértices e grupos de recursos:

#### Vertex Buffers (`vertex.buffers`)
| Slot | `@location` | Atributo | Formato WebGPU | `arrayStride` | Convenção |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `0` | `@location(0)` | `position` | `'float32x4'` | `16` bytes | `(x, y, z, 1.0)` em espaço do objeto |
| `1` | `@location(1)` | `normal` | `'float32x4'` | `16` bytes | `(nx, ny, nz, 0.0)` em espaço do objeto |
| `2` | `@location(2)` | `uv` | `'float32x2'` | `8` bytes | `(u, v)` (`> 1.0` permitido para repetição) |

#### Bind Groups (`@group(0)`, `@group(1)`, `@group(2)`)

1. **`@group(0) @binding(0) var<uniform> scene : SceneUniforms`** — `Float32Array(64)` (**256 bytes**, alinhado a 16 bytes):
   - Floats `0..15` (`mat4x4f`, offset `0`): `view` (matriz de visão `V`)
   - Floats `16..31` (`mat4x4f`, offset `64`): `projection` (matriz perspectiva `P`)
   - Floats `32..35` (`vec4f`, offset `128`): `cameraPosition` (`eye.x, eye.y, eye.z, 1.0` no espaço do mundo)
   - Floats `36..39` (`vec4f`, offset `144`): `ambientLight` (`r, g, b, intensity`)
   - Floats `40..51` (`PointLight`, offset `160`): `lights[0]` (`position: vec4f`, `diffuse: vec4f`, `specular: vec4f` fixos no mundo)
   - Floats `52..63` (`PointLight`, offset `208`): `lights[1]` (`position: vec4f`, `diffuse: vec4f`, `specular: vec4f` fixos no mundo)

2. **`@group(1) @binding(0) var<uniform> object : ObjectUniforms`** — `Float32Array(44)` (**176 bytes**, alinhado a 16 bytes):
   - Floats `0..15` (`mat4x4f`, offset `0`): `model` (matriz de modelo `M`)
   - Floats `16..31` (`mat4x4f`, offset `64`): `normalMatrix` (`(M^-1)^T`, calculada via `createNormalMat4(model)` de `lib/utils.js`)
   - Floats `32..35` (`vec4f`, offset `128`): `baseColor` (`r, g, b, a`)
   - Floats `36..39` (`vec4f`, offset `144`): `materialParams` (`ka, kd, ks, shininess`)
   - Floats `40..43` (`vec4f`, offset `160`): `textureFlags` (`useTexture ? 1.0 : 0.0, 0.0, 0.0, 0.0`)

3. **`@group(2)` — Recursos de Textura 2D:**
   - `@group(2) @binding(0) var colorSampler : sampler;`
   - `@group(2) @binding(1) var colorMap : texture_2d<f32>;`
   - **Nota importante de WGSL:** `textureSample(colorMap, colorSampler, input.uv)` **deve** ser chamada em fluxo de controle uniforme no fragment shader; para objetos sem textura (`useTexture == 0.0`), o renderizador associa uma textura branca `1x1` padrão no `@group(2)` e seleciona entre `baseColor.rgb` e `texSample.rgb` via `mix()`.

### 3.5 Regras Geométricas da Cena (Coerência Espacial)

- **Chão (`floor`):** plano horizontal em `y = 0` (ex.: `x, z ∈ [-8, 8]`), normal `[0, 1, 0, 0]`, textura `Tiles074` repetida via UV.
- **Mesa Implícita (`table`):**
  $$F(x, y, z) = \max\left(x^2 + z^2 - 0.36 - 2.5(y - 0.8)^2,\; -y,\; y - 1.6\right) = 0 \quad (\text{interior } F < 0)$$
  - Domínio amostrado: `[-1.6, 1.6] × [-0.2, 1.8] × [-1.6, 1.6]`.
  - Geometria resultante: hiperboloide de uma folha truncado apoiado exatamente em `y = 0` (raio `1.4`), cintura em `y = 0.8` (raio `0.6`) e tampo circular plano em `y = 1.6` (raio `1.4`).
  - Como `F < 0` no interior e `F > 0` no exterior, o gradiente `∇F` aponta **para fora** da superfície.
- **Stanford Bunny (`bunny`):**
  - Escalonado uniformemente (ex.: altura alvo `~0.85` unidades, cabendo com folga sobre o tampo de raio `1.4`) e transladado via `modelMatrix` de modo que seu centro em `(X, Z)` coincida com `(0, 0)` e sua base mínima `minY` toque exatamente `y = 1.6`.
- **Centro de Interesse da Câmera (`target`):** `[0.0, 1.15, 0.0]` (região entre o tampo da mesa e o Bunny).

---

## 4. Divisão de Responsabilidades e Propriedade de Arquivos (3 Integrantes)

Para **eliminar conflitos de merge no Git**, cada arquivo possui exatamente **um dono**. Nenhum integrante deve editar arquivos de outro integrante sem alinhamento prévio via Pull Request.

| Integrante | Escopo Técnico | Arquivos Exclusivos (Dono) |
| :--- | :--- | :--- |
| **Integrante A**<br>*(Pipeline, Câmera & Iluminação)* | Inicialização WebGPU, depth buffer (`depth24plus`), projeção perspectiva, câmera sempre orientada ao centro com distância controlada por `wheel` (e órbita auxiliar para captura de ângulos), buffers/uniforms de matrizes (`M`, `V`, `P`, `(M^-1)^T`) e 2 luzes pontuais fixas, fallback de textura `1x1` e shaders WGSL de Phong por fragmento. | `main.html`<br>`main.css`<br>`main.js`<br>`core/camera.js`<br>`core/lighting.js`<br>`core/shaders/phong.vert.js`<br>`core/shaders/phong.frag.js` |
| **Integrante B**<br>*(Stanford Bunny & Half-Edge)* | Parser/loader de `bun_zipper.ply`, implementação própria de `HalfEdgeMesh` (`Vertex`, `HalfEdge`, `Face`), travessia real das faces incidentes a cada vértice via ponteiros half-edge tratando corretamente **arestas de bordo** (`opposite === null` nas aberturas da base), normalização das normais por vértice e cálculo da `modelMatrix` (escala + translação para `y = 1.6`). | `bunny/ply-loader.js`<br>`bunny/half-edge.js`<br>`bunny/bunny.js` |
| **Integrante C**<br>*(Marching Cubes & Chão Texturizado)* | Implementação do zero do `MarchingCubes` (tabelas, avaliação na grade em `[-1.6, 1.6] × [-0.2, 1.8] × [-1.6, 1.6]`, interpolação linear nas arestas e cálculo de normais na inicialização) para a superfície implícita `F(x,y,z)` da mesa azul; geração da malha triangular do chão em `y = 0` com UVs repetidos e carregamento/configuração de `Tiles074` (`GPUSampler` com `'repeat'` + `GPUTexture` + `@group(2)` bind group). | `environment/marching-cubes-tables.js`<br>`environment/marching-cubes.js`<br>`environment/implicit-table.js`<br>`environment/floor.js` |

> **Arquivos compartilhados congelados:** `AGENTS.md`, `contracts.js` e `README.md` definem o contrato comum e só devem ser alterados mediante acordo dos 3 integrantes.

### Fluxo de Branches Recomendado
- `feat/pipeline-phong-camera` (Integrante A)
- `feat/bunny-half-edge` (Integrante B)
- `feat/marching-cubes-floor` (Integrante C)

---

## 5. Entregáveis e Checklist de Validação Final

### 5.1 Checklist Técnico (Requisitos Obrigatórios)
- [ ] **Execução Estática:** Projeto abre sem erros no console via VS Code + Live Server em `/main.html` usando apenas WebGPU puro + WGSL.
- [ ] **Composição da Cena:**
  - [ ] Fundo de cor sólida limpa no render pass.
  - [ ] Chão plano de triângulos em `y = 0` com textura `Tiles074` (`1K-JPG`), repetição UV ativa e amostragem usada como cor difusa no fragment shader.
  - [ ] Mesa azul sólida centralizada, apoiada em `y = 0` e com tampo plano em `y = 1.6`.
  - [ ] Stanford Bunny (`bun_zipper.ply`) em cor sólida clara, escalado e apoiado exatamente sobre o centro do tampo (`y = 1.6`), sem flutuar nem atravessar a mesa.
- [ ] **Half-Edge & Bordos (Bunny):**
  - [ ] `HalfEdgeMesh` construída a partir de `bun_zipper.ply` (vértices, faces, semi-arestas e ponteiros `next` / `opposite`).
  - [ ] Normais por vértice obtidas percorrendo efetivamente a estrela de faces incidentes via `HalfEdge`, tratando vértices de bordo (`opposite === null`) sem loop infinito nem perda de faces incidentes.
- [ ] **Marching Cubes (Mesa):**
  - [ ] `F(x, y, z) = max(x^2 + z^2 - 0.36 - 2.5*(y - 0.8)^2, -y, y - 1.6) = 0` com interior `F < 0` avaliada em `[-1.6, 1.6] × [-0.2, 1.8] × [-1.6, 1.6]`.
  - [ ] Interpolação linear nas arestas implementada do zero.
  - [ ] Resolução da grade documentada e suficiente para representar suavemente a curvatura da cintura e o recorte circular do tampo/base, executada uma única vez no `init()`.
- [ ] **Iluminação de Phong por Fragmento:**
  - [ ] Componentes ambiente, difusa e especular calculadas no fragment shader para **duas luzes pontuais fixas no mundo** (verificar que as luzes não giram nem se movem junto com a câmera).
  - [ ] Normais transformadas por `(M^-1)^T`, interpoladas e renormalizadas no fragment shader.
  - [ ] Brilho especular discreto na mesa e no Bunny; ausência de sombras, reflexões ou iluminação global.
- [ ] **Câmera e Profundidade:**
  - [ ] Projeção perspectiva + depth buffer (`depth24plus`) funcionando sem artefatos de oclusão.
  - [ ] Câmera permanentemente orientada para o centro da cena.
  - [ ] Roda do mouse (`wheel`) aproxima e afasta suavemente a câmera do centro da cena (com limites `minRadius` / `maxRadius`).

### 5.2 Entregáveis Documentais e Relatório
- [ ] **Instruções de Execução:** `README.md` revisado com passo a passo para Live Server e localização exata dos assets `bun_zipper.ply` e `Tiles074`.
- [ ] **Justificativa da Resolução do Marching Cubes:** Documentar no relatório o número de células `(nx, ny, nz)` adotado, o tamanho do passo `(dx, dy, dz)`, o número de triângulos gerados e o compromisso entre fidelidade da curvatura/bordas em `y = 0` e `y = 1.6` e tempo de inicialização.
- [ ] **Capturas de Múltiplos Ângulos:** Gerar imagens da cena renderizada sob diferentes distâncias (zoom via mouse wheel) e ângulos de visão evidenciando: (a) visão geral chão + mesa + Bunny, (b) close-up do Bunny apoiado em `y = 1.6` com iluminação suave Half-Edge, (c) curvatura da mesa implícita e brilho especular das 2 luzes fixas, e (d) repetição da textura `Tiles074` no chão.
- [ ] **Relatório Técnico:** Descrever a estrutura Half-Edge e o algoritmo de travessia em vértices de bordo, a formulação do Marching Cubes e cálculo de normais da mesa, o pipeline WebGPU/WGSL de Phong com 2 luzes pontuais e as transformações de modelo/visão/projeção.
