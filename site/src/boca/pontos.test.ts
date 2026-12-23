import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { avaliar, medirBrilho } from '../camera/avisos.ts'
import { LADO_DO_RECORTE, normalizar, recortar, type Imagem } from './pontos.ts'

interface Caso {
  pontos: number[]
  normalizados: [number, number][]
  recorte: number[]
  brilho: number
  avisos: string[]
}
const { largura, altura, casos } = JSON.parse(
  readFileSync(new URL('../../../fixtures/boca.json', import.meta.url), 'utf8'),
) as { largura: number; altura: number; casos: Caso[] }

function montarImagem(): Imagem {
  const data = new Uint8ClampedArray(4 * largura * altura)
  for (let y = 0; y < altura; y++) {
    for (let x = 0; x < largura; x++) {
      data.set(
        [90 + 80 * Math.sin(x / 40), 110 + 60 * Math.cos(y / 30), 60 + 40 * Math.sin((x + y) / 50), 255].map(
          Math.floor,
        ),
        4 * (y * largura + x),
      )
    }
  }
  return { data, width: largura, height: altura }
}
const imagem = montarImagem()

describe.each(casos.map((caso, i) => [i, caso] as const))('igual ao Python, pose %i', (_i, caso) => {
  const pontos = new Float32Array(caso.pontos)

  it('normaliza', () => {
    normalizar(pontos, largura, altura).forEach(([x, y], i) => {
      expect(x).toBeCloseTo(caso.normalizados[i][0], 5)
      expect(y).toBeCloseTo(caso.normalizados[i][1], 5)
    })
  })

  it('recorta a boca', () => {
    const recorte = recortar(imagem, pontos)
    caso.recorte.forEach((esperado, i) => {
      const linha = 8 * Math.floor(i / 12)
      const coluna = 8 * (i % 12)
      // o OpenCV arredonda no caminho: até 2 níveis de cinza em 255
      expect(Math.abs(recorte[linha * LADO_DO_RECORTE + coluna] - esperado)).toBeLessThanOrEqual(2)
    })
  })

  it('mede a luz e avisa', () => {
    const brilho = medirBrilho(imagem, pontos)
    expect(brilho).toBeCloseTo(caso.brilho, 3)
    expect(avaliar(brilho, pontos, 30)).toEqual(caso.avisos)
  })
})

it('recusa pontos no formato errado', () => {
  expect(() => normalizar(new Float32Array(63), largura, altura)).toThrow('478')
})
