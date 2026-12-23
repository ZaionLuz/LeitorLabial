import type { Ref } from 'react'
import { tracar, type Ponto } from './formas.ts'

interface Props {
  pontos: readonly Ponto[]
  mostrar?: 'labios' | 'tudo' | 'pontos'
  /** x, y, largura e altura do que aparece, em distâncias entre os olhos. */
  quadro?: string
  ref?: Ref<SVGSVGElement>
}

/** Uma boca em marfim. A mesma peça serve para os desenhos e para a boca da pessoa, ao vivo. */
export default function Boca({ pontos, mostrar = 'labios', quadro = '-0.38 -0.18 0.76 0.455', ref }: Props) {
  const caminho = tracar(pontos)
  return (
    <svg className="boca" viewBox={quadro} data-mostrar={mostrar} aria-hidden="true" ref={ref}>
      <path className="labios" d={caminho} />
      {mostrar !== 'labios' && pontos.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="0.0075" />)}
    </svg>
  )
}

/** Muda a boca já desenhada sem passar pelo React: acontece a cada quadro. */
export function mover(svg: SVGSVGElement, pontos: readonly Ponto[]) {
  svg.querySelector('.labios')?.setAttribute('d', tracar(pontos))
  svg.querySelectorAll('circle').forEach((circulo, i) => {
    circulo.setAttribute('cx', String(pontos[i][0]))
    circulo.setAttribute('cy', String(pontos[i][1]))
  })
}
