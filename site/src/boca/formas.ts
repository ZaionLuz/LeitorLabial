/**
 * Bocas desenhadas: ilustram os movimentos e não vêm de ninguém. As medidas são em distâncias entre
 * os olhos, como nos pontos normalizados, e os 40 pontos seguem a ordem de `BOCA`.
 */
import { POR_CONTORNO } from './pontos.ts'

export type Ponto = readonly [x: number, y: number]

export interface Forma {
  /** Do meio até o canto. */
  largura: number
  abertura: number
  /** A espessura dos lábios. */
  labio: number
  /** 0: esticada, com cantos em ponta. 1: arredondada, em bico. */
  bico: number
}

export const FORMAS = {
  parada: { largura: 0.3, abertura: 0.004, labio: 0.075, bico: 0 },
  apertada: { largura: 0.305, abertura: 0, labio: 0.045, bico: 0 },
  a: { largura: 0.285, abertura: 0.24, labio: 0.07, bico: 0.35 },
  e: { largura: 0.32, abertura: 0.12, labio: 0.065, bico: 0.1 },
  i: { largura: 0.35, abertura: 0.06, labio: 0.058, bico: 0 },
  o: { largura: 0.2, abertura: 0.17, labio: 0.085, bico: 0.9 },
  u: { largura: 0.145, abertura: 0.055, labio: 0.1, bico: 1 },
} satisfies Record<string, Forma>

export type NomeDaForma = keyof typeof FORMAS

/** Metade do contorno: o ponto `i`, de 0 a 10, entre um canto e o outro. */
const METADE = POR_CONTORNO / 2
const lugar = (i: number) => -Math.cos((Math.PI * i) / METADE)

export function pontosDaForma({ largura, abertura, labio, bico }: Forma): Ponto[] {
  const curva = (u: number) => (1 - bico) * (1 - u * u) + bico * Math.sqrt(1 - u * u)
  const espessura = (u: number) => labio * Math.sqrt(1 - u * u)
  // o arco do cupido: o lábio de cima desce no meio, entre duas pontas
  const arco = (u: number) => {
    const longe = Math.abs(Math.abs(u) - 0.31)
    return 1 - 0.3 * Math.max(0, 1 - Math.abs(u) / 0.3) + 0.22 * Math.max(0, 1 - longe / 0.3)
  }
  const deDentro = largura - 0.3 * labio
  const baixo = (u: number) => 0.68 * abertura * curva(u)
  const cima = (u: number) => -0.32 * abertura * curva(u)

  const fora: Ponto[] = []
  const dentro: Ponto[] = []
  for (let i = 0; i < METADE; i++) {
    const u = lugar(i)
    fora.push([largura * u, baixo(u) + 1.3 * espessura(u)])
    dentro.push([deDentro * u, baixo(u)])
  }
  for (let i = 0; i < METADE; i++) {
    const u = -lugar(i)
    fora.push([largura * u, cima(u) - espessura(u) * arco(u)])
    dentro.push([deDentro * u, cima(u)])
  }
  return [...fora, ...dentro]
}

export function misturar(de: Forma, para: Forma, parte: number): Forma {
  const entre = (campo: keyof Forma) => de[campo] + (para[campo] - de[campo]) * parte
  return {
    largura: entre('largura'),
    abertura: entre('abertura'),
    labio: entre('labio'),
    bico: entre('bico'),
  }
}

/** Uma curva suave que passa por todos os pontos, de um canto ao outro. */
function curvaPor(pontos: readonly Ponto[]) {
  const n = (valor: number) => valor.toFixed(4)
  let caminho = ''
  for (let i = 0; i + 1 < pontos.length; i++) {
    const antes = pontos[i - 1] ?? pontos[i]
    const [de, para] = [pontos[i], pontos[i + 1]]
    const depois = pontos[i + 2] ?? para
    caminho +=
      `C${n(de[0] + (para[0] - antes[0]) / 6)} ${n(de[1] + (para[1] - antes[1]) / 6)} ` +
      `${n(para[0] - (depois[0] - de[0]) / 6)} ${n(para[1] - (depois[1] - de[1]) / 6)} ${n(para[0])} ${n(para[1])}`
  }
  return caminho
}

/** O desenho dos lábios, com um vão no meio, a partir dos 40 pontos: inventados ou da câmera. */
export function tracar(pontos: readonly Ponto[]) {
  return [0, POR_CONTORNO]
    .map((inicio) => {
      const volta = pontos.slice(inicio, inicio + POR_CONTORNO)
      const [x, y] = volta[0]
      // os cantos ficam em ponta: cada lábio é uma curva própria
      const baixo = curvaPor(volta.slice(0, METADE + 1))
      const cima = curvaPor([...volta.slice(METADE), volta[0]])
      return `M${x.toFixed(4)} ${y.toFixed(4)}${baixo}${cima}Z`
    })
    .join('')
}
