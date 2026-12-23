import type { FaceLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'
import { TOTAL_DE_PONTOS, type PontosDoRosto } from '../boca/pontos.ts'

/** Vai em cada gravação: outra versão pode dar pontos um pouco diferentes. */
export const VERSAO_DO_MEDIAPIPE = '0.10.21'

/** Quem faz as contas: a placa de vídeo ou o processador. */
export type Delegado = 'GPU' | 'CPU'

/**
 * Tudo vem do próprio site, nada de CDN, e só é baixado quando a câmera é ligada. No computador do
 * desenvolvimento, cada quadro leva 13 ms na placa de vídeo e 28 no processador, e a 30 quadros por
 * segundo só há 33. O processador fica para quem não tem placa que sirva.
 */
export async function criarDetector(): Promise<{ detector: FaceLandmarker; delegado: Delegado }> {
  const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision')
  const pasta = import.meta.env.BASE_URL
  const arquivos = await FilesetResolver.forVisionTasks(`${pasta}wasm`)
  const criar = async (delegado: Delegado) => ({
    detector: await FaceLandmarker.createFromOptions(arquivos, {
      baseOptions: { modelAssetPath: `${pasta}modelo/face_landmarker.task`, delegate: delegado },
      runningMode: 'VIDEO',
      numFaces: 1,
    }),
    delegado,
  })
  return criar('GPU').catch(() => criar('CPU'))
}

/** Põe os 478 pontos em fila, ou devolve null sem rosto. */
export function emFila(rosto: NormalizedLandmark[] | undefined): PontosDoRosto | null {
  if (rosto?.length !== TOTAL_DE_PONTOS) return null
  const pontos = new Float32Array(3 * TOTAL_DE_PONTOS)
  rosto.forEach(({ x, y, z }, i) => pontos.set([x, y, z], 3 * i))
  return pontos
}
