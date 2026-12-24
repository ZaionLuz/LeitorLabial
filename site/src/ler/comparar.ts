/**
 * Compara o movimento da boca com os exemplos que a própria pessoa ensinou.
 * O preparo do movimento é o mesmo de leitorlabial/movimento.py e exemplos.py
 * (fixtures/movimento.json garante); a comparação é por DTW, que tolera falar mais depressa ou devagar.
 */
import { NADA, PALAVRAS } from '../gravacao/sessao.ts'

const VELOCIDADE_MINIMA = 0.08
const PAUSA_DENTRO_DA_PALAVRA_MS = 600
const DURACAO_MINIMA_MS = 200
const FOLGA_MS = 100
const QUADROS_DA_MEDIA = 5
export const PASSOS = 24

export type Boca = [number, number][]
/** PASSOS momentos, cada um com x e y dos 40 pontos. */
export type Sequencia = number[][]
export interface Exemplo {
  palavra: string
  sequencia: Sequencia
}

/** Velocidade média dos pontos em cada quadro, em distâncias entre os olhos por segundo. */
function velocidade(tempos: readonly number[], quadros: readonly number[][]) {
  if (quadros.length < 2) return quadros.map(() => 0)
  const borda = Math.floor(QUADROS_DA_MEDIA / 2)
  const suave = quadros.map((quadro, i) =>
    quadro.map((_, j) => {
      let soma = 0
      for (let k = i - borda; k <= i + borda; k++) {
        soma += quadros[Math.min(quadros.length - 1, Math.max(0, k))][j]
      }
      return soma / QUADROS_DA_MEDIA
    }),
  )
  const rapidez = suave.slice(1).map((quadro, i) => {
    let andou = 0
    for (let j = 0; j < quadro.length; j += 2) {
      andou += Math.hypot(quadro[j] - suave[i][j], quadro[j + 1] - suave[i][j + 1])
    }
    return andou / (quadro.length / 2) / ((tempos[i + 1] - tempos[i]) / 1000)
  })
  return [rapidez[0], ...rapidez]
}

/** [primeiro, último + 1] do maior trecho com movimento, ou null se a boca ficou parada. */
function acharTrecho(tempos: readonly number[], quadros: readonly number[][]): [number, number] | null {
  const trechos: number[][] = []
  velocidade(tempos, quadros).forEach((v, i) => {
    if (v <= VELOCIDADE_MINIMA) return
    const atual = trechos.at(-1)
    if (atual && tempos[i] - tempos[atual.at(-1)!] <= PAUSA_DENTRO_DA_PALAVRA_MS) atual.push(i)
    else trechos.push([i])
  })
  if (!trechos.length) return null
  const duracao = (t: number[]) => tempos[t.at(-1)!] - tempos[t[0]]
  const maior = trechos.reduce((a, b) => (duracao(b) > duracao(a) ? b : a))
  const inicio = tempos[maior[0]]
  const fim = tempos[maior.at(-1)!]
  if (fim - inicio < DURACAO_MINIMA_MS) return null
  const dentro = tempos.flatMap((t, i) => (t >= inicio - FOLGA_MS && t <= fim + FOLGA_MS ? [i] : []))
  return [dentro[0], dentro.at(-1)! + 1]
}

/** O trecho com movimento em PASSOS momentos, sem a média; null se a boca não se mexeu. */
export function sequenciaDaBoca(tempos: readonly number[], bocas: readonly Boca[]): Sequencia | null {
  const quadros = bocas.map((b) => b.flat())
  const trecho = acharTrecho(tempos, quadros)
  if (!trecho) return null
  const t = tempos.slice(...trecho)
  const v = quadros.slice(...trecho)
  let i = 0
  const fixa = Array.from({ length: PASSOS }, (_, passo) => {
    const momento = t[0] + ((t.at(-1)! - t[0]) * passo) / (PASSOS - 1)
    while (i < t.length - 2 && t[i + 1] < momento) i++
    const parte = Math.min(1, Math.max(0, (momento - t[i]) / (t[i + 1] - t[i])))
    return v[i].map((valor, j) => valor + (v[i + 1][j] - valor) * parte)
  })
  // sem a média do trecho sobra o movimento, e não o formato da boca
  const media = fixa[0].map((_, j) => fixa.reduce((soma, q) => soma + q[j], 0) / PASSOS)
  return fixa.map((q) => q.map((valor, j) => valor - media[j]))
}

