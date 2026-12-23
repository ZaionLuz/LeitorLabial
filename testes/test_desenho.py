import numpy as np

from leitorlabial.desenho import desenhar_boca
from rosto_de_teste import ALTURA, LARGURA, rosto


def test_desenha_a_boca_espelhada_e_nao_mexe_na_imagem_original():
    imagem = np.zeros((ALTURA, LARGURA, 3), dtype=np.uint8)
    tela = desenhar_boca(imagem, rosto(centro=(200, 240)))
    assert not imagem.any()
    _, colunas = tela.any(axis=2).nonzero()
    assert abs(colunas.mean() - (LARGURA - 200)) < 3


def test_sem_rosto_ou_com_rosto_fora_nao_quebra():
    imagem = np.zeros((ALTURA, LARGURA, 3), dtype=np.uint8)
    assert not desenhar_boca(imagem, None).any()
    assert not desenhar_boca(imagem, rosto(centro=(-900, 240))).any()
