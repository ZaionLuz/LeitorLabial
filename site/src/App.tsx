import { useCallback, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import Abertura from './Abertura.tsx'
import Boca from './boca/Boca.tsx'
import { FORMAS, pontosDaForma } from './boca/formas.ts'
import AoVivo from './camera/AoVivo.tsx'
import Camera from './camera/Camera.tsx'
import { useCamera, type Leitura } from './camera/useCamera.ts'
import Gravacao from './gravacao/Gravacao.tsx'
import Ler from './ler/Ler.tsx'
import Sobre from './Sobre.tsx'

type Tela = 'inicio' | 'ver' | 'ler' | 'gravar'
const NOMES = { ver: 'Ver a boca', ler: 'Ler', gravar: 'Gravar' }

const SEM_LEITURA = { avisos: [] as string[], temRosto: false, quadrosPorSegundo: null as number | null }
const MARCA = pontosDaForma(FORMAS.o)

/** Muda a página de uma vez, animando a troca quando o navegador sabe e a pessoa não evita movimento. */
function trocar(mudar: () => void, depois: () => void) {
  const agora = () => {
    flushSync(mudar)
    depois()
  }
  const parado = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (parado || !document.startViewTransition) agora()
  else document.startViewTransition(agora)
}

export default function App() {
  const [tela, setTela] = useState<Tela>('inicio')
  const [ligada, setLigada] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [resumo, setResumo] = useState(SEM_LEITURA)
  const [faixa, setFaixa] = useState<HTMLElement | null>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const telaRef = useRef<HTMLCanvasElement>(null)
  const botaoRef = useRef<HTMLButtonElement>(null)
  const principalRef = useRef<HTMLElement>(null)
  // a tela aberta deixa aqui o que fazer com cada quadro
  const consumidorRef = useRef<((leitura: Leitura) => void) | null>(null)
  const quadrosRef = useRef(0)

  const aoLerRef = useRef((leitura: Leitura) => {
    consumidorRef.current?.(leitura)
    // o número só muda duas vezes por segundo, senão não dá para ler
    const medir = quadrosRef.current++ % 15 === 0
    setResumo((antes) => {
      const temRosto = leitura.pontos !== null
      const { avisos } = leitura
      const iguais = temRosto === antes.temRosto && avisos.join() === antes.avisos.join()
      if (iguais && !medir) return antes
      const { quadrosPorSegundo } = leitura
      return {
        avisos,
        temRosto,
        quadrosPorSegundo: medir
          ? quadrosPorSegundo && Math.round(quadrosPorSegundo)
          : antes.quadrosPorSegundo,
      }
    })
  })

  const aoFalhar = useCallback((mensagem: string) => {
    setErro(mensagem)
    setLigada(false)
  }, [])
  const fase = useCamera(ligada, videoRef, telaRef, aoLerRef, aoFalhar)
  const pronta = fase === 'pronta'
  const lido = pronta ? resumo : SEM_LEITURA

  const ligar = useCallback(() => {
    setErro(null)
    setResumo(SEM_LEITURA)
    setLigada(true)
  }, [])

  function irPara(nova: Tela) {
    trocar(
      () => {
        setTela(nova)
        if (nova === 'inicio') setLigada(false)
        if (nova === 'ver') ligar()
      },
      () => {
        window.scrollTo(0, 0)
        // o botão clicado some: o foco do teclado vai para o que ficou no lugar
        if (nova === 'ver') botaoRef.current?.focus()
        else principalRef.current?.focus({ preventScroll: true })
      },
    )
  }

  return (
    <>
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <header className="topo">
        {/* recarrega a página: volta ao começo com a câmera desligada */}
        <a className="marca" href={import.meta.env.BASE_URL}>
          <Boca pontos={MARCA} quadro="-0.22 -0.17 0.44 0.38" />
          LeitorLabial
        </a>
        {tela === 'inicio' ? (
          <nav aria-label="Principal">
            <a href="#como-funciona">Como funciona</a>
            <a href="#limites">O que falta</a>
          </nav>
        ) : (
          <nav className="lados" aria-label="Principal">
            {(['ver', 'ler', 'gravar'] as const).map((qual) => (
              <button
                key={qual}
                type="button"
                aria-current={tela === qual ? 'page' : undefined}
                onClick={() => tela !== qual && irPara(qual)}
              >
                {NOMES[qual]}
              </button>
            ))}
            <button type="button" onClick={() => irPara('inicio')}>
              Início
            </button>
          </nav>
        )}
      </header>

      {/* recebe o foco quando a tela muda, para o leitor de tela e o teclado seguirem dali */}
      <main id="conteudo" className="pagina" data-tela={tela} ref={principalRef} tabIndex={-1}>
        {tela === 'inicio' ? (
          <>
            <Abertura aoVer={() => irPara('ver')} aoLer={() => irPara('ler')} aoGravar={() => irPara('gravar')} />
            <Sobre />
          </>
        ) : (
          <>
            <Camera
              fase={fase}
              avisos={lido.avisos}
              erro={erro}
              videoRef={videoRef}
              telaRef={telaRef}
              botaoRef={botaoRef}
              aoAlternar={() => (ligada ? setLigada(false) : ligar())}
            >
              <div className="sobre-o-video" ref={setFaixa} />
            </Camera>
            {tela === 'ver' ? (
              <AoVivo ligada={pronta} {...lido} aoLerRef={consumidorRef} />
            ) : tela === 'ler' ? (
              <Ler cameraPronta={pronta} aoLigar={ligar} aoLerRef={consumidorRef} faixa={faixa} />
            ) : (
              <Gravacao cameraPronta={pronta} aoLigar={ligar} aoLerRef={consumidorRef} faixa={faixa} />
            )}
          </>
        )}
      </main>

      {tela === 'inicio' && (
        <footer className="rodape">
          <div>
            <h2>O projeto</h2>
            <p>
              Trabalho de conclusão de curso de <a href="https://zaionluz.github.io/Portifolio/">Zaion</a>, em
              Ciência da Computação. O <a href="https://github.com/ZaionLuz/LeitorLabial">código está no GitHub</a>.
            </p>
          </div>
          <div>
            <h2>O que acontece com a imagem</h2>
            <p>
              Ela é analisada no navegador e descartada. Só se guarda algo se você ensinar palavras ou gravar
              exemplos, e isso fica neste aparelho até você apagar.
            </p>
          </div>
          <div>
            <h2>Feito com</h2>
            <p>
              <a href="https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker">MediaPipe</a>, do
              Google, para achar os lábios, e a letra{' '}
              <a href="https://www.brailleinstitute.org/freefont/">Atkinson Hyperlegible</a>, do Braille
              Institute.
            </p>
          </div>
        </footer>
      )}
    </>
  )
}
