/**
 * Os pontos da boca, a normalização e o recorte: a mesma conta de leitorlabial/boca.py.
 * fixtures/boca.json garante que os dois lados dão o mesmo resultado.
 */

export const TOTAL_DE_PONTOS = 478

// Cada contorno é uma volta completa, começando no canto direito da boca da pessoa.
const LABIO_DE_FORA = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185,
]
const LABIO_DE_DENTRO = [
  78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191,
]
export const BOCA = [...LABIO_DE_FORA, ...LABIO_DE_DENTRO]
/** Quantos pontos tem cada contorno. */
export const POR_CONTORNO = 20

const OLHO_DIREITO = 33
const OLHO_ESQUERDO = 263
const BASE_DO_NARIZ = 2

export const LADO_DO_RECORTE = 96
const CENTRO_DO_RECORTE = { x: 0, y: 0.35 }

/** Os 478 pontos em fila: x, y e z do primeiro, x, y e z do segundo… De 0 a 1, como o MediaPipe devolve. */
export type PontosDoRosto = Float32Array

export interface Imagem {
  /** RGBA, como o `getImageData` devolve. */
  data: Uint8ClampedArray
  width: number
  height: number
}

/** O que tira do rosto a inclinação e o tamanho. Tudo em pixels da imagem. */
function referencia(pontos: PontosDoRosto, largura: number, altura: number) {
  if (pontos.length !== TOTAL_DE_PONTOS * 3) {
    throw new Error(`esperados ${TOTAL_DE_PONTOS} pontos com x, y e z; recebidos ${pontos.length} números`)
  }
  // o z usa mais ou menos a escala do x
  const em = (i: number) =>
    [pontos[3 * i] * largura, pontos[3 * i + 1] * altura, pontos[3 * i + 2] * largura] as const
  const [xd, yd, zd] = em(OLHO_DIREITO)
  const [xe, ye, ze] = em(OLHO_ESQUERDO)
  const escala = Math.hypot(xe - xd, ye - yd, ze - zd)
  if (escala === 0) throw new Error('os dois olhos estão no mesmo lugar')
  const angulo = Math.atan2(ye - yd, xe - xd)
  return { em, nariz: em(BASE_DO_NARIZ), cosseno: Math.cos(angulo), seno: Math.sin(angulo), escala }
}

/**
 * Os 40 pontos da boca, em [x, y], sem a posição, o tamanho e a inclinação do rosto: a base do nariz
 * é a origem e a distância entre os olhos vale 1.
 */
export function normalizar(pontos: PontosDoRosto, largura: number, altura: number): [number, number][] {
  const { em, nariz, cosseno, seno, escala } = referencia(pontos, largura, altura)
  return BOCA.map((i) => {
    const [px, py] = em(i)
    const x = px - nariz[0]
    const y = py - nariz[1]
    return [(cosseno * x + seno * y) / escala, (cosseno * y - seno * x) / escala]
  })
}

/** A região da boca em tons de cinza, com a mesma normalização dos pontos. */
export function recortar(imagem: Imagem, pontos: PontosDoRosto): Uint8Array {
  const { data, width, height } = imagem
  const { nariz, cosseno, seno, escala } = referencia(pontos, width, height)
  const cinza = (x: number, y: number) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return 0
    const i = 4 * (y * width + x)
    return 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]
  }
  const recorte = new Uint8Array(LADO_DO_RECORTE ** 2)
  for (let linha = 0; linha < LADO_DO_RECORTE; linha++) {
    const v = (linha / LADO_DO_RECORTE - 0.5 + CENTRO_DO_RECORTE.y) * escala
    for (let coluna = 0; coluna < LADO_DO_RECORTE; coluna++) {
      const u = (coluna / LADO_DO_RECORTE - 0.5 + CENTRO_DO_RECORTE.x) * escala
      // volta do recorte para a imagem e mistura os quatro pixels vizinhos
      const x = nariz[0] + cosseno * u - seno * v
      const y = nariz[1] + seno * u + cosseno * v
      const x0 = Math.floor(x)
      const y0 = Math.floor(y)
      const fx = x - x0
      const fy = y - y0
      const cima = cinza(x0, y0) * (1 - fx) + cinza(x0 + 1, y0) * fx
      const baixo = cinza(x0, y0 + 1) * (1 - fx) + cinza(x0 + 1, y0 + 1) * fx
      recorte[linha * LADO_DO_RECORTE + coluna] = Math.round(cima * (1 - fy) + baixo * fy)
    }
  }
  return recorte
}
