/** O que a pessoa ensinou fica só neste navegador: o movimento dos pontos, sem nenhuma imagem. */
import type { Exemplo } from './comparar.ts'

const CHAVE = 'leitorlabial-ensinado-v1'

export function ler(): Exemplo[] {
  try {
    return JSON.parse(localStorage.getItem(CHAVE) ?? '[]') as Exemplo[]
  } catch {
    return []
  }
}

export function guardar(exemplos: readonly Exemplo[]) {
  const curto = (_: string, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v)
  localStorage.setItem(CHAVE, JSON.stringify(exemplos, curto))
}

export const apagar = () => localStorage.removeItem(CHAVE)
