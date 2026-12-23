import { expect, it } from 'vitest'
import { avaliar, CAMERA_LENTA, POUCA_LUZ, ROSTO_FORA, SEM_ROSTO } from './avisos.ts'

const noCentro = new Float32Array(478 * 3).fill(0.5)

it('não avisa quando está tudo certo ou ainda não mediu a velocidade', () => {
  expect(avaliar(120, noCentro, 30)).toEqual([])
  expect(avaliar(120, noCentro, null)).toEqual([])
})

it('avisa cada problema', () => {
  expect(avaliar(120, noCentro, 12)).toEqual([CAMERA_LENTA])
  expect(avaliar(120, null, 30)).toEqual([SEM_ROSTO])
  expect(avaliar(120, noCentro.map((v, i) => (i === 0 ? 0.01 : v)), 30)).toEqual([ROSTO_FORA])
})

it('no escuro, avisa só da luz: é ela que deixa a câmera lenta', () => {
  expect(avaliar(20, noCentro, 10)).toEqual([POUCA_LUZ])
})
