/** O que pode atrapalhar a leitura. Os mesmos limites de leitorlabial/avisos.py. */
import type { Imagem, PontosDoRosto } from '../boca/pontos.ts'

export const POUCA_LUZ = 'Pouca luz no rosto. Acenda uma luz à sua frente.'
export const CAMERA_LENTA = 'Câmera lenta: ela perde partes do movimento. Mais luz costuma resolver.'
export const SEM_ROSTO = 'Nenhum rosto na imagem. Fique de frente para a câmera.'
export const ROSTO_FORA = 'Rosto saindo do quadro. Volte para o centro.'

const BRILHO_MINIMO = 60
export const QUADROS_POR_SEGUNDO_MINIMO = 20
const MARGEM = 0.02

function limites(pontos: PontosDoRosto) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < pontos.length; i += 3) {
    x0 = Math.min(x0, pontos[i])
    x1 = Math.max(x1, pontos[i])
    y0 = Math.min(y0, pontos[i + 1])
    y1 = Math.max(y1, pontos[i + 1])
  }
  return { x0, y0, x1, y1 }
}

/** Brilho médio do rosto, de 0 a 255, ou da imagem toda se não houver rosto nela. */
export function medirBrilho({ data, width, height }: Imagem, pontos: PontosDoRosto | null): number {
  let [x0, y0, x1, y1] = [0, 0, width, height]
  if (pontos) {
    const rosto = limites(pontos)
    const dentro = (valor: number, maximo: number) => Math.trunc(Math.min(Math.max(valor, 0), maximo))
    const area = [
      dentro(rosto.x0 * width, width),
      dentro(rosto.y0 * height, height),
      dentro(rosto.x1 * width, width),
      dentro(rosto.y1 * height, height),
    ]
    if (area[2] > area[0] && area[3] > area[1]) [x0, y0, x1, y1] = area
  }
  let soma = 0
  for (let y = y0; y < y1; y++) {
    for (let i = 4 * (y * width + x0); i < 4 * (y * width + x1); i += 4) {
      soma += data[i] + data[i + 1] + data[i + 2]
    }
  }
  return soma / (3 * (x1 - x0) * (y1 - y0))
}

/** `quadrosPorSegundo` é null enquanto não houver quadros suficientes para medir. */
export function avaliar(brilho: number, pontos: PontosDoRosto | null, quadrosPorSegundo: number | null) {
  const avisos: string[] = []
  if (brilho < BRILHO_MINIMO) avisos.push(POUCA_LUZ)
  else if (quadrosPorSegundo !== null && quadrosPorSegundo < QUADROS_POR_SEGUNDO_MINIMO) {
    avisos.push(CAMERA_LENTA)
  }
  if (!pontos) avisos.push(SEM_ROSTO)
  else {
    const { x0, y0, x1, y1 } = limites(pontos)
    if (Math.min(x0, y0) < MARGEM || Math.max(x1, y1) > 1 - MARGEM) avisos.push(ROSTO_FORA)
  }
  return avisos
}
