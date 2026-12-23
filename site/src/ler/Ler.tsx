import { useState, type RefObject } from 'react'
import type { Leitura } from '../camera/useCamera.ts'
import { Faixa, useConduzir } from '../gravacao/conduzir.tsx'
import { Roteiro, sortearOrdem, textos, type Item } from '../gravacao/roteiro.ts'
import { NADA, PALAVRAS } from '../gravacao/sessao.ts'
import { medir, META, responder, sequenciaDaBoca, type Exemplo, type Resposta, type Sequencia } from './comparar.ts'
import * as memoria from './memoria.ts'
import { falar, vozLocal } from './voz.ts'

export const REPETICOES = 5
const PARADA = 'Não vi a boca se mexer.'

interface Props {
  cameraPronta: boolean
  aoLigar: () => void
  aoLerRef: RefObject<((leitura: Leitura) => void) | null>
  faixa: HTMLElement | null
}

const movimento = (leituras: readonly Leitura[]) => {
  const comRosto = leituras.filter((l) => l.boca)
  return sequenciaDaBoca(
    comRosto.map((l) => l.tempoMs),
    comRosto.map((l) => l.boca!),
  )
}

type Atividade = { tipo: 'ensinar' | 'ler'; roteiro: Roteiro; vez: number }

export default function Ler(props: Props) {
  const [exemplos, setExemplos] = useState<Exemplo[]>(memoria.ler)
  const [atividade, setAtividade] = useState<Atividade | null>(null)
  const [resposta, setResposta] = useState<Resposta | null>(null)
  const [aceitou, setAceitou] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const medida = exemplos.length ? medir(exemplos) : null
  const liberado = !!medida && medida.media >= META

  const comecar = (tipo: Atividade['tipo'], roteiro: Roteiro) => {
    setAviso(null)
    setResposta(null)
    setConfirmando(false)
    props.aoLigar()
    window.scrollTo(0, 0) // no celular, a faixa fica sobre o vídeo, no alto
    setAtividade((antes) => ({ tipo, roteiro, vez: (antes?.vez ?? 0) + 1 }))
  }

  function ensinar() {
    const novos: (Exemplo | null)[] = []
    const ordem = sortearOrdem(Object.fromEntries(PALAVRAS.map((p) => [p, REPETICOES])))
    const total = ordem.length
    comecar(
      'ensinar',
      new Roteiro(ordem, {
        conferir: (item, leituras) => (item.palavra !== NADA && !movimento(leituras) ? PARADA : null),
        async salvar(item, leituras) {
          const sequencia = movimento(leituras)
          // "nada" com a boca parada vale como gravação, mas não há movimento para guardar
          novos.push(sequencia && { palavra: item.palavra, sequencia })
          if (novos.length === total) {
            const validos = novos.filter((e) => e !== null)
            setExemplos(validos)
            try {
              memoria.guardar(validos)
            } catch {
              setAviso('O navegador não deixou guardar. Os exemplos valem só enquanto esta tela estiver aberta.')
            }
          }
          return String(novos.length - 1)
        },
        async apagar(nome) {
          novos.length = Number(nome)
        },
      }),
    )
  }

  function lerUma() {
    const item: Item = { palavra: 'Sua palavra', instrucao: 'Articule sem som' }
    comecar(
      'ler',
      new Roteiro([item], {
        async salvar(_, leituras) {
          const sequencia: Sequencia | null = movimento(leituras)
          const nova = responder(sequencia, exemplos, medida!.limite)
          setResposta(nova)
          setAtividade(null)
          if (nova.tipo === 'palavra') falar(nova.palavra)
          return ''
        },
        async apagar() {},
      }),
    )
  }

  if (atividade) {
    return (
      <EmCurso
        {...props}
        key={atividade.vez}
        atividade={atividade}
        aoSair={() => setAtividade(null)}
      />
    )
  }

  return (
    <section className="painel" aria-labelledby="titulo-ler">
      <h1 id="titulo-ler">Ler palavras</h1>
      {!exemplos.length && <p>
        Primeiro você ensina: diz sem som cada uma das cinco palavras, e alguns movimentos que não são
        palavras, {REPETICOES} vezes. Leva uns 3 minutos. Depois o site tenta reconhecer o que você articula.
      </p>}
      <p className="dica">Experimental: ainda não foi testado com pessoas, e pode errar.</p>

      {resposta && (
        <div role="status" className="resultado">
          {resposta.tipo === 'palavra' && (
            <>
              <p className="palavra">{resposta.palavra}</p>
              <p>Certeza {resposta.certeza}.</p>
              <div className="botoes">
                {vozLocal() ? (
                  <button type="button" onClick={() => falar(resposta.palavra)}>
                    Falar de novo
                  </button>
                ) : (
                  <p className="dica">Este aparelho não tem voz em português instalada: só o texto.</p>
                )}
              </div>
            </>
          )}
          {resposta.tipo === 'duvida' && (
            <>
              <p className="palavra">Não entendi</p>
              <p>Pode ter sido uma destas. Toque na certa para ela ser falada.</p>
              <div className="botoes">
                {resposta.opcoes.map((palavra) => (
                  <button key={palavra} type="button" onClick={() => falar(palavra)}>
                    {palavra}
                  </button>
                ))}
              </div>
            </>
          )}
          {resposta.tipo === 'nada' && <p>Nenhuma palavra: parece boca parada ou outro movimento.</p>}
        </div>
      )}

      {liberado && (
        <div className="botoes">
          <button type="button" className="principal" onClick={lerUma}>
            Ler uma palavra
          </button>
        </div>
      )}

      {medida && (
        <>
          <p className="ressalva">
            Nos seus exemplos, ele acertou {medida.porPalavra.reduce((s, p) => s + p.acertos, 0)} de{' '}
            {medida.porPalavra.reduce((s, p) => s + p.total, 0)}. São exemplos da mesma hora, então no uso
            tende a acertar menos.
            {!liberado && ` A leitura só abre a partir de ${META * 100}%. Ensine de novo, com boa luz.`}
          </p>
          <ul className="acertos" aria-label="Acertos por palavra">
            {medida.porPalavra.map((p) => (
              <li key={p.palavra}>
                <b>{p.palavra}</b> {p.acertos} de {p.total}
                {p.confundiuCom.length > 0 && `, confundiu com ${p.confundiuCom.join(' e ')}`}
              </li>
            ))}
          </ul>
        </>
      )}

      <label className="caixa">
        <input type="checkbox" checked={aceitou} onChange={(e) => setAceitou(e.target.checked)} />
        <span>
          Concordo em guardar, só neste navegador, o movimento dos pontos da minha boca, sem imagem e sem
          som. Posso apagar quando quiser.
        </span>
      </label>
      <div className="botoes">
        <button type="button" className={liberado ? undefined : 'principal'} disabled={!aceitou} onClick={ensinar}>
          {exemplos.length ? 'Ensinar de novo' : 'Começar a ensinar'}
        </button>
        {!!exemplos.length &&
          (confirmando ? (
            <>
              <button
                type="button"
                onClick={() => {
                  memoria.apagar()
                  setExemplos([])
                  setResposta(null)
                  setConfirmando(false)
                }}
              >
                Apagar de vez
              </button>
              <button type="button" autoFocus onClick={() => setConfirmando(false)}>
                Manter
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmando(true)}>
              Apagar meus exemplos
            </button>
          ))}
      </div>
      <p role="status" className="retorno">
        {aviso}
      </p>
    </section>
  )
}

