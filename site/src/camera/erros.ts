const PAROU = 'CameraParou'

const MENSAGENS: Record<string, string> = {
  NotAllowedError:
    'Sem permissão para usar a câmera. Libere no ícone de câmera da barra de endereço e tente de novo.',
  NotFoundError: 'Nenhuma câmera encontrada neste aparelho.',
  NotReadableError: 'A câmera está em uso por outro programa. Feche-o e tente de novo.',
  [PAROU]: 'A câmera parou: foi desconectada ou perdeu a permissão. Confira e ligue de novo.',
}

/** O navegador avisa que a câmera parou com um evento, sem erro: este erro leva o aviso para a tela. */
export const cameraParou = () => Object.assign(new Error('a câmera parou'), { name: PAROU })

export function mensagemDeErro(erro: unknown): string {
  if (!(erro instanceof Error)) return 'Não foi possível ligar a câmera ou o detector.'
  return MENSAGENS[erro.name] ?? `Não foi possível ligar a câmera ou o detector: ${erro.message}`
}
