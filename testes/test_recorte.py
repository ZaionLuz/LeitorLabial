import numpy as np
import pytest

from leitorlabial.boca import BOCA, LADO_DO_RECORTE, recortar
from rosto_de_teste import ALTURA, LARGURA, rosto


def com_a_boca_pintada(**opcoes):
    """Imagem preta com os pontos da boca brancos, e o recorte dela."""
    pontos = rosto(**opcoes)
    imagem = np.zeros((ALTURA, LARGURA, 3), dtype=np.uint8)
    for x, y in (pontos[list(BOCA), :2] * (LARGURA, ALTURA)).astype(int):
        imagem[y - 2 : y + 3, x - 2 : x + 3] = 255
    return recortar(imagem, pontos)


def centro(recorte):
    linhas, colunas = (recorte > 60).nonzero()
    return linhas.mean(), colunas.mean()


def test_o_recorte_e_cinza_e_tem_tamanho_fixo():
    recorte = com_a_boca_pintada()
    assert recorte.shape == (LADO_DO_RECORTE, LADO_DO_RECORTE)
    assert recorte.dtype == np.uint8


@pytest.mark.parametrize(
    "mudanca", [{"centro": (200, 200)}, {"escala": 1.6}, {"graus": 25}, {"graus": -30, "escala": 1.3}]
)
def test_a_boca_cai_no_mesmo_lugar_do_recorte(mudanca):
    assert centro(com_a_boca_pintada(**mudanca)) == pytest.approx(centro(com_a_boca_pintada()), abs=1.5)
