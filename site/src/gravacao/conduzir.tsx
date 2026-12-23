/** Liga um roteiro à câmera e mostra, sobre o vídeo, o que fazer agora. */
import { useEffect, useReducer, useRef, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Leitura } from '../camera/useCamera.ts'
import { textos, type Roteiro } from './roteiro.ts'
import { manterTelaAcesa } from './telaAcesa.ts'

/** Devolve a função que pede para mostrar de novo, depois de mexer no roteiro. */
export function useConduzir(
  roteiro: Roteiro,
  cameraPronta: boolean,
  aoLerRef: RefObject<((leitura: Leitura) => void) | null>,
) {
  // o roteiro muda por dentro: isto só pede para mostrar de novo
  const [, mostrar] = useReducer((n: number) => n + 1, 0)

  useEffect(() => {
    aoLerRef.current = (leitura) => {
      const antes = roteiro.fase
      roteiro.ler(performance.now(), leitura)
      if (roteiro.fase !== antes) mostrar()
    }
    const relogio = setInterval(() => {
      roteiro.passar(performance.now())
      mostrar()
    }, 100)
    // com a aba escondida, os quadros param de chegar
    const aoEsconder = () => {
      if (document.hidden) roteiro.pausar(performance.now())
    }
    document.addEventListener('visibilitychange', aoEsconder)
    return () => {
      aoLerRef.current = null
      clearInterval(relogio)
      document.removeEventListener('visibilitychange', aoEsconder)
    }
  }, [roteiro, aoLerRef])

  // a câmera foi desligada ou falhou no meio
  const estavaPronta = useRef(false)
  useEffect(() => {
    if (estavaPronta.current && !cameraPronta) roteiro.pausar(performance.now())
    estavaPronta.current = cameraPronta
  }, [cameraPronta, roteiro])

  const parado = roteiro.fase === 'pausada' || roteiro.fase === 'fim'
  useEffect(() => {
    if (!parado) return manterTelaAcesa()
  }, [parado])

  return mostrar
}

export function Faixa({ roteiro, lugar }: { roteiro: Roteiro; lugar: HTMLElement | null }) {
  if (!lugar) return null
  const agora = performance.now()
  const { titulo, linha } = textos(roteiro, agora)
  return createPortal(
    <div className="pedido" data-fase={roteiro.fase}>
      <p className="titulo">{titulo}</p>
      <p>{linha}</p>
      <progress value={roteiro.progresso(agora)} aria-hidden="true" />
    </div>,
    lugar,
  )
}
