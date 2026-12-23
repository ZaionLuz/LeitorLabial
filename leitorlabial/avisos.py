"""O que pode atrapalhar a leitura: pouca luz e rosto fora do quadro."""

import numpy as np

POUCA_LUZ = "Pouca luz no rosto. Acenda uma luz à sua frente."
SEM_ROSTO = "Nenhum rosto na imagem. Fique de frente para a câmera."
ROSTO_FORA = "Rosto saindo do quadro. Volte para o centro."

# De 0 (preto) a 255 (branco).
BRILHO_MINIMO = 60
# O rosto precisa ficar a esta distância da borda, como fração da imagem.
MARGEM = 0.02


def medir_brilho(imagem, pontos):
    """Brilho médio do rosto, ou da imagem toda se não houver rosto nela."""
    if pontos is not None:
        altura, largura = imagem.shape[:2]
        tamanho = (largura, altura)
        x0, y0 = np.clip(pontos[:, :2].min(axis=0) * tamanho, 0, tamanho).astype(int)
        x1, y1 = np.clip(pontos[:, :2].max(axis=0) * tamanho, 0, tamanho).astype(int)
        if x1 > x0 and y1 > y0:
            imagem = imagem[y0:y1, x0:x1]
    return float(imagem.mean())


def avaliar(brilho, pontos):
    """A lista de avisos do quadro, vazia quando está tudo certo."""
    avisos = []
    if brilho < BRILHO_MINIMO:
        avisos.append(POUCA_LUZ)
    if pontos is None:
        avisos.append(SEM_ROSTO)
    elif pontos[:, :2].min() < MARGEM or pontos[:, :2].max() > 1 - MARGEM:
        avisos.append(ROSTO_FORA)
    return avisos
