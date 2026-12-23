import { expect, test } from 'vitest'
import fixture from '../../../fixtures/movimento.json'
import { medir, responder, sequenciaDaBoca, type Boca, type Exemplo, type Sequencia } from './comparar.ts'

test('prepara o movimento como o Python', () => {
  const s = sequenciaDaBoca(fixture.tempos, fixture.boca as Boca[])!
  expect(s).toHaveLength(fixture.sequencia.length)
  s.forEach((passo, i) => passo.forEach((v, j) => expect(v).toBeCloseTo(fixture.sequencia[i][j], 4)))
})

test('boca parada não vira movimento', () => {
  const parada = fixture.boca[0] as Boca
  expect(sequenciaDaBoca(fixture.tempos, fixture.tempos.map(() => parada))).toBeNull()
})

// movimentos inventados, só para testar o código: não dizem nada sobre o acerto em pessoas
const forma = (onda: number, ruido: number): Sequencia =>
  Array.from({ length: 24 }, (_, i) => [Math.sin((onda * Math.PI * i) / 23) + ruido, 0])
const palavras = ['água', 'dor', 'ajuda', 'banheiro', 'obrigado']
const ensinado: Exemplo[] = palavras.flatMap((palavra, i) =>
  [0, 0.01, -0.01].map((r) => ({ palavra, sequencia: forma(i + 1, r) })),
)

test('mede com um de fora e libera quando separa bem', () => {
  const medida = medir(ensinado)
  expect(medida.media).toBe(1)
  expect(responder(forma(2, 0.005), ensinado, medida.limite)).toMatchObject({ tipo: 'palavra', palavra: 'dor' })
})

test('movimentos iguais ficam abaixo de 60%', () => {
  const iguais = ensinado.map((e) => ({ ...e, sequencia: forma(1, 0) }))
  expect(medir(iguais).media).toBeLessThan(0.6)
})

test('longe de tudo é dúvida, parado ou "nada" não vira palavra', () => {
  const { limite } = medir(ensinado)
  expect(responder(forma(2, 3), ensinado, limite).tipo).toBe('duvida')
  expect(responder(null, ensinado, limite).tipo).toBe('nada')
  const comNada = [...ensinado, { palavra: 'nada', sequencia: forma(9, 0) }]
  expect(responder(forma(9, 0), comNada, limite).tipo).toBe('nada')
})
