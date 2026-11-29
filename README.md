# Trabalho 2 — Computação Gráfica (TCC00291 - UFF)

Renderização interativa de uma cena 3D em **WebGPU puro + WGSL** (sem bibliotecas externas de renderização), integrando:
1. **Stanford Bunny (`bun_zipper.ply`)** processado via estrutura de dados **Half-Edge** própria com cálculo de normais por vértice percorrendo faces incidentes e tratando arestas de bordo.
2. **Mesa Implícita** extraída via **Marching Cubes** implementado do zero para $F(x, y, z) = \max(x^2 + z^2 - 0.36 - 2.5(y - 0.8)^2, -y, y - 1.6) = 0$.
3. **Chão Texturizado** em $y = 0$ mapeado com repetição UV usando o pacote `1K-JPG` da textura **Tiles074** (ambientCG).
4. **Iluminação de Phong por Fragmento** com duas fontes de luz pontuais fixas na cena e transformação de normais por $(M^{-1})^T$.
5. **Câmera Perspectiva Orbital** orientada continuamente para o centro da cena, com distância controlada pela roda do mouse (`wheel`) e teste de profundidade (`depth24plus`).

---

## 1. Onde Colocar os Assets Obrigatórios

Antes de executar o projeto, baixe e posicione os dois recursos externos exatamente nos caminhos abaixo:

1. **Stanford Bunny (`bun_zipper.ply`):**
   - Fonte: [Stanford 3D Scanning Repository — Bunny (`bunny.tar.gz` -> `reconstruction/bun_zipper.ply`)](https://graphics.stanford.edu/data/3Dscanrep/)
   - Caminho esperado:
     ```text
     assets/models/bun_zipper.ply
     ```

2. **Textura do Chão (`Tiles074` — pacote `1K-JPG`):**
   - Fonte: [ambientCG — Tiles074 (`Tiles074_1K-JPG.zip`)](https://ambientcg.com/view?id=Tiles074)
   - Extraia pelo menos o mapa difuso (`Tiles074_1K-JPG_Color.jpg`) na pasta:
     ```text
     assets/textures/Tiles074_1K-JPG/Tiles074_1K-JPG_Color.jpg
     ```

---

## 2. Como Executar (VS Code + Live Server)

Seguindo a convenção do repositório `mlage/curso-cg` (sem bundlers ou Node.js):

1. Abra a **pasta raiz do repositório (`curso-cg/`)** no [Visual Studio Code](https://code.visualstudio.com/) com a extensão [Live Server](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) instalada.
2. Clique com o botão direito sobre `main.html` e selecione **"Open with Live Server"** (ou acesse `http://127.0.0.1:5500/main.html`).
3. Utilize um navegador compatível com **WebGPU** habilitado (Google Chrome 113+ / Chromium / Microsoft Edge).

### Controles Interativos
- **Roda do Mouse (`Scroll / Wheel`):** aproxima ou afasta a câmera em relação ao centro da cena (região da mesa e do Bunny).
- **Arrastar com o Botão Esquerdo (Auxiliar):** orbita a câmera ao redor do centro da cena (sempre olhando para o centro) para inspeção sob múltiplos ângulos.

---

## 3. Estrutura do Projeto e Material de Referência

- **Organização dos Módulos:**
  - `main.html`, `main.css`, `main.js`, `contracts.js`: ponto de entrada, pipeline WebGPU principal, loop de renderização e contratos compartilhados.
  - `core/`: câmera orbital (`camera.js`), iluminação e uniform buffers (`lighting.js`) e shaders WGSL (`shaders/phong.vert.js`, `shaders/phong.frag.js`).
  - `bunny/`: leitor de arquivos `.ply` (`ply-loader.js`), estrutura *Half-Edge* (`half-edge.js`) e composição do modelo (`bunny.js`).
  - `environment/`: algoritmo *Marching Cubes* (`marching-cubes.js`, `marching-cubes-tables.js`), mesa implícita (`implicit-table.js`) e chão texturizado (`floor.js`).
  - `lib/`: utilitários base da disciplina (`webgpu.js`, `utils.js`).
  - `relatorio/`: relatório técnico em LaTeX/PDF e capturas da cena.
- **Material do Curso (Consulta):** os códigos originais das aulas (`03` a `13d`) do prof. Marcos Lage estão preservados na subpasta [`material-curso/`](./material-curso/) para referência.
