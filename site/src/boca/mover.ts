import { tracar, type Ponto } from './formas.ts'

/** Onde a boca costuma ficar em relação ao nariz, que é a origem dos pontos normalizados. */
export const ALTURA_DA_BOCA = 0.3
/** A área da `Boca` em que cabe a boca de uma pessoa, aberta ou em bico. */
export const QUADRO_DA_PESSOA = `-0.43 ${ALTURA_DA_BOCA - 0.24} 0.86 0.57`

/** Muda a boca já desenhada sem passar pelo React: acontece a cada quadro. */
export function mover(svg: SVGSVGElement, pontos: readonly Ponto[]) {
  svg.querySelector('.labios')?.setAttribute('d', tracar(pontos))
  svg.querySelectorAll('circle').forEach((circulo, i) => {
    circulo.setAttribute('cx', String(pontos[i][0]))
    circulo.setAttribute('cy', String(pontos[i][1]))
  })
}
