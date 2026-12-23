import type { ReactNode, RefObject } from 'react'
import type { Fase } from './useCamera.ts'

interface Props {
  fase: Fase
  avisos: readonly string[]
  erro: string | null
  videoRef: RefObject<HTMLVideoElement | null>
  telaRef: RefObject<HTMLCanvasElement | null>
  botaoRef: RefObject<HTMLButtonElement | null>
  aoAlternar: () => void
  /** Fica por cima do vídeo, perto da câmera. */
  children?: ReactNode
}

const SITUACOES: Record<Exclude<Fase, 'pronta'>, string> = {
  desligada: 'Câmera desligada.',
  permissao: 'Permita o uso da câmera quando o navegador perguntar.',
  carregando: 'Carregando o detector do rosto. Na primeira vez, são cerca de 13 MB.',
}

export default function Camera(props: Props) {
  const { fase, avisos, erro, videoRef, telaRef, botaoRef, aoAlternar, children } = props
  const situacao = erro ?? (fase === 'pronta' ? (avisos[0] ?? 'Tudo certo') : SITUACOES[fase])
  const ligada = fase !== 'desligada'

  return (
    <section className="camera" data-fase={fase} aria-label="Câmera">
      <div className="espelho">
        {/* sem o botão de destacar o vídeo, que o Opera põe em cima da imagem */}
        <video ref={videoRef} muted playsInline disablePictureInPicture aria-label="Imagem da sua câmera" />
        <canvas ref={telaRef} aria-hidden="true" />
      </div>
      {children}
      <p role="status" className="situacao" data-aviso={fase === 'pronta' && avisos.length > 0}>
        {situacao}
      </p>
      <button type="button" className={ligada ? undefined : 'principal'} ref={botaoRef} onClick={aoAlternar}>
        {ligada ? 'Desligar câmera' : 'Ligar câmera'}
      </button>
    </section>
  )
}
