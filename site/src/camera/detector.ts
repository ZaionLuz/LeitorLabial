import type { FaceLandmarker, NormalizedLandmark } from '@mediapipe/tasks-vision'
import { TOTAL_DE_PONTOS, type PontosDoRosto } from '../boca/pontos.ts'

/** Vai em cada gravação: outra versão, ou a placa de vídeo, pode dar pontos um pouco diferentes. */
export const MEDIAPIPE = { versao: '0.10.21', delegado: 'CPU' } as const

/**
 * Tudo vem do próprio site, nada de CDN, e só é baixado quando a câmera é ligada. Sempre no
 * processador, como no Python: assim, uma sessão não sai diferente da outra por causa da placa de vídeo.
 */
export async function criarDetector(): Promise<FaceLandmarker> {
  const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision')
  const pasta = import.meta.env.BASE_URL
  return FaceLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(`${pasta}wasm`), {
    baseOptions: { modelAssetPath: `${pasta}modelo/face_landmarker.task`, delegate: MEDIAPIPE.delegado },
    runningMode: 'VIDEO',
    numFaces: 1,
  })
}

/** Põe os 478 pontos em fila, ou devolve null sem rosto. */
export function emFila(rosto: NormalizedLandmark[] | undefined): PontosDoRosto | null {
  if (rosto?.length !== TOTAL_DE_PONTOS) return null
  const pontos = new Float32Array(3 * TOTAL_DE_PONTOS)
  rosto.forEach(({ x, y, z }, i) => pontos.set([x, y, z], 3 * i))
  return pontos
}
