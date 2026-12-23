"""Desenha os pontos da boca na imagem da câmera."""

import cv2
import numpy as np

from leitorlabial.boca import BOCA, LABIO_DE_DENTRO, LABIO_DE_FORA

# em BGR, a ordem de cores do OpenCV
LINHA = (120, 190, 255)
PONTO = (255, 255, 255)
_PRECISAO = 4  # bits de fração: o OpenCV desenha entre dois pixels, e a linha não treme


def desenhar_boca(imagem, pontos):
    """Devolve uma cópia espelhada, como num espelho, com os dois contornos da boca."""
    tela = imagem.copy()
    if pontos is not None:
        altura, largura = imagem.shape[:2]
        px = np.rint(pontos[:, :2] * (largura, altura) * 2**_PRECISAO).astype(np.int32)
        for contorno in (LABIO_DE_FORA, LABIO_DE_DENTRO):
            volta = px[list(contorno)].reshape(-1, 1, 2)
            cv2.polylines(tela, [volta], True, LINHA, 1, cv2.LINE_AA, _PRECISAO)
        for x, y in px[list(BOCA)].tolist():
            cv2.circle(tela, (x, y), 2 * 2**_PRECISAO, PONTO, -1, cv2.LINE_AA, _PRECISAO)
    return cv2.flip(tela, 1)
