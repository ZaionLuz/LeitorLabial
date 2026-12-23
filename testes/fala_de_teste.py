"""Gravações inventadas: cada "palavra" é um movimento diferente do rosto de teste."""

import numpy as np

from leitorlabial.gravacoes import Gravacao
from rosto_de_teste import ALTURA, LARGURA, rosto

ONDA = lambda t: np.sin(np.pi * t)
# palavra -> (quanto a boca abre, quanto ela alarga, segundos), com t de 0 a 1
MOVIMENTOS = {
    "água": (lambda t: 25 * abs(np.sin(2 * np.pi * t)), lambda t: 0 * t, 1.0),
    "dor": (lambda t: 20 * ONDA(t), lambda t: -25 * ONDA(t), 0.6),
    "ajuda": (lambda t: 25 * ONDA(t), lambda t: -20 * np.sin(2 * np.pi * t), 1.0),
    "banheiro": (lambda t: 15 * abs(np.sin(3 * np.pi * t)), lambda t: 20 * ONDA(t), 1.2),
    "obrigado": (lambda t: 10 * abs(np.sin(4 * np.pi * t)), lambda t: -15 * ONDA(t), 1.4),
    "nada": (lambda t: 0 * t, lambda t: 30 * ONDA(t), 1.0),
}


def gravacao(palavra, sessao=1, pessoa="P01", sorteio=None, parada=False, fps=30, **pose):
    """2,5 s: parada, o movimento começando em 0,7 s e parada de novo."""
    sorteio = sorteio or np.random.default_rng(0)
    abrir, alargar, segundos = MOVIMENTOS[palavra]
    segundos *= sorteio.uniform(0.85, 1.15)
    forca = 0 if parada else sorteio.uniform(0.8, 1.2)
    tempos = np.round(np.arange(int(2.5 * fps)) * 1000 / fps).astype(int)
    pontos = []
    for tempo in tempos:
        t = np.clip((tempo / 1000 - 0.7) / segundos, 0, 1)
        px = rosto(abertura=4 + forca * abrir(t), largura_da_boca=60 + forca * alargar(t), **pose)
        pontos.append(px + sorteio.normal(0, 0.1 / LARGURA, px.shape))  # o detector treme um pouco
    dados = {"palavra": palavra, "pessoa": pessoa, "sessao": sessao, "largura": LARGURA, "altura": ALTURA}
    return Gravacao(dados, tempos, np.array(pontos), None)
