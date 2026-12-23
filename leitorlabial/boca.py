"""Os pontos da boca e a normalização deles.

Os números dos pontos são os do Face Landmarker do MediaPipe, que devolve 478 por rosto.
"""

import cv2
import numpy as np

# Mude quando a conta mudar: um modelo treinado só vale para a mesma versão.
VERSAO_DA_NORMALIZACAO = 1

TOTAL_DE_PONTOS = 478

# Cada contorno é uma volta completa, começando no canto direito da boca da pessoa.
LABIO_DE_FORA = (
    61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185,
)  # fmt: skip
LABIO_DE_DENTRO = (
    78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 415, 310, 311, 312, 13, 82, 81, 80, 191,
)  # fmt: skip
BOCA = LABIO_DE_FORA + LABIO_DE_DENTRO

# Os cantos de fora dos olhos e a base do nariz quase não se mexem quando a pessoa fala.
OLHO_DIREITO = 33
OLHO_ESQUERDO = 263
BASE_DO_NARIZ = 2

# O recorte da imagem: um quadrado com o lado igual à distância entre os olhos, ao redor da boca.
LADO_DO_RECORTE = 96
_CENTRO_DO_RECORTE = (0.0, 0.35)  # a partir da base do nariz, em distâncias entre os olhos


def _referencia(pontos, largura, altura):
    """Os pontos em pixels e o que tira deles a inclinação e o tamanho do rosto."""
    pontos = np.asarray(pontos, dtype=np.float64)
    if pontos.shape != (TOTAL_DE_PONTOS, 3):
        raise ValueError(f"esperados {TOTAL_DE_PONTOS} pontos com x, y e z; recebido {pontos.shape}")

    # em pixels, para um círculo continuar um círculo; o z usa mais ou menos a escala do x
    px = pontos * (largura, altura, largura)
    olhos = px[OLHO_ESQUERDO] - px[OLHO_DIREITO]
    escala = np.linalg.norm(olhos)  # com o z, encolhe menos quando o rosto vira de lado
    if escala == 0:
        raise ValueError("os dois olhos estão no mesmo lugar")

    angulo = np.arctan2(olhos[1], olhos[0])
    cosseno, seno = np.cos(angulo), np.sin(angulo)
    desfazer_giro = np.array([[cosseno, seno, 0], [-seno, cosseno, 0], [0, 0, 1]])
    return px, desfazer_giro, escala


def normalizar(pontos, largura, altura):
    """Transforma os 478 pontos nos 40 da boca, sem a posição, o tamanho e a inclinação do rosto.

    A base do nariz vira a origem, a linha dos olhos fica na horizontal e a distância entre os
    olhos vale 1. A escala não vem da boca porque a largura dela muda com o som: "u" fecha, "i"
    estica.
    """
    px, desfazer_giro, escala = _referencia(pontos, largura, altura)
    return (px[list(BOCA)] - px[BASE_DO_NARIZ]) @ desfazer_giro.T / escala


def recortar(imagem, pontos):
    """A região da boca em tons de cinza, com a mesma normalização dos pontos."""
    altura, largura = imagem.shape[:2]
    px, desfazer_giro, escala = _referencia(pontos, largura, altura)
    giro = desfazer_giro[:2, :2] * LADO_DO_RECORTE / escala
    destino = LADO_DO_RECORTE / 2 - np.array(_CENTRO_DO_RECORTE) * LADO_DO_RECORTE
    mover = destino - giro @ px[BASE_DO_NARIZ, :2]
    cinza = cv2.cvtColor(imagem, cv2.COLOR_BGR2GRAY)
    return cv2.warpAffine(cinza, np.column_stack([giro, mover]), (LADO_DO_RECORTE, LADO_DO_RECORTE))