function EmCurso(props: Props & { atividade: Atividade; aoSair: () => void }) {
  const { atividade, cameraPronta, aoLigar, aoLerRef, faixa, aoSair } = props
  const { roteiro, tipo } = atividade
  const mostrar = useConduzir(roteiro, cameraPronta, aoLerRef)
  const { titulo } = textos(roteiro, performance.now())
  const pausada = roteiro.fase === 'pausada'
  const acabou = roteiro.fase === 'fim'
  const ensinando = tipo === 'ensinar'

  return (
    <section className="painel" aria-labelledby="titulo-curso">
      <Faixa roteiro={roteiro} lugar={cameraPronta && !acabou ? faixa : null} />
      <h1 id="titulo-curso">{acabou ? 'Pronto, aprendi' : ensinando ? 'Ensinando' : 'Lendo'}</h1>
      <p role="status" className="so-para-leitor">
        {titulo}
      </p>
      {!acabou && ensinando && (
        <>
          <p className="restam">
            <b>{roteiro.restam}</b> para terminar
          </p>
          <ol className="passos">
            <li>Olhe para a câmera, com a boca parada.</li>
            <li>Quando a faixa ficar amarela, articule uma vez, sem som.</li>
            <li>Fique parado até a barra terminar. Se sair antes do fim, nada é guardado.</li>
          </ol>
        </>
      )}
      {!acabou && !ensinando && <p>Quando a faixa ficar amarela, articule uma das cinco palavras.</p>}
      {pausada && roteiro.mensagem && (
        <p role="alert" className="ressalva">
          {roteiro.mensagem}
        </p>
      )}
      <div className="botoes">
        {!acabou && (
          <button
            type="button"
            onClick={() => {
              if (pausada) {
                if (!cameraPronta) aoLigar()
                roteiro.continuar(performance.now())
              } else roteiro.pausar(performance.now())
              mostrar()
            }}
          >
            {pausada ? 'Continuar' : 'Pausar'}
          </button>
        )}
        <button type="button" className={acabou ? 'principal' : undefined} onClick={aoSair}>
          {acabou ? 'Ver o resultado' : 'Encerrar'}
        </button>
      </div>
    </section>
  )
}
