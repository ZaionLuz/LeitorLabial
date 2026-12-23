/** Como as cinco palavras aparecem nos lábios, sílaba por sílaba. É um desenho, não uma medida. */
import { FORMAS, misturar, type Forma, type NomeDaForma } from './formas.ts'

export interface Silaba {
  texto: string
  formas: NomeDaForma[]
}

export const ARTICULACOES: Record<string, Silaba[]> = {
  água: [
    { texto: 'á', formas: ['a'] },
    { texto: 'gua', formas: ['u', 'a'] },
  ],
  dor: [{ texto: 'dor', formas: ['e', 'o', 'o'] }],
  ajuda: [
    { texto: 'a', formas: ['a'] },
    { texto: 'ju', formas: ['u'] },
    { texto: 'da', formas: ['e', 'a'] },
  ],
  banheiro: [
    { texto: 'ba', formas: ['apertada', 'a'] },
    { texto: 'nhei', formas: ['e', 'i'] },
    { texto: 'ro', formas: ['u'] },
  ],
  obrigado: [
    { texto: 'o', formas: ['o'] },
    { texto: 'bri', formas: ['apertada', 'i'] },
    { texto: 'ga', formas: ['a'] },
    { texto: 'do', formas: ['e', 'u'] },
  ],
}

const PASSO_MS = 230
/** Quanto do passo é mudança de forma; no resto, a boca fica nela. */
const MUDANCA = 0.75

/** A boca e a sílaba num instante da palavra. `silaba` é null antes de começar e depois de acabar. */
export function articular(palavra: string, ms: number): { forma: Forma; silaba: number | null; acabou: boolean } {
  const passos = ARTICULACOES[palavra].flatMap(({ formas }, silaba) =>
    formas.map((nome) => ({ forma: FORMAS[nome] as Forma, silaba: silaba as number | null })),
  )
  passos.push({ forma: FORMAS.parada, silaba: null })
  const i = Math.floor(ms / PASSO_MS)
  if (i >= passos.length) return { forma: FORMAS.parada, silaba: null, acabou: true }
  const parte = Math.min(1, (ms / PASSO_MS - i) / MUDANCA)
  const suave = parte * parte * (3 - 2 * parte)
  return {
    forma: misturar(passos[i - 1]?.forma ?? FORMAS.parada, passos[i].forma, suave),
    silaba: passos[i].silaba,
    acabou: false,
  }
}
