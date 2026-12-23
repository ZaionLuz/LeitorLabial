import { expect, it } from 'vitest'
import { codigoDaPessoa, PALAVRAS, POR_SESSAO, situacaoDaPessoa, type Ficha } from './sessao.ts'

const MINUTO = 60_000
const completa = (sessao: number, quando: number): Ficha[] =>
  PALAVRAS.flatMap((palavra) =>
    Array.from({ length: POR_SESSAO }, () => ({ pessoa: 'P01', sessao, palavra, quando })),
  )

it('começa pela sessão 1, com tudo por gravar', () => {
  const situacao = situacaoDaPessoa([], 0)
  expect(situacao).toMatchObject({ tipo: 'gravar', sessao: 1 })
  expect(situacao.tipo === 'gravar' && situacao.faltam['água']).toBe(10)
})

it('continua uma sessão incompleta de onde parou, mesmo dias depois', () => {
  const semUma = completa(1, 0).slice(1)
  const situacao = situacaoDaPessoa(semUma, 1e9)
  expect(situacao).toMatchObject({ sessao: 1, faltam: { água: 1, dor: 0 } })
})

it('só abre a sessão 2 depois de 30 minutos', () => {
  const uma = completa(1, 0)
  expect(situacaoDaPessoa(uma, 10 * MINUTO)).toEqual({ tipo: 'esperar', minutos: 20 })
  expect(situacaoDaPessoa(uma, 30 * MINUTO)).toMatchObject({ tipo: 'gravar', sessao: 2 })
})

it('para depois da sessão 2', () => {
  expect(situacaoDaPessoa([...completa(1, 0), ...completa(2, 1e8)], 1e12)).toEqual({ tipo: 'completa' })
})

it('a pessoa é só um número de 1 a 99', () => {
  expect(codigoDaPessoa(7)).toBe('P07')
  for (const errado of [0, 100, 1.5, NaN]) expect(() => codigoDaPessoa(errado)).toThrow()
})
