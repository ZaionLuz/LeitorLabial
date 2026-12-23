import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SEM_ROSTO } from '../camera/avisos.ts'
import type { Leitura } from '../camera/useCamera.ts'
import { problema, Roteiro, sortearOrdem, textos, type Item } from './roteiro.ts'
import { NADA } from './sessao.ts'

const leitura = (mudar: Partial<Leitura> = {}): Leitura => ({
  largura: 640,
  altura: 480,
  tempoMs: 0,
  pontos: null,
  boca: null,
  recorte: null,
  avisos: [],
  quadrosPorSegundo: 30,
  delegado: 'GPU',
  ...mudar,
})
const AGUA: Item = { palavra: 'água', instrucao: 'Articule sem som' }
const DOR: Item = { palavra: 'dor', instrucao: 'Articule sem som' }

describe('ordem', () => {
  it('tem uma de cada palavra por rodada, e só o que falta', () => {
    const ordem = sortearOrdem({ água: 2, dor: 1, [NADA]: 2 })
    expect(ordem.map((i) => i.palavra).slice(0, 3).sort()).toEqual(['dor', NADA, 'água'].sort())
    expect(ordem.map((i) => i.palavra).slice(3).sort()).toEqual([NADA, 'água'].sort())
  })

  it('usa todas as instruções do "nada"', () => {
    expect(new Set(sortearOrdem({ [NADA]: 5 }).map((i) => i.instrucao)).size).toBe(5)
  })
})

describe('conferência', () => {
  const muitas = (quantas: number, comAviso = 0) =>
    Array.from({ length: quantas }, (_, i) => leitura({ avisos: i < comAviso ? [SEM_ROSTO] : [] }))

  it('aceita um aviso passageiro e recusa um que durou', () => {
    expect(problema(muitas(75, 7))).toBeNull()
    expect(problema(muitas(75, 8))).toBe(SEM_ROSTO)
  })

  it('recusa quando a câmera travou', () => {
    expect(problema(muitas(39))).toMatch('travou')
    expect(problema([])).toMatch('travou')
  })
})

describe('sessão', () => {
  let agora: number
  let roteiro: Roteiro
  const salvar = vi.fn<(item: Item, leituras: Leitura[]) => Promise<string>>()
  const apagar = vi.fn<(nome: string) => Promise<void>>()

  /** Deixa o tempo passar a 30 quadros por segundo e espera o que foi salvo. */
  async function filmar(ms: number, mudar: Partial<Leitura> = {}) {
    for (const fim = agora + ms; agora < fim; ) {
      agora += 33
      roteiro.ler(agora, leitura(mudar))
    }
    await Promise.resolve()
    await Promise.resolve()
  }

  beforeEach(() => {
    agora = 1000
    salvar.mockReset().mockResolvedValue('um-nome')
    apagar.mockReset().mockResolvedValue()
    roteiro = new Roteiro([AGUA, DOR], { salvar, apagar })
  })

  it('conta, grava 2,5 segundos, salva e segue para a próxima', async () => {
    await filmar(100)
    expect(roteiro.fase).toBe('contando')
    expect(textos(roteiro, agora).linha).toBe('Comece em 3')
    await filmar(3000)
    expect(roteiro.fase).toBe('gravando')
    await filmar(2500)
    expect(salvar).toHaveBeenCalledOnce()
    const [item, leituras] = salvar.mock.calls[0]
    expect(item).toEqual(AGUA)
    expect(leituras.length).toBeGreaterThan(70)
    expect(roteiro.fase).toBe('salva')
    expect(roteiro.item).toEqual(DOR)
    await filmar(7000)
    expect(salvar).toHaveBeenCalledTimes(2)
    await filmar(1000)
    expect(roteiro.fase).toBe('fim')
  })

  it('um aviso na contagem faz recomeçar', async () => {
    await filmar(2000)
    await filmar(40, { avisos: [SEM_ROSTO] })
    expect(roteiro.fase).toBe('esperando')
  })

  it('sem rosto durante a gravação, recusa e pede a mesma palavra', async () => {
    await filmar(3200)
    await filmar(2500, { avisos: [SEM_ROSTO] })
    expect(roteiro.fase).toBe('recusada')
    expect(roteiro.item).toEqual(AGUA)
    expect(salvar).not.toHaveBeenCalled()
  })

  it('se os quadros pararem de chegar, recusa em vez de ficar esperando', async () => {
    await filmar(3200)
    roteiro.passar(agora + 3000)
    expect(roteiro.fase).toBe('recusada')
  })

  it('pausar descarta a gravação pela metade', async () => {
    await filmar(4000)
    roteiro.pausar(agora)
    await filmar(5000)
    expect(roteiro.fase).toBe('pausada')
    expect(salvar).not.toHaveBeenCalled()
    roteiro.continuar(agora)
    await filmar(6000)
    expect(salvar.mock.calls[0][1].length).toBeLessThan(80)
  })

  it('uma pausa pedida enquanto salva vale depois de salvar', async () => {
    let terminar: (nome: string) => void = () => {}
    salvar.mockReturnValue(new Promise((resolve) => (terminar = resolve)))
    await filmar(5700)
    expect(roteiro.fase).toBe('salvando')
    roteiro.pausar(agora)
    terminar('nome')
    await filmar(40)
    expect(roteiro.fase).toBe('pausada')
    expect(roteiro.item).toEqual(DOR)
  })

  it('se não conseguir salvar, pausa, explica e mantém a palavra', async () => {
    salvar.mockRejectedValue(new Error('Sem espaço'))
    await filmar(5700)
    expect(roteiro.fase).toBe('pausada')
    expect(textos(roteiro, agora).linha).toMatch('Sem espaço')
    expect(roteiro.item).toEqual(AGUA)
  })

  it('desfazer apaga a última e pede a palavra de novo, uma vez só', async () => {
    await filmar(5700)
    expect(roteiro.ultima?.item).toEqual(AGUA)
    expect(roteiro.ultima?.leituras).toBe(salvar.mock.calls[0][1])
    await roteiro.desfazer(agora)
    expect(apagar).toHaveBeenCalledExactlyOnceWith('um-nome')
    expect(roteiro.item).toEqual(AGUA)
    expect(roteiro.podeDesfazer).toBe(false)
    expect(roteiro.ultima).toBeNull()
  })

  it('para o "nada", mostra a instrução no lugar da palavra', () => {
    const nada = new Roteiro([{ palavra: NADA, instrucao: 'Sorria' }], { salvar, apagar })
    expect(textos(nada, 0).titulo).toBe('Sorria')
  })
})