/** Quanto um momento pode se adiantar ou atrasar em relação ao outro. */
const JANELA = 4

export function distancia(a: Sequencia, b: Sequencia) {
  const n = a.length
  const custo = Array.from({ length: n + 1 }, () => new Array<number>(b.length + 1).fill(Infinity))
  custo[0][0] = 0
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(1, i - JANELA); j <= Math.min(b.length, i + JANELA); j++) {
      let soma = 0
      for (let k = 0; k < a[i - 1].length; k++) soma += (a[i - 1][k] - b[j - 1][k]) ** 2
      custo[i][j] = Math.sqrt(soma) + Math.min(custo[i - 1][j], custo[i][j - 1], custo[i - 1][j - 1])
    }
  }
  return custo[n][b.length] / n
}

export interface Opcao {
  palavra: string
  distancia: number
}

/** As classes da mais parecida para a menos: a média dos 2 exemplos mais próximos de cada uma. */
export function ordenar(sequencia: Sequencia, exemplos: readonly Exemplo[]): Opcao[] {
  const porPalavra = new Map<string, number[]>()
  for (const e of exemplos) {
    const lista = porPalavra.get(e.palavra) ?? []
    lista.push(distancia(sequencia, e.sequencia))
    porPalavra.set(e.palavra, lista)
  }
  return [...porPalavra]
    .map(([palavra, lista]) => {
      const perto = lista.sort((a, b) => a - b).slice(0, 2)
      return { palavra, distancia: perto.reduce((a, b) => a + b, 0) / perto.length }
    })
    .sort((a, b) => a.distancia - b.distancia)
}

// Limites escolhidos à mão, ainda sem medição com várias pessoas.
const EMPATE = 1.08
const FOLGA_DA_DISTANCIA = 1.25

export const META = 0.6

export interface Medida {
  porPalavra: { palavra: string; acertos: number; total: number; confundiuCom: string[] }[]
  /** Média das 5 palavras, sem "nada": a mesma regra do teste de viabilidade. */
  media: number
  /** Mais longe que isto de tudo que foi ensinado, é "não entendi". */
  limite: number
}

/** Deixa um exemplo de fora por vez e vê se os outros o reconhecem. */
export function medir(exemplos: readonly Exemplo[]): Medida {
  const distanciasCertas: number[] = []
  const porPalavra = PALAVRAS.filter((p) => p !== NADA).map((palavra) => {
    let acertos = 0
    let total = 0
    const confundiuCom = new Set<string>()
    exemplos.forEach((exemplo, i) => {
      if (exemplo.palavra !== palavra) return
      total++
      const opcoes = ordenar(exemplo.sequencia, exemplos.filter((_, j) => j !== i))
      const certa = opcoes.find((o) => o.palavra === palavra)
      if (certa) distanciasCertas.push(certa.distancia)
      if (opcoes[0]?.palavra === palavra) acertos++
      else if (opcoes[0]) confundiuCom.add(opcoes[0].palavra)
    })
    return { palavra, acertos, total, confundiuCom: [...confundiuCom] }
  })
  const media = porPalavra.reduce((s, p) => s + (p.total ? p.acertos / p.total : 0), 0) / porPalavra.length
  distanciasCertas.sort((a, b) => a - b)
  const quase = distanciasCertas[Math.floor(0.9 * (distanciasCertas.length - 1))] ?? 0
  return { porPalavra, media, limite: quase * FOLGA_DA_DISTANCIA }
}

export type Resposta =
  | { tipo: 'palavra'; palavra: string; certeza: 'alta' | 'média'; opcoes: string[] }
  | { tipo: 'duvida'; opcoes: string[] }
  | { tipo: 'nada' }

export function responder(sequencia: Sequencia | null, exemplos: readonly Exemplo[], limite: number): Resposta {
  if (!sequencia) return { tipo: 'nada' }
  const [primeira, segunda] = ordenar(sequencia, exemplos)
  if (!primeira || primeira.palavra === NADA) return { tipo: 'nada' }
  const opcoes = ordenar(sequencia, exemplos)
    .filter((o) => o.palavra !== NADA)
    .slice(0, 3)
    .map((o) => o.palavra)
  const vantagem = segunda ? segunda.distancia / primeira.distancia : Infinity
  if (primeira.distancia > limite || vantagem < EMPATE) return { tipo: 'duvida', opcoes }
  return { tipo: 'palavra', palavra: primeira.palavra, certeza: vantagem > 1.3 ? 'alta' : 'média', opcoes }
}
