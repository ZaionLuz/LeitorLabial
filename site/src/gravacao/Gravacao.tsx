import { useCallback, useEffect, useReducer, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import type { Leitura } from '../camera/useCamera.ts'
import { CONSENTIMENTO, montarGravacao } from './arquivo.ts'
import * as banco from './banco.ts'
import Rever from './Rever.tsx'
import { manterTelaAcesa } from './telaAcesa.ts'
import { Roteiro, sortearOrdem, textos } from './roteiro.ts'
import { codigoDaPessoa, SESSOES, situacaoDaPessoa, TOTAL_DA_SESSAO, type Ficha } from './sessao.ts'

interface Props {
  cameraPronta: boolean
  aoLigar: () => void
  aoLerRef: RefObject<((leitura: Leitura) => void) | null>
  /** O lugar, por cima do vídeo, onde a palavra aparece. */
  faixa: HTMLElement | null
}

const explicar = (erro: unknown) => (erro instanceof Error ? erro.message : String(erro))

function baixar(arquivo: Blob, nome: string) {
  const endereco = URL.createObjectURL(arquivo)
  const link = Object.assign(document.createElement('a'), { href: endereco, download: nome })
  link.click()
  setTimeout(() => URL.revokeObjectURL(endereco), 60_000)
}

export default function Gravacao(props: Props) {
  const [emCurso, setEmCurso] = useState<{ roteiro: Roteiro; pessoa: string; sessao: number } | null>(null)
  const [numero, setNumero] = useState('1')
  return emCurso ? (
    <Sessao {...props} {...emCurso} aoEncerrar={() => setEmCurso(null)} />
  ) : (
    <Preparo numero={numero} mudarNumero={setNumero} aoComecar={setEmCurso} aoLigar={props.aoLigar} />
  )
}

interface PropsDoPreparo {
  numero: string
  mudarNumero: (numero: string) => void
  aoComecar: (sessao: { roteiro: Roteiro; pessoa: string; sessao: number }) => void
  aoLigar: () => void
}

function Preparo({ numero, mudarNumero, aoComecar, aoLigar }: PropsDoPreparo) {
  const [aceitou, setAceitou] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)
  const [lidas, setLidas] = useState<{ pessoa: string; fichas: Ficha[] } | null>(null)
  const valido = /^[1-9]\d?$/.test(numero)
  const pessoa = valido ? codigoDaPessoa(Number(numero)) : null

  const reler = useCallback(async (de: string) => {
    try {
      const fichas = await banco.listar(de)
      setLidas({ pessoa: de, fichas })
    } catch (erro) {
      setAviso(`Não foi possível ler as gravações. ${explicar(erro)}`)
    }
  }, [])
  useEffect(() => {
    if (pessoa) void reler(pessoa)
  }, [pessoa, reler])

  // quem espera com a página aberta precisa ver o botão aparecer quando a hora chegar
  const [agora, setAgora] = useState(Date.now)
  useEffect(() => {
    const olhar = () => setAgora(Date.now())
    const relogio = setInterval(olhar, 15_000)
    document.addEventListener('visibilitychange', olhar)
    return () => {
      clearInterval(relogio)
      document.removeEventListener('visibilitychange', olhar)
    }
  }, [])

  const fichas = lidas?.pessoa === pessoa ? lidas.fichas : null
  const situacao = fichas && situacaoDaPessoa(fichas, agora)
  const contar = (sessao: number) => fichas?.filter((f) => f.sessao === sessao).length ?? 0

  function comecar(evento: FormEvent) {
    evento.preventDefault()
    if (!pessoa) return
    if (situacao?.tipo !== 'gravar') return
    void banco.pedirParaManter().catch(() => {}) // se o navegador recusar, a dica de exportar já avisa
    const { sessao, faltam } = situacao
    const roteiro = new Roteiro(sortearOrdem(faltam), {
      async salvar(item, leituras) {
        const quando = new Date()
        const entrada = await montarGravacao({ pessoa, sessao }, item, leituras, quando)
        const { nome } = entrada
        await banco.guardar({ nome, pessoa, sessao, palavra: item.palavra, quando: quando.getTime(), entrada })
        return nome
      },
      apagar: banco.apagar,
    })
    aoLigar()
    aoComecar({ roteiro, pessoa, sessao })
  }

  async function exportar() {
    if (!pessoa) return
    try {
      baixar(await banco.exportar(pessoa), `leitorlabial-${pessoa}.zip`)
      setAviso('Arquivo exportado. Ele está na sua pasta de downloads.')
    } catch (erro) {
      setAviso(`Não foi possível exportar. ${explicar(erro)}`)
    }
  }

  async function apagar() {
    if (!pessoa) return
    setConfirmando(false)
    try {
      await banco.apagarPessoa(pessoa)
      setAviso(`As gravações da pessoa ${Number(numero)} foram apagadas deste navegador.`)
    } catch (erro) {
      setAviso(`Não foi possível apagar. ${explicar(erro)}`)
    }
    await reler(pessoa)
  }

  return (
    <section className="painel" aria-labelledby="titulo-gravar">
      <h1 id="titulo-gravar">Gravar exemplos</h1>
      <p>
        Cinco palavras e alguns movimentos que não são palavras, {TOTAL_DA_SESSAO} gravações curtas por
        sessão. São {SESSOES} sessões, com pelo menos 30 minutos entre elas.
      </p>
      <form onSubmit={comecar}>
        <label className="numero">
          <span>Número da pessoa</span>
          <input
            type="number"
            min={1}
            max={99}
            required
            value={numero}
            aria-describedby="dica-numero"
            onChange={(e) => {
              mudarNumero(e.target.value)
              setAceitou(false) // o consentimento é de cada pessoa
              setConfirmando(false)
              setAviso(null)
            }}
          />
        </label>
        <p className="dica" id="dica-numero">
          Sempre o mesmo para a mesma pessoa. O 99 é para experimentar e não entra no treino.
        </p>
        <ol className="sessoes" aria-label="Sessões">
          {Array.from({ length: SESSOES }, (_, i) => (
            <li key={i}>
              <span>Sessão {i + 1}</span>
              <progress max={TOTAL_DA_SESSAO} value={contar(i + 1)} aria-label={`Sessão ${i + 1}`} />
              <span>
                {contar(i + 1)} de {TOTAL_DA_SESSAO}
              </span>
            </li>
          ))}
        </ol>
        {situacao?.tipo === 'completa' && <p className="ressalva">As duas sessões estão completas. Exporte o arquivo.</p>}
        {situacao?.tipo === 'esperar' && (
          <p className="ressalva">
            Volte daqui a {situacao.minutos} min para a próxima sessão. Ela precisa ser em outro momento, para o
            teste ser honesto.
          </p>
        )}
        {situacao?.tipo === 'gravar' && (
          <>
            <label className="caixa">
              <input type="checkbox" checked={aceitou} onChange={(e) => setAceitou(e.target.checked)} />
              <span>{CONSENTIMENTO.texto}</span>
            </label>
            <button type="submit" className="principal" disabled={!aceitou || !valido}>
              {contar(situacao.sessao) ? 'Continuar' : 'Começar'} a sessão {situacao.sessao}
            </button>
          </>
        )}
      </form>
      <p role="status" className="retorno">
        {aviso}
      </p>
      {!!fichas?.length && (
        <div className="guardadas">
          <p className="dica">
            Exporte ao terminar cada sessão: limpar os dados do navegador apaga as gravações.
          </p>
          {confirmando ? (
            <div className="confirmacao" role="group" aria-label="Confirmar">
              <p>
                Apagar de vez as {fichas.length} gravações da pessoa {Number(numero)}? Não dá para desfazer. Os
                arquivos que você já exportou continuam onde estão.
              </p>
              <div className="botoes">
                <button type="button" onClick={apagar}>
                  Apagar
                </button>
                <button type="button" autoFocus onClick={() => setConfirmando(false)}>
                  Manter
                </button>
              </div>
            </div>
          ) : (
            <div className="botoes">
              <button type="button" onClick={exportar}>
                Exportar arquivo
              </button>
              <button type="button" onClick={() => setConfirmando(true)}>
                Apagar os dados desta pessoa
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  )
}

interface PropsDaSessao extends Props {
  roteiro: Roteiro
  pessoa: string
  sessao: number
  aoEncerrar: () => void
}

function Sessao(props: PropsDaSessao) {
  const { roteiro, pessoa, sessao, cameraPronta, aoLigar, aoLerRef, faixa, aoEncerrar } = props
  // o roteiro muda por dentro: isto só pede para mostrar de novo
  const [, mostrar] = useReducer((n: number) => n + 1, 0)
  const [erro, setErro] = useState<string | null>(null)
  const [revendo, setRevendo] = useState(false)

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

  const agora = performance.now()
  const { titulo, linha } = textos(roteiro, agora)
  const acabou = roteiro.fase === 'fim'
  const pausada = roteiro.fase === 'pausada'
  useEffect(() => {
    if (!pausada && !acabou) return manterTelaAcesa()
  }, [pausada, acabou])

  function alternarPausa() {
    if (pausada) {
      if (!cameraPronta) aoLigar()
      roteiro.continuar(performance.now())
      setRevendo(false)
    } else roteiro.pausar(performance.now())
    mostrar()
  }

  return (
    <section className="painel" aria-labelledby="titulo-sessao">
      {faixa &&
        cameraPronta &&
        createPortal(
          <div className="pedido" data-fase={roteiro.fase}>
            <p className="titulo">{titulo}</p>
            <p>{linha}</p>
            <progress value={roteiro.progresso(agora)} aria-hidden="true" />
          </div>,
          faixa,
        )}
      <h1 id="titulo-sessao">
        {acabou ? `Sessão ${sessao} completa` : `Sessão ${sessao}, pessoa ${Number(pessoa.slice(1))}`}
      </h1>
      {/* o leitor de tela anuncia só a troca de palavra, e não a contagem */}
      <p role="status" className="so-para-leitor">
        {titulo}
      </p>
      {acabou ? (
        <p>
          {sessao < SESSOES
            ? 'Levante, descanse e volte daqui a 30 minutos ou mais para a próxima. Antes, exporte o arquivo na tela anterior.'
            : 'Terminou. Exporte o arquivo na tela anterior.'}
        </p>
      ) : (
        <>
          <p className="restam">
            <b>{roteiro.restam}</b> {roteiro.restam === 1 ? 'gravação' : 'gravações'} para terminar
          </p>
          {!revendo && (
            <ol className="passos">
              <li>Olhe para a câmera, com a boca fechada e parada.</li>
              <li>Quando a faixa ficar amarela, articule a palavra uma vez, sem som.</li>
              <li>Fique com a boca parada até a barra terminar.</li>
            </ol>
          )}
        </>
      )}
      {(erro || (pausada && roteiro.mensagem)) && (
        <p role="alert" className="ressalva">
          {erro ?? roteiro.mensagem}
        </p>
      )}
      <div className="botoes">
        {!acabou && (
          <button type="button" className="principal" onClick={alternarPausa}>
            {pausada ? 'Continuar' : 'Pausar'}
          </button>
        )}
        <button
          type="button"
          aria-disabled={!roteiro.podeDesfazer}
          onClick={() => {
            if (!roteiro.podeDesfazer) return
            setRevendo(true)
            roteiro.pausar(performance.now())
            mostrar()
          }}
        >
          Ver a última
        </button>
        <button
          type="button"
          aria-disabled={!roteiro.podeDesfazer}
          onClick={() => {
            setErro(null)
            setRevendo(false)
            roteiro
              .desfazer(performance.now())
              .catch((falha) => setErro(`Não foi possível apagar. ${explicar(falha)}`))
            mostrar()
          }}
        >
          Apagar a última
        </button>
        <button type="button" onClick={aoEncerrar}>
          {acabou ? 'Voltar' : 'Encerrar'}
        </button>
      </div>
      {revendo && roteiro.ultima && <Rever key={roteiro.restam} {...roteiro.ultima} />}
      {!acabou && !revendo && <p className="dica">O que já foi gravado fica guardado. Dá para continuar outro dia.</p>}
    </section>
  )
}
