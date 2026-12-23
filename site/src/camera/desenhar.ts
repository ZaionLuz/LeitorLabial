import { BOCA, POR_CONTORNO, type PontosDoRosto } from '../boca/pontos.ts'

/** Marca os lábios sobre o vídeo: os dois contornos e os 40 pontos. */
export function desenharBoca(contexto: CanvasRenderingContext2D, pontos: PontosDoRosto | null) {
  const { width, height } = contexto.canvas
  contexto.clearRect(0, 0, width, height)
  if (!pontos) return
  const lugares = BOCA.map((i) => [pontos[3 * i] * width, pontos[3 * i + 1] * height] as const)

  contexto.lineWidth = 1.5
  contexto.strokeStyle = '#f4ecea'
  for (const inicio of [0, POR_CONTORNO]) {
    contexto.beginPath()
    for (const [x, y] of lugares.slice(inicio, inicio + POR_CONTORNO)) contexto.lineTo(x, y)
    contexto.closePath()
    contexto.stroke()
  }

  // âmbar com contorno escuro: visível em qualquer pele e com qualquer luz
  contexto.lineWidth = 1
  contexto.strokeStyle = '#2c001f'
  contexto.fillStyle = '#ffc233'
  for (const [x, y] of lugares) {
    contexto.beginPath()
    contexto.arc(x, y, 2.5, 0, 2 * Math.PI)
    contexto.fill()
    contexto.stroke()
  }
}
