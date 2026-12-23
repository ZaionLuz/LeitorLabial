import numpy as np
import pytest

from leitorlabial.avisos import (
    CAMERA_LENTA,
    POUCA_LUZ,
    ROSTO_FORA,
    SEM_ROSTO,
    avaliar,
    medir_brilho,
)
from rosto_de_teste import ALTURA, LARGURA, rosto


def imagem(brilho):
    return np.full((ALTURA, LARGURA, 3), brilho, dtype=np.uint8)


def avisos(quadro, pontos, quadros_por_segundo=30.0):
    return avaliar(medir_brilho(quadro, pontos), pontos, quadros_por_segundo)


def test_rosto_inteiro_e_iluminado_nao_tem_aviso():
    assert avisos(imagem(130), rosto()) == []


@pytest.mark.parametrize("centro", [(30, 240), (610, 240), (320, 60), (320, 430)])
def test_avisa_quando_o_rosto_sai_por_qualquer_lado(centro):
    assert avisos(imagem(130), rosto(centro=centro)) == [ROSTO_FORA]


def test_avisa_quando_nao_ha_rosto():
    assert avisos(imagem(130), None) == [SEM_ROSTO]


def test_no_escuro_sem_rosto_diz_que_falta_luz_e_que_nao_achou_o_rosto():
    assert avisos(imagem(10), None) == [POUCA_LUZ, SEM_ROSTO]


def test_contraluz_conta_so_a_luz_do_rosto():
    """Janela atrás da pessoa: a imagem é clara, mas o rosto está escuro."""
    quadro = imagem(230)
    quadro[130:350, 235:405] = 30
    assert avisos(quadro, rosto()) == [POUCA_LUZ]


def test_rosto_todo_fora_da_imagem_nao_quebra_a_conta_do_brilho():
    assert avisos(imagem(130), rosto(centro=(-400, 240))) == [ROSTO_FORA]


def test_escuro_e_fora_do_quadro_mostra_os_dois():
    assert avisos(imagem(20), rosto(centro=(30, 240))) == [POUCA_LUZ, ROSTO_FORA]


def test_camera_lenta_com_imagem_clara_tambem_avisa():
    """Com luz média, a webcam clareia a imagem demorando mais em cada quadro."""
    assert avisos(imagem(130), rosto(), 10.0) == [CAMERA_LENTA]


def test_no_escuro_basta_o_aviso_de_pouca_luz():
    assert avisos(imagem(20), rosto(), 10.0) == [POUCA_LUZ]


def test_nao_avisa_da_velocidade_antes_de_medir():
    assert avisos(imagem(130), rosto(), None) == []
