import { expect, it } from 'vitest'
import { criarRelogio } from './velocidade.ts'

it('mede os quadros por segundo depois dos primeiros', () => {
  const marcar = criarRelogio()
  const medidas = Array.from({ length: 60 }, (_, i) => marcar(5000 + i * 50))
  expect(medidas[29].quadrosPorSegundo).toBeNull()
  expect(medidas[59].quadrosPorSegundo).toBeCloseTo(20)
  expect(medidas[59].tempoMs).toBe(59 * 50)
})

it('o tempo sempre cresce, mesmo se dois quadros vierem com o mesmo instante', () => {
  const marcar = criarRelogio()
  expect([10, 10, 10.2, 43].map((t) => marcar(t).tempoMs)).toEqual([0, 1, 2, 33])
})
