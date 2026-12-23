/** Os primeiros quadros da câmera costumam atrasar: a velocidade só é dita depois deles. */
const QUADROS_PARA_MEDIR = 30

/** Dá a cada quadro um tempo em ms inteiros, sempre crescente, e mede os quadros por segundo. */
export function criarRelogio() {
  let inicio: number | null = null
  let anterior = 0
  let intervalo: number | null = null
  let quadros = 0

  return function marcar(instante: number) {
    quadros++
    if (inicio === null) {
      inicio = instante
      return { tempoMs: 0, quadrosPorSegundo: null }
    }
    const tempoMs = Math.max(anterior + 1, Math.round(instante - inicio))
    const passou = tempoMs - anterior
    intervalo = intervalo === null ? passou : 0.9 * intervalo + 0.1 * passou
    anterior = tempoMs
    return { tempoMs, quadrosPorSegundo: quadros > QUADROS_PARA_MEDIR ? 1000 / intervalo : null }
  }
}
