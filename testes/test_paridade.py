"""O site refaz em TypeScript as contas de boca.py e avisos.py. fixtures/boca.json prende os dois lados.

Se uma conta mudar de propósito, refaça o arquivo:  python testes/test_paridade.py
"""

import json
import sys
from pathlib import Path

import numpy as np

sys.path[:0] = [str(Path(__file__).parent), str(Path(__file__).parent.parent)]

from leitorlabial import avisos
from leitorlabial.boca import normalizar, recortar
from rosto_de_teste import ALTURA, LARGURA, rosto

ARQUIVO = Path(__file__).parent.parent / "fixtures" / "boca.json"
POSES = (
    {},
    {"centro": (200, 300), "escala": 0.6, "graus": 20, "abertura": 25},
    {"centro": (420, 200), "escala": 1.5, "graus": -12, "largura_da_boca": 30},
    {"centro": (40, 240)},
)


def imagem():
    """A mesma imagem, em BGR, que o teste do site monta em RGBA."""
    y, x = np.mgrid[:ALTURA, :LARGURA]
    canais = [90 + 80 * np.sin(x / 40), 110 + 60 * np.cos(y / 30), 60 + 40 * np.sin((x + y) / 50)]
    return np.floor(np.stack(canais[::-1], axis=2)).astype(np.uint8)


def casos():
    foto = imagem()
    for pose in POSES:
        # o navegador recebe os pontos com esta precisão
        pontos = rosto(**pose).astype(np.float32)
        brilho = avisos.medir_brilho(foto, pontos)
        yield {
            "pontos": pontos.ravel().tolist(),
            "normalizados": normalizar(pontos, LARGURA, ALTURA)[:, :2].tolist(),
            "recorte": recortar(foto, pontos)[::8, ::8].ravel().tolist(),
            "brilho": brilho,
            "avisos": avisos.avaliar(brilho, pontos, 30),
        }


def test_o_arquivo_que_o_site_usa_esta_em_dia():
    guardados = json.loads(ARQUIVO.read_text(encoding="utf-8"))["casos"]
    for guardado, caso in zip(guardados, casos(), strict=True):
        assert guardado["avisos"] == caso["avisos"]
        for nome in ("pontos", "normalizados", "recorte", "brilho"):
            np.testing.assert_allclose(guardado[nome], caso[nome], atol=1e-6)


if __name__ == "__main__":
    dados = {"largura": LARGURA, "altura": ALTURA, "casos": list(casos())}
    ARQUIVO.write_text(json.dumps(dados, ensure_ascii=False), encoding="utf-8")
