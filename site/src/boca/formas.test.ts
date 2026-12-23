import { describe, expect, it } from 'vitest'
import { PALAVRAS, NADA } from '../gravacao/sessao.ts'
import { ARTICULACOES, articular } from './articulacao.ts'
import { FORMAS, pontosDaForma, tracar } from './formas.ts'

describe.each(Object.entries(FORMAS))('boca %s', (_nome, forma) => {
  const pontos = pontosDaForma(forma)

  it('tem 40 pontos, com os cantos nos lugares certos', () => {
    expect(pontos).toHaveLength(40)
    expect(pontos[0][0]).toBeCloseTo(-forma.largura)
    expect(pontos[10][0]).toBeCloseTo(forma.largura)
  })

  it('o lábio de dentro nunca passa do de fora', () => {
    for (let i = 1; i < 10; i++) {
      expect(pontos[i][1]).toBeGreaterThan(pontos[20 + i][1])
      expect(pontos[10 + i][1]).toBeLessThan(pontos[30 + i][1])
    }
  })

  it('vira um desenho sem números quebrados', () => {
    expect(tracar(pontos)).not.toMatch(/NaN|Infinity/)
  })
})

it('há um desenho para cada palavra que se grava, e as sílabas formam a palavra', () => {
  expect(Object.keys(ARTICULACOES)).toEqual(PALAVRAS.filter((p) => p !== NADA))
  for (const [palavra, silabas] of Object.entries(ARTICULACOES)) {
    expect(silabas.map((s) => s.texto).join('')).toBe(palavra)
  }
})

it('a boca começa e termina parada, e passa por todas as sílabas', () => {
  expect(articular('obrigado', 0).forma).toEqual(FORMAS.parada)
  const vistas = new Set<number | null>()
  for (let ms = 0; !articular('obrigado', ms).acabou; ms += 16) vistas.add(articular('obrigado', ms).silaba)
  expect([...vistas]).toEqual([0, 1, 2, 3, null])
  expect(articular('obrigado', 1e6)).toEqual({ forma: FORMAS.parada, silaba: null, acabou: true })
})
