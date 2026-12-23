import type { FaceLandmarker } from '@mediapipe/tasks-vision'
import { useEffect, useState, type RefObject } from 'react'
import { normalizar, recortar, type PontosDoRosto } from '../boca/pontos.ts'
import { avaliar, medirBrilho } from './avisos.ts'
import { desenharBoca } from './desenhar.ts'
import { criarDetector, emFila, type Delegado } from './detector.ts'
import { cameraParou, mensagemDeErro } from './erros.ts'
import { criarRelogio } from './velocidade.ts'

/** Tudo o que se sabe de um quadro. Nada aqui está espelhado. */
export interface Leitura {
  largura: number
  altura: number
  tempoMs: number
  pontos: PontosDoRosto | null
  /** Os 40 pontos da boca, normalizados. */
  boca: [number, number][] | null
  /** 96 × 96 da região da boca, em cinza. */
  recorte: Uint8Array | null
  avisos: string[]
  quadrosPorSegundo: number | null
  delegado: Delegado
}

export type Fase = 'desligada' | 'permissao' | 'carregando' | 'pronta'

/**
 * Enquanto `ligada` for true: abre a webcam, sem som, procura o rosto em cada quadro e entrega a
 * leitura à função guardada em `aoLerRef`. Ao desligar, libera a câmera e o detector.
 */
export function useCamera(
  ligada: boolean,
  videoRef: RefObject<HTMLVideoElement | null>,
  telaRef: RefObject<HTMLCanvasElement | null>,
  aoLerRef: RefObject<((leitura: Leitura) => void) | null>,
  aoFalhar: (mensagem: string) => void,
) {
  const [fase, setFase] = useState<Fase>('desligada')

  useEffect(() => {
    const video = videoRef.current
    const tela = telaRef.current
    const contexto = tela?.getContext('2d')
    // o detector, a luz e o recorte olham todos para esta mesma cópia do quadro
    const copia = document.createElement('canvas')
    const quadro = copia.getContext('2d', { willReadFrequently: true })
    if (!ligada || !video || !tela || !contexto || !quadro) return

    let encerrado = false
    let pedido = 0
    let camera: MediaStream | undefined
    let detector: FaceLandmarker | undefined
    let delegado: Delegado = 'GPU'
    const marcar = criarRelogio()

    const liberar = () => {
      camera?.getTracks().forEach((trilha) => trilha.stop())
      detector?.close()
      camera = undefined
      detector = undefined
    }
    const falhar = (erro: unknown) => {
      if (!encerrado) aoFalhar(mensagemDeErro(erro))
    }

    const ler: VideoFrameRequestCallback = (agora, dados) => {
      if (encerrado || !detector) return
      try {
        const { videoWidth: largura, videoHeight: altura } = video
        if (copia.width !== largura || copia.height !== altura) {
          copia.width = tela.width = largura
          copia.height = tela.height = altura
        }
        quadro.drawImage(video, 0, 0)
        const imagem = quadro.getImageData(0, 0, largura, altura)
        // o instante em que a câmera viu, e não o em que a página recebeu
        const { tempoMs, quadrosPorSegundo } = marcar(dados.captureTime ?? agora)
        const pontos = emFila(detector.detectForVideo(copia, tempoMs).faceLandmarks[0])
        const leitura: Leitura = {
          largura,
          altura,
          tempoMs,
          pontos,
          boca: pontos && normalizar(pontos, largura, altura),
          recorte: pontos && recortar(imagem, pontos),
          avisos: avaliar(medirBrilho(imagem, pontos), pontos, quadrosPorSegundo),
          quadrosPorSegundo,
          delegado,
        }
        desenharBoca(contexto, pontos)
        aoLerRef.current?.(leitura)
      } catch (erro) {
        falhar(erro)
        return
      }
      pedido = video.requestVideoFrameCallback(ler)
    }

    const iniciar = async () => {
      if (!navigator.mediaDevices) {
        throw new Error('a câmera só funciona em localhost ou em um endereço HTTPS')
      }
      if (!('requestVideoFrameCallback' in video)) {
        throw new Error('este navegador é antigo demais. Atualize-o ou use outro')
      }
      setFase('permissao')
      // baixa o detector enquanto a pessoa responde ao pedido da câmera
      const criando = criarDetector().then((novo) => {
        ;({ detector, delegado } = novo)
        if (encerrado) liberar()
      })
      criando.catch(() => {}) // o erro é tratado no await abaixo, se a câmera abrir
      camera = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
          facingMode: 'user',
        },
        audio: false,
      })
      if (encerrado) return liberar()
      // sem isto, a imagem congela quando a câmera é desconectada
      camera.getVideoTracks()[0].addEventListener('ended', () => falhar(cameraParou()))
      setFase('carregando')
      video.srcObject = camera
      await video.play()
      await criando
      if (encerrado) return liberar()
      setFase('pronta')
      pedido = video.requestVideoFrameCallback(ler)
    }

    iniciar().catch(falhar)

    return () => {
      encerrado = true
      if (pedido) video.cancelVideoFrameCallback(pedido)
      liberar()
      video.srcObject = null
      contexto.clearRect(0, 0, tela.width, tela.height)
      setFase('desligada')
    }
  }, [ligada, videoRef, telaRef, aoLerRef, aoFalhar])

  return fase
}
