import { afterEach, describe, expect, it, vi } from 'vitest'
import { manterTelaAcesa } from './telaAcesa.ts'

const espera = () => new Promise((r) => setTimeout(r))

function aparelho() {
  const release = vi.fn(async () => {})
  const request = vi.fn(async () => ({ release }))
  vi.stubGlobal('navigator', { wakeLock: { request } })
  return { request, release }
}

afterEach(() => vi.unstubAllGlobals())

describe('tela acesa', () => {
  it('pede a tela acesa e solta depois', async () => {
    const { request, release } = aparelho()
    const soltar = manterTelaAcesa()
    await espera()
    expect(request).toHaveBeenCalledWith('screen')
    expect(release).not.toHaveBeenCalled()
    soltar()
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('solta mesmo se o pedido for atendido depois de desistir', async () => {
    const { release } = aparelho()
    manterTelaAcesa()()
    await espera()
    expect(release).toHaveBeenCalledTimes(1)
  })

  it('não quebra onde não dá para pedir, ou quando o aparelho recusa', async () => {
    vi.stubGlobal('navigator', {})
    manterTelaAcesa()()
    vi.stubGlobal('navigator', { wakeLock: { request: () => Promise.reject(new Error('bateria')) } })
    manterTelaAcesa()()
    await espera()
  })
})
