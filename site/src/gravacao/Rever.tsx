import { useEffect, useRef, useState } from 'react'
import Boca from '../boca/Boca.tsx'
import { mover, QUADRO_DA_PESSOA } from '../boca/mover.ts'
import type { Leitura } from '../camera/useCamera.ts'
import { NADA } from './sessao.ts'
import type { Item } from './roteiro.ts'

interface Props {
  item: Item
  leituras: readonly Leitura[]
}

/** Repete a gravação na boca desenhada: dá para ver se a palavra saiu inteira. */
export default function Rever({ item, leituras }: Props) {
  const bocaRef = useRef<SVGSVGElement>(null)
  const barraRef = useRef<HTMLProgressElement>(null)
  const [vez, setVez] = useState(0)
  const primeira = leituras.find((l) => l.boca)?.boca
  const inicio = leituras[0].tempoMs
  const duracao = leituras[leituras.length - 1].tempoMs - inicio

  useEffect(() => {
    let quadro = 0
    let comeco: number | null = null
    const animar = (agora: number) => {
      comeco ??= agora
      const passou = agora - comeco
      const leitura = leituras.findLast((l) => l.tempoMs - inicio <= passou)
      if (leitura?.boca && bocaRef.current) mover(bocaRef.current, leitura.boca)
      if (barraRef.current) barraRef.current.value = Math.min(1, passou / duracao)
      if (passou < duracao) quadro = requestAnimationFrame(animar)
    }
    quadro = requestAnimationFrame(animar)
    return () => cancelAnimationFrame(quadro)
  }, [vez, leituras, inicio, duracao])

  if (!primeira) return null
  return (
    <div className="rever">
      <p>
        <b>{item.palavra === NADA ? item.instrucao : item.palavra}</b>, a última gravação
      </p>
      <div className="vitrine espelhada" data-acesa="true">
        <Boca pontos={primeira} mostrar="tudo" quadro={QUADRO_DA_PESSOA} ref={bocaRef} />
      </div>
      <progress ref={barraRef} value={0} aria-hidden="true" />
      <p className="dica">A boca precisa começar e terminar parada. Se a palavra saiu cortada, apague e repita.</p>
      <button type="button" onClick={() => setVez((n) => n + 1)}>
        Repetir
      </button>
    </div>
  )
}
