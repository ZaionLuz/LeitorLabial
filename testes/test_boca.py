import numpy as np
import pytest

from leitorlabial.boca import BOCA, OLHO_DIREITO, OLHO_ESQUERDO, normalizar
from rosto_de_teste import ALTURA, LARGURA, rosto


def norm(**opcoes):
    return normalizar(rosto(**opcoes), LARGURA, ALTURA)


def test_devolve_x_y_z_de_cada_ponto_da_boca():
    assert norm().shape == (len(BOCA), 3) == (40, 3)


@pytest.mark.parametrize(
    "mudanca",
    [
        {"centro": (200, 300)},
        {"escala": 0.5},
        {"escala": 1.8},
        {"graus": 25},
        {"graus": -40},
        {"centro": (400, 180), "escala": 1.3, "graus": 15},
    ],
)
def test_posicao_tamanho_e_inclinacao_nao_mudam_o_resultado(mudanca):
    np.testing.assert_allclose(norm(**mudanca), norm(), atol=1e-9)


def test_boca_aberta_continua_diferente_de_fechada():
    altura = lambda b: np.ptp(b[:, 1])
    assert altura(norm(abertura=30)) == pytest.approx(3 * altura(norm(abertura=10)))


def test_bico_continua_diferente_de_sorriso():
    """A escala não pode vir da boca: a largura dela é o que separa um "u" de um "i"."""
    largura = lambda b: np.ptp(b[:, 0])
    assert largura(norm(largura_da_boca=30)) == pytest.approx(largura(norm(largura_da_boca=60)) / 2)


def test_a_distancia_entre_os_olhos_vale_um():
    # a boca de teste tem 60 px e os olhos estão a 90 px um do outro
    assert np.ptp(norm()[:, 0]) == pytest.approx(60 / 90, abs=1e-3)


def test_recusa_pontos_no_formato_errado():
    with pytest.raises(ValueError, match="478"):
        normalizar(np.zeros((21, 3)), LARGURA, ALTURA)


def test_recusa_olhos_no_mesmo_lugar():
    pontos = rosto()
    pontos[OLHO_DIREITO] = pontos[OLHO_ESQUERDO]
    with pytest.raises(ValueError, match="olhos"):
        normalizar(pontos, LARGURA, ALTURA)
