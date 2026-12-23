// Põe em public/ o WebAssembly do MediaPipe e o modelo do rosto, para o site não buscar nada em CDN.
import { cpSync, existsSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const caminho = (relativo) => fileURLToPath(new URL(relativo, import.meta.url))

// o modelo é o mesmo do programa em Python, baixado e conferido por ele
const modelo = caminho('../../modelos/face_landmarker.task')
if (!existsSync(modelo)) {
  console.error('Falta o modelo do rosto. Na pasta do projeto, rode: python -m leitorlabial.baixar_modelo')
  process.exit(1)
}
rmSync(caminho('../public/modelo'), { recursive: true, force: true })
cpSync(modelo, caminho('../public/modelo/face_landmarker.task'))

const wasm = caminho('../public/wasm')
rmSync(wasm, { recursive: true, force: true })
// a outra variante é para navegadores sem SIMD, de antes de 2021
for (const nome of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) {
  cpSync(caminho(`../node_modules/@mediapipe/tasks-vision/wasm/${nome}`), `${wasm}/${nome}`)
}
