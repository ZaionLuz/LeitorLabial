"""Um rosto inventado, com os pontos no lugar certo o bastante para testar as contas."""

import numpy as np

from leitorlabial.boca import BASE_DO_NARIZ, BOCA, OLHO_DIREITO, OLHO_ESQUERDO, TOTAL_DE_PONTOS

LARGURA, ALTURA = 640, 480


def rosto(centro=(320, 240), escala=1.0, graus=0.0, abertura=10.0, largura_da_boca=60.0):
    """Os 478 pontos como o MediaPipe devolve: x e y de 0 a 1, z na escala do x."""
    px = np.zeros((TOTAL_DE_PONTOS, 3))
    # os outros pontos ficam espalhados num oval do tamanho do rosto
    volta = np.linspace(0, 2 * np.pi, TOTAL_DE_PONTOS)
    px[:, 0], px[:, 1] = 75 * np.cos(volta), 100 * np.sin(volta)
    px[OLHO_DIREITO] = (-45, -40, 0)
    px[OLHO_ESQUERDO] = (45, -40, 0)
    px[BASE_DO_NARIZ] = (0, 15, -20)
    volta = np.linspace(0, 2 * np.pi, len(BOCA), endpoint=False)
    px[list(BOCA), 0] = largura_da_boca / 2 * np.cos(volta)
    px[list(BOCA), 1] = 45 + abertura * np.sin(volta)
    px[list(BOCA), 2] = -10

    a = np.deg2rad(graus)
    giro = np.array([[np.cos(a), -np.sin(a), 0], [np.sin(a), np.cos(a), 0], [0, 0, 1]])
    px = px @ giro.T * escala + (*centro, 0)
    return px / (LARGURA, ALTURA, LARGURA)
