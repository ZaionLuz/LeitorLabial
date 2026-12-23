/**
 * Conduz uma sessão de gravação: sorteia a ordem, conta 3, 2, 1, grava e confere cada exemplo.
 * O mesmo de leitorlabial/roteiro.py. Não conhece a tela nem a câmera.
 */
import { QUADROS_POR_SEGUNDO_MINIMO } from '../camera/avisos.ts'
import type { Leitura } from '../camera/useCamera.ts'
import { NADA, type Faltam } from './sessao.ts'

export const CONTAGEM_MS = 3000
export const GRAVACAO_MS = 2500
const MOSTRAR_SALVA_MS = 800
const MOSTRAR_RECUSADA_MS = 3000
/** Um aviso em mais quadros do que isto estraga o exemplo. */
const TOLERANCIA = 0.1
/** Com menos, a câmera travou no meio; 80% porque o primeiro e o último quadro podem faltar. */
const MINIMO_DE_QUADROS = (0.8 * QUADROS_POR_SEGUNDO_MINIMO * GRAVACAO_MS) / 1000
/** Sem quadro novo por este tempo, a câmera travou. */
const SEM_QUADRO_MS = 1000

/** "Nada" precisa ter de tudo o que não é palavra; senão o modelo só aprende "boca parada". */
const INSTRUCOES_DO_NADA = [
  'Fique com a boca parada',
  'Sorria',
  'Mastigue, como se comesse',
  'Aperte e solte os lábios',
  'Abra e feche a boca devagar',
]

export interface Item {
  palavra: string
  instrucao: string
}

function embaralhar<T>(lista: readonly T[], sorteio: () => number): T[] {
  const nova = [...lista]
  for (let i = nova.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1))
    ;[nova[i], nova[j]] = [nova[j], nova[i]]
  }
  return nova
}

/**
 * Rodadas com uma gravação de cada palavra que falta, cada rodada em ordem sorteada. Sem sorteio, o
 * cansaço da pessoa acompanharia a palavra, e o modelo poderia aprender isso.
 */
export function sortearOrdem(faltam: Faltam, sorteio: () => number = Math.random): Item[] {
  const restam = { ...faltam }
  const doNada = embaralhar(INSTRUCOES_DO_NADA, sorteio)
  let nadas = 0
  const ordem: Item[] = []
  for (;;) {
    const rodada = Object.keys(restam).filter((palavra) => restam[palavra] > 0)
    if (!rodada.length) return ordem
    for (const palavra of embaralhar(rodada, sorteio)) {
      restam[palavra]--
      const instrucao = palavra === NADA ? doNada[nadas++ % doNada.length] : 'Articule sem som'
      ordem.push({ palavra, instrucao })
    }
  }
}

/** O aviso que estragou a gravação, ou null se ela serve. */
export function problema(leituras: readonly Leitura[]): string | null {
  const vezes = new Map<string, number>()
  for (const { avisos } of leituras) {
    for (const aviso of avisos) vezes.set(aviso, (vezes.get(aviso) ?? 0) + 1)
  }
  const [aviso, quantas] = [...vezes].sort((a, b) => b[1] - a[1])[0] ?? [null, 0]
  if (aviso && quantas > TOLERANCIA * leituras.length) return aviso
  return leituras.length < MINIMO_DE_QUADROS ? 'A câmera travou no meio.' : null
}

export type FaseDaGravacao =
  | 'esperando'
  | 'contando'
  | 'gravando'
  | 'salvando'
  | 'salva'
  | 'recusada'
  | 'pausada'
  | 'fim'

interface Guardar {
  /** Grava e devolve o nome dado à gravação. */
  salvar: (item: Item, leituras: Leitura[]) => Promise<string>
  apagar: (nome: string) => Promise<void>
  /** Um motivo para repetir, ou null se o exemplo serve. */
  conferir?: (item: Item, leituras: Leitura[]) => string | null
}

/** Chame `ler` a cada quadro e `passar` a todo momento; os outros campos dizem o que mostrar. */
export class Roteiro {
  fase: FaseDaGravacao
  mensagem = ''
  avisos: string[] = []
  #fila: Item[]
  #guardar: Guardar
  #desde = 0
  #leituras: Leitura[] = []
  #ultimoQuadro = -Infinity
  /** A última salva, enquanto der para desfazer. */
  #ultima: { nome: string; item: Item; leituras: Leitura[] } | null = null
  /** Uma pausa pedida enquanto o arquivo é escrito. */
  #pausarDepois = false

  constructor(ordem: readonly Item[], guardar: Guardar) {
    this.#fila = [...ordem]
    this.#guardar = guardar
    this.fase = ordem.length ? 'esperando' : 'fim'
  }

  get item(): Item | null {
    return this.#fila[0] ?? null
  }

  get restam() {
    return this.#fila.length
  }

  get podeDesfazer() {
    return this.#ultima !== null && this.fase !== 'gravando' && this.fase !== 'salvando'
  }

