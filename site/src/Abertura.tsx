import { useEffect, useRef, useState } from 'react'
import { ARTICULACOES, articular } from './boca/articulacao.ts'
import Boca from './boca/Boca.tsx'
import { FORMAS, pontosDaForma } from './boca/formas.ts'
import { mover } from './boca/mover.ts'

const ESPERA_MS = 700
const PARADA = pontosDaForma(FORMAS.parada)
const ABERTA = pontosDaForma(FORMAS.a)

interface Props {
  aoVer: () => void
  aoLer: () => void
  aoGravar: () => void
}

/** A primeira tela: uma boca grande que articula uma palavra, sem som. */
export default function Abertura({ aoVer, aoLer, aoGravar }: Props) {
  // `vez` faz a mesma palavra recomeçar quando é escolhida de novo
  const [pedido, setPedido] = useState({ palavra: 'obrigado', vez: 0 })
  // quantas sílabas já apareceram na boca
  const [ditas, setDitas] = useState(0)
  const bocaRef = useRef<SVGSVGElement>(null)
  const silabas = ARTICULACOES[pedido.palavra]
  const [parado] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  // quem evita movimento só vê a boca se mexer se pedir
  const quieta = parado && pedido.vez === 0

  useEffect(() => {
    if (quieta) return
    let quadro = 0
    let comeco: number | null = null
    const espera = pedido.vez === 0 ? ESPERA_MS : 0
    const animar = (agora: number) => {
      comeco ??= agora + espera
      const { forma, silaba, acabou } = articular(pedido.palavra, Math.max(0, agora - comeco))
      if (bocaRef.current) mover(bocaRef.current, pontosDaForma(forma))
      if (agora >= comeco) setDitas(silaba === null ? silabas.length : silaba + 1)
      if (!acabou) quadro = requestAnimationFrame(animar)
    }
    quadro = requestAnimationFrame(animar)
    return () => cancelAnimationFrame(quadro)
  }, [pedido, silabas, quieta])

  function dizer(palavra: string) {
    setDitas(0)
    setPedido(({ vez }) => ({ palavra, vez: vez + 1 }))
  }

  return (
    <section className="abertura" aria-labelledby="titulo">
      <h1 id="titulo">Fale sem voz.</h1>
      <div className="convite">
        <p>
          Para quem perdeu a voz e ainda articula as palavras. Ensine cinco palavras ao site, e ele
          tenta lê-las nos seus lábios.
        </p>
        <div className="botoes">
          <button type="button" className="principal" onClick={aoLer}>
            Ensinar e ler
          </button>
          <button type="button" onClick={aoVer}>
            Ver a minha boca
          </button>
          <button type="button" onClick={aoGravar}>
            Gravar exemplos
          </button>
        </div>
        <p className="dica">
          Experimental: ainda sem teste com pessoas. A câmera só liga quando você escolhe, e a imagem não sai
          do seu aparelho.
        </p>
      </div>
      <div className="bocona">
        <Boca pontos={quieta ? ABERTA : PARADA} mostrar="tudo" ref={bocaRef} />
      </div>
      <div className="faixa dita">
        <p className="silabas">
          {/* inteira, para o leitor de tela não ler sílaba por sílaba */}
          <span className="so-para-leitor">{pedido.palavra}</span>
          {silabas.map(({ texto }, i) => (
            <span key={i} className="silaba" aria-hidden="true" data-dita={quieta || i < ditas}>
              {texto}
            </span>
          ))}
        </p>
        <div className="escolha">
          <p id="titulo-escolha">Veja a boca articular</p>
          <div className="palavras" role="group" aria-labelledby="titulo-escolha">
            {Object.keys(ARTICULACOES).map((palavra) => (
              <button
                key={palavra}
                type="button"
                aria-pressed={pedido.palavra === palavra}
                onClick={() => dizer(palavra)}
              >
                {palavra}
              </button>
            ))}
          </div>
          <p className="dica">É um desenho para ilustrar, e não o movimento de uma pessoa.</p>
        </div>
      </div>
    </section>
  )
}
