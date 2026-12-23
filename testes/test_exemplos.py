import numpy as np
import pytest

from fala_de_teste import MOVIMENTOS, gravacao
from leitorlabial.exemplos import PASSOS, VALORES, boca_da_gravacao, exemplo_da_gravacao
from leitorlabial.movimento import achar_trecho


def trecho_em_ms(fala):
    tempos, boca = boca_da_gravacao(fala)
    trecho = achar_trecho(tempos, boca)
    return trecho and (tempos[trecho[0]], tempos[trecho[1] - 1])


@pytest.mark.parametrize("palavra", MOVIMENTOS)
def test_acha_o_inicio_e_o_fim_do_movimento(palavra):
    inicio, fim = trecho_em_ms(gravacao(palavra))
    segundos = MOVIMENTOS[palavra][2]
    assert 450 <= inicio <= 850
    assert abs(fim - (700 + 1000 * segundos)) <= 350


@pytest.mark.parametrize("fps", [20, 30])
def test_boca_parada_nao_tem_movimento(fps):
    assert trecho_em_ms(gravacao("nada", parada=True, fps=fps)) is None


def test_boca_parada_com_a_cabeca_andando_nao_tem_movimento():
    fala = gravacao("nada", parada=True)
    fala.pontos[:, :, 0] += np.linspace(0, 0.2, len(fala.pontos))[:, None]
    assert trecho_em_ms(fala) is None


def test_poucos_quadros_nao_quebram():
    for quantos in (0, 1, 2):
        assert achar_trecho(np.arange(quantos) * 33, np.zeros((quantos, 40, 3))) is None


def test_o_exemplo_tem_tamanho_fixo_e_guarda_a_duracao():
    curta, longa = exemplo_da_gravacao(gravacao("dor")), exemplo_da_gravacao(gravacao("obrigado"))
    assert curta.sequencia.shape == longa.sequencia.shape == (PASSOS, VALORES)
    assert curta.segundos < longa.segundos


def test_a_pose_da_pessoa_quase_nao_muda_o_exemplo():
    igual = lambda: np.random.default_rng(3)
    reta = exemplo_da_gravacao(gravacao("água", sorteio=igual()))
    torta = exemplo_da_gravacao(gravacao("água", sorteio=igual(), centro=(250, 200), escala=1.4, graus=20))
    outra = exemplo_da_gravacao(gravacao("dor", sorteio=igual()))
    distancia = lambda a, b: np.abs(a.sequencia - b.sequencia).mean()
    assert distancia(reta, torta) < distancia(reta, outra) / 4


def test_quadros_sem_rosto_sao_pulados():
    fala = gravacao("água")
    fala.pontos[30:33] = np.nan
    exemplo = exemplo_da_gravacao(fala)
    assert np.isfinite(exemplo.sequencia).all()


def test_sem_movimento_nao_ha_sequencia():
    exemplo = exemplo_da_gravacao(gravacao("nada", parada=True))
    assert exemplo.sequencia is None and exemplo.segundos == 0