  /** A última gravação salva, para a pessoa rever. */
  get ultima(): { item: Item; leituras: readonly Leitura[] } | null {
    return this.#ultima
  }

  /** 3, 2 ou 1. */
  contagem(agora: number) {
    return Math.max(1, Math.ceil((CONTAGEM_MS - (agora - this.#desde)) / 1000))
  }

  /** Quanto da gravação já passou, de 0 a 1. */
  progresso(agora: number) {
    return this.fase === 'gravando' ? Math.min(1, (agora - this.#desde) / GRAVACAO_MS) : 0
  }

  #ir(fase: FaseDaGravacao, agora: number, mensagem = '') {
    this.fase = fase
    this.#desde = agora
    this.mensagem = mensagem
  }

  ler(agora: number, leitura: Leitura) {
    this.#ultimoQuadro = agora
    this.avisos = leitura.avisos
    if (this.fase === 'gravando') this.#leituras.push(leitura)
    // sem a velocidade medida, ainda não dá para saber se a câmera está lenta
    else if (this.fase === 'esperando' && leitura.quadrosPorSegundo !== null && !leitura.avisos.length) {
      this.#ir('contando', agora)
    }
    this.passar(agora)
  }

  passar(agora: number) {
    const passou = agora - this.#desde
    const travou = agora - this.#ultimoQuadro > SEM_QUADRO_MS
    if (this.fase === 'contando') {
      if (this.avisos.length || travou) this.#ir('esperando', agora)
      else if (passou >= CONTAGEM_MS) {
        this.#leituras = []
        this.#ir('gravando', agora)
      }
    } else if (this.fase === 'gravando') {
      if (passou >= GRAVACAO_MS) this.#conferir(agora)
    } else if (this.fase === 'salva' && passou >= MOSTRAR_SALVA_MS) {
      this.#ir(this.#fila.length ? 'esperando' : 'fim', agora)
    } else if (this.fase === 'recusada' && passou >= MOSTRAR_RECUSADA_MS) {
      this.#ir('esperando', agora)
    }
  }

  #conferir(agora: number) {
    const leituras = this.#leituras
    this.#leituras = []
    const motivo = problema(leituras) ?? this.#guardar.conferir?.(this.#fila[0], leituras) ?? null
    if (motivo) {
      this.#ir('recusada', agora, motivo)
      return
    }
    const item = this.#fila[0]
    this.#ir('salvando', agora)
    this.#guardar.salvar(item, leituras).then(
      (nome) => {
        this.#fila.shift()
        this.#ultima = { nome, item, leituras }
        this.#ir(this.#pausarDepois && this.#fila.length ? 'pausada' : 'salva', agora)
        this.#pausarDepois = false
      },
      (erro: unknown) => {
        // sem espaço, por exemplo: a palavra continua na fila
        this.#pausarDepois = false
        this.#ir('pausada', agora, `Não foi possível salvar. ${erro instanceof Error ? erro.message : erro}`)
      },
    )
  }

  /** Para tudo. Uma gravação pela metade é descartada. */
  pausar(agora: number) {
    if (this.fase === 'salvando') this.#pausarDepois = true
    else if (this.fase !== 'fim' && this.fase !== 'pausada') {
      this.#leituras = []
      this.#ir(this.#fila.length ? 'pausada' : 'fim', agora)
    }
  }

  continuar(agora: number) {
    if (this.fase === 'pausada') this.#ir('esperando', agora)
  }

  /** Apaga a última gravação e pede a mesma palavra de novo. */
  async desfazer(agora: number) {
    if (!this.podeDesfazer || !this.#ultima) return
    const { nome, item } = this.#ultima
    this.#ultima = null
    this.#fila.unshift(item)
    if (this.fase !== 'pausada') this.#ir('esperando', agora)
    await this.#guardar.apagar(nome)
  }
}

/** O que mostrar sobre o vídeo. */
export function textos(roteiro: Roteiro, agora: number): { titulo: string; linha: string } {
  const { item, fase } = roteiro
  if (fase === 'fim' || !item) return { titulo: 'Sessão completa', linha: 'Obrigado!' }
  // "nada" não é para articular: o que a pessoa precisa ler é a instrução
  const titulo = item.palavra === NADA ? item.instrucao : item.palavra
  const linhas: Record<Exclude<FaseDaGravacao, 'fim'>, string> = {
    esperando: roteiro.avisos[0] ?? 'Prepare-se',
    contando: `Comece em ${roteiro.contagem(agora)}`,
    gravando: item.palavra === NADA ? 'Agora: faça isso' : 'Agora: articule sem som',
    salvando: 'Salvando',
    salva: 'Salva. Prepare-se para esta',
    recusada: `Não valeu, vamos repetir. ${roteiro.mensagem}`,
    pausada: roteiro.mensagem || roteiro.avisos[0] || 'Pausada',
  }
  return { titulo, linha: linhas[fase] }
}
