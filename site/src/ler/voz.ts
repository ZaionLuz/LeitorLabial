/** Só vozes instaladas no aparelho: as outras mandam o texto para um servidor. */
export const vozLocal = () =>
  globalThis.speechSynthesis
    ?.getVoices()
    .find((v) => v.localService && v.lang.replace('_', '-').toLowerCase() === 'pt-br') ?? null

export function falar(texto: string) {
  const voz = vozLocal()
  if (!voz) return
  const fala = new SpeechSynthesisUtterance(texto)
  fala.voice = voz
  fala.lang = voz.lang
  speechSynthesis.cancel()
  speechSynthesis.speak(fala)
}
