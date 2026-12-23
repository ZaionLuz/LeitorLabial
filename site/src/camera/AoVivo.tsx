import { useEffect, useRef, type RefObject } from 'react'
import Boca, { mover } from '../boca/Boca.tsx'
import { FORMAS, pontosDaForma } from '../boca/formas.ts'
import type { Leitura } from './useCamera.ts'

/** Onde a boca costuma ficar em relação ao nariz, que é a origem dos pontos normalizados. */
const ALTURA_DA_BOCA = 0.3
const QUADRO = `-0.43 ${ALTURA_DA_BOCA - 0.24} 0.86 0.57`
const PARADA = pontosDaForma(FORMAS.parada).map(([x, y]) => [x, y + ALTURA_DA_BOCA] as const)

interface Props {
  ligada: boolean
  temRosto: boolean
  quadrosPorSegundo: number | null
  aoLerRef: RefObject<((leitura: Leitura) => void) | null>
}

/** A boca da pessoa, normalizada: fica no lugar quando a cabeça se move e só muda quando articula. */
export default function AoVivo({ ligada, temRosto, quadrosPorSegundo, aoLerRef }: Props) {
  const bocaRef = useRef<SVGSVGElement>(null)

  useEffect(() => {
    aoLerRef.current = ({ boca }) => {
      if (boca && bocaRef.current) mover(bocaRef.current, boca)
    }
    return () => {
      aoLerRef.current = null
    }
  }, [aoLerRef])

  return (
    <section className="painel ao-vivo" aria-labelledby="titulo-ao-vivo">
      <h1 id="titulo-ao-vivo">A sua boca, sem o resto</h1>
      <div className="vitrine espelhada" data-acesa={ligada && temRosto}>
        <Boca pontos={PARADA} mostrar="tudo" quadro={QUADRO} ref={bocaRef} />
      </div>
      <p>
        {ligada
          ? 'Mexa e incline a cabeça: o desenho fica no lugar. Articule uma palavra: só a boca muda.'
          : 'Ligue a câmera para ver o desenho seguir os seus lábios.'}
      </p>
      <dl>
        <div>
          <dt>Quadros por segundo</dt>
          <dd>{quadrosPorSegundo ?? (ligada ? 'medindo' : 'câmera desligada')}</dd>
        </div>
      </dl>
      <p className="dica">Com menos de 20, a câmera perde partes do movimento. Mais luz costuma resolver.</p>
    </section>
  )
}
