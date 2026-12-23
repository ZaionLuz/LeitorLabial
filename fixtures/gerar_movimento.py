"""Grava em movimento.json o resultado da conta em Python, para o teste do site comparar."""

import json
from pathlib import Path

import numpy as np

from leitorlabial.exemplos import sequencia_da_boca

tempos = np.arange(75) * 33.0 + np.arange(75) % 3
# 40 pontos parados que abrem e fecham uma vez no meio do trecho
t = np.clip((tempos - 700) / 900, 0, 1)
abertura = np.sin(np.pi * t) ** 2
base = np.array([[np.cos(a) * 0.4, np.sin(a) * 0.15] for a in np.linspace(0, 2 * np.pi, 40, endpoint=False)])
boca = base[None] * np.stack([1 - 0.1 * abertura, 1 + 1.5 * abertura], axis=1)[:, None, :]
boca = np.round(boca, 6)

sequencia, segundos = sequencia_da_boca(tempos, boca)
saida = {
    "tempos": tempos.tolist(),
    "boca": boca.tolist(),
    "sequencia": np.round(sequencia, 6).tolist(),
    "segundos": segundos,
}
Path(__file__).with_name("movimento.json").write_text(json.dumps(saida), encoding="utf-8")
