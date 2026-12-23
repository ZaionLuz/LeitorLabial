import numpy as np
import pytest

from leitorlabial.avisos import POUCA_LUZ, avaliar
from leitorlabial.boca import normalizar
from leitorlabial.captura import Leitura
from leitorlabial.janela import Janela
from rosto_de_teste import ALTURA, LARGURA, rosto


class CapturaFalsa:
    def __init__(self):
        self.leitura = self.erro = None
        self.parada = False

    def start(self):
        pass

    def parar(self):
        self.parada = True

    def join(self, timeout):
        pass


def leitura(brilho=130.0):
    pontos = rosto()
    return Leitura(
        imagem=np.full((ALTURA, LARGURA, 3), 130, dtype=np.uint8),
        tempo_ms=0,
        pontos=pontos,
        boca=normalizar(pontos, LARGURA, ALTURA),
        brilho=brilho,
        avisos=avaliar(brilho, pontos, 30.0),
        quadros_por_segundo=30.0,
    )


@pytest.fixture
def janela():
    nova = Janela(CapturaFalsa)
    nova.withdraw()
    yield nova
    nova.fechar()


def recado(janela):
    return janela.video.itemcget(janela._recado, "text")


def test_mostra_os_avisos_e_a_boca(janela):
    captura = janela._captura
    assert recado(janela) == "Abrindo a câmera…"

    captura.leitura = leitura()
    janela._atualizar(captura)
    assert "Tudo certo" in janela.avisos["text"]
    assert len(janela.boca.find_all()) == 2  # o contorno de fora e o de dentro

    captura.leitura = leitura(brilho=20.0)
    janela._atualizar(captura)
    assert janela.avisos["text"] == f"⚠ {POUCA_LUZ}"


def test_erro_da_camera_aparece_e_da_para_ligar_de_novo(janela):
    primeira = janela._captura
    primeira.erro = "Nenhuma câmera encontrada."
    janela._atualizar(primeira)
    assert recado(janela) == "Nenhuma câmera encontrada."
    assert janela.botao["text"] == "Ligar câmera"

    janela.alternar()
    assert janela._captura is not primeira
    assert janela.botao["text"] == "Desligar câmera"


def test_desligar_para_a_captura_e_apaga_a_imagem(janela):
    captura = janela._captura
    captura.leitura = leitura()
    janela._atualizar(captura)
    janela.alternar()
    assert captura.parada
    assert janela.video.itemcget(janela._quadro, "image") == ""
    assert not janela.boca.find_all()
