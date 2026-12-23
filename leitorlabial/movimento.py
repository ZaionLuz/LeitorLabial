"""Acha quando a boca começa e quando termina de se mexer.

O treino e o uso ao vivo precisam usar esta mesma conta: um modelo treinado com trechos cortados de
um jeito não serve para trechos cortados de outro.

As velocidades são em distâncias entre os olhos por segundo. Os limites foram escolhidos em
23/12/2026, olhando só as 6 primeiras gravações da sessão 1 da pessoa 1: parada, a boca ficava entre
0,01 e 0,03; articulando, entre 0,10 e 0,50.
"""

import numpy as np

VELOCIDADE_MINIMA = 0.08
# no meio de "dor" a boca fica aberta e parada por meio segundo: isso ainda é a mesma palavra
PAUSA_DENTRO_DA_PALAVRA_MS = 600
DURACAO_MINIMA_MS = 200
FOLGA_MS = 100
# os pontos tremem de um quadro para o outro
QUADROS_DA_MEDIA = 5


def velocidade(tempos_ms, boca):
    """Velocidade média dos pontos em cada quadro. `boca` é (quadros, pontos, 2 ou 3)."""
    if len(boca) < 2:
        return np.zeros(len(boca))
    borda = QUADROS_DA_MEDIA // 2
    com_bordas = np.pad(boca[..., :2], ((borda, borda), (0, 0), (0, 0)), mode="edge")
    somas = np.cumsum(np.concatenate([np.zeros_like(com_bordas[:1]), com_bordas]), axis=0)
    suave = (somas[QUADROS_DA_MEDIA:] - somas[:-QUADROS_DA_MEDIA]) / QUADROS_DA_MEDIA
    andou = np.linalg.norm(np.diff(suave, axis=0), axis=2).mean(axis=1)
    rapidez = andou / (np.diff(tempos_ms) / 1000)
    return np.concatenate([rapidez[:1], rapidez])


def achar_trecho(tempos_ms, boca):
    """(primeiro, último + 1) do maior trecho com movimento, ou None se a boca ficou parada."""
    tempos_ms = np.asarray(tempos_ms)
    ativos = np.flatnonzero(velocidade(tempos_ms, boca) > VELOCIDADE_MINIMA)
    if not len(ativos):
        return None
    # uma pausa longa separa dois movimentos
    cortes = np.flatnonzero(np.diff(tempos_ms[ativos]) > PAUSA_DENTRO_DA_PALAVRA_MS) + 1
    maior = max(np.split(ativos, cortes), key=lambda t: tempos_ms[t[-1]] - tempos_ms[t[0]])
    inicio, fim = tempos_ms[maior[0]], tempos_ms[maior[-1]]
    if fim - inicio < DURACAO_MINIMA_MS:
        return None
    dentro = np.flatnonzero((tempos_ms >= inicio - FOLGA_MS) & (tempos_ms <= fim + FOLGA_MS))
    return int(dentro[0]), int(dentro[-1]) + 1
