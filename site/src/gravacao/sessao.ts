/** As palavras, as metas e as regras das sessões: as mesmas de leitorlabial/gravacoes.py. */

export const NADA = 'nada'
/** Cada palavra e como ela aparece no nome do arquivo. */
export const CLASSES: Record<string, string> = {
  água: 'agua',
  dor: 'dor',
  ajuda: 'ajuda',
  banheiro: 'banheiro',
  obrigado: 'obrigado',
  [NADA]: 'nada',
}
export const PALAVRAS = Object.keys(CLASSES)
export const POR_SESSAO = 10
export const SESSOES = 2
export const TOTAL_DA_SESSAO = POR_SESSAO * PALAVRAS.length
/** A sessão nova precisa ser outro momento: a pessoa sai, volta e se senta de novo. */
const INTERVALO_MS = 30 * 60_000

/** O que se sabe de uma gravação sem abrir o arquivo dela. */
export interface Ficha {
  pessoa: string
  sessao: number
  palavra: string
  /** Em ms, como `Date.now()`. */
  quando: number
}

/** Só um número, para ninguém escrever o próprio nome. */
export function codigoDaPessoa(numero: number) {
  if (!Number.isInteger(numero) || numero < 1 || numero > 99) {
    throw new Error('o número da pessoa vai de 1 a 99')
  }
  return `P${String(numero).padStart(2, '0')}`
}

export type Faltam = Record<string, number>

export type Situacao =
  | { tipo: 'gravar'; sessao: number; faltam: Faltam }
  | { tipo: 'esperar'; minutos: number }
  | { tipo: 'completa' }

/**
 * O que gravar agora, a partir das gravações da pessoa. Uma sessão incompleta continua de onde parou.
 * Depois de completa, a próxima só começa passado o intervalo.
 */
export function situacaoDaPessoa(gravadas: readonly Ficha[], agora: number): Situacao {
  const nova = Object.fromEntries(PALAVRAS.map((p) => [p, POR_SESSAO]))
  if (!gravadas.length) return { tipo: 'gravar', sessao: 1, faltam: nova }
  const ultima = Math.max(...gravadas.map((g) => g.sessao))
  const faltam = Object.fromEntries(
    PALAVRAS.map((p) => {
      const feitas = gravadas.filter((g) => g.sessao === ultima && g.palavra === p).length
      return [p, Math.max(0, POR_SESSAO - feitas)]
    }),
  )
  if (Object.values(faltam).some(Boolean)) return { tipo: 'gravar', sessao: ultima, faltam }
  if (ultima >= SESSOES) return { tipo: 'completa' }
  const falta = INTERVALO_MS - (agora - Math.max(...gravadas.map((g) => g.quando)))
  if (falta > 0) return { tipo: 'esperar', minutos: Math.ceil(falta / 60_000) }
  return { tipo: 'gravar', sessao: ultima + 1, faltam: nova }
}
