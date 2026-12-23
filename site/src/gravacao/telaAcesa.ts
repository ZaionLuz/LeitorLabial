/**
 * Pede ao aparelho para não apagar a tela: na gravação quase não se toca nela. Devolve como soltar.
 * Quem não sabe fazer isso, ou recusa (pouca bateria, por exemplo), segue como antes.
 */
export function manterTelaAcesa(): () => void {
  let solta = false
  let trava: WakeLockSentinel | undefined
  void navigator.wakeLock
    ?.request('screen')
    .then((nova) => {
      if (solta) return nova.release()
      trava = nova
    })
    .catch(() => {})
  return () => {
    solta = true
    void trava?.release().catch(() => {})
  }
}
