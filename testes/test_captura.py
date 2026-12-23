import threading

import numpy as np
import pytest

from leitorlabial import captura
from leitorlabial.avisos import SEM_ROSTO
from leitorlabial.captura import Captura, ErroDeCamera
from rosto_de_teste import ALTURA, LARGURA, rosto


class CameraFalsa:
    """Entrega `quadros` imagens e depois falha, como uma webcam que foi desconectada."""

    def __init__(self, quadros):
        self.restam = quadros
        self.solta = False

    def read(self):
        self.restam -= 1
        if self.restam < 0:
            return False, None
        return True, np.full((ALTURA, LARGURA, 3), 130, dtype=np.uint8)

    def release(self):
        self.solta = True


class DetectorFalso:
    def __init__(self, pontos):
        self.pontos = pontos
        self.tempos = []
        self.fechado = False

    def detectar(self, imagem, tempo_ms):
        self.tempos.append(tempo_ms)
        return self.pontos

    def fechar(self):
        self.fechado = True


@pytest.fixture(autouse=True)
def sem_espera(monkeypatch):
    monkeypatch.setattr(captura.time, "sleep", lambda segundos: None)


def rodar(camera, detector):
    linha = Captura(lambda: camera, lambda: detector)
    linha.start()
    linha.join(timeout=10)
    assert not linha.is_alive()
    return linha


def test_entrega_a_boca_normalizada_e_sem_avisos():
    leitura = rodar(CameraFalsa(3), DetectorFalso(rosto())).leitura
    assert leitura.boca.shape == (40, 3)
    assert leitura.avisos == []


def test_so_diz_a_velocidade_depois_de_alguns_quadros():
    assert rodar(CameraFalsa(3), DetectorFalso(rosto())).leitura.quadros_por_segundo is None
    assert rodar(CameraFalsa(60), DetectorFalso(rosto())).leitura.quadros_por_segundo > 0


def test_sem_rosto_nao_ha_boca():
    leitura = rodar(CameraFalsa(3), DetectorFalso(None)).leitura
    assert leitura.boca is None
    assert leitura.avisos == [SEM_ROSTO]


def test_o_tempo_sempre_cresce_mesmo_com_quadros_no_mesmo_milissegundo():
    """O MediaPipe recusa dois quadros com o mesmo tempo."""
    detector = DetectorFalso(rosto())
    rodar(CameraFalsa(200), detector)
    assert len(detector.tempos) == 200
    assert (np.diff(detector.tempos) > 0).all()


def test_camera_desconectada_vira_mensagem_e_libera_tudo():
    camera, detector = CameraFalsa(2), DetectorFalso(rosto())
    linha = rodar(camera, detector)
    assert "parou de mandar imagem" in linha.erro
    assert camera.solta and detector.fechado


def test_sem_camera_vira_mensagem():
    def sem_camera():
        raise ErroDeCamera("Nenhuma câmera encontrada.")

    linha = Captura(sem_camera, lambda: DetectorFalso(None))
    linha.start()
    linha.join(timeout=10)
    assert linha.erro == "Nenhuma câmera encontrada."


def test_parar_libera_a_camera_sem_erro():
    camera, detector = CameraFalsa(10**9), DetectorFalso(rosto())
    linha = Captura(lambda: camera, lambda: detector)
    linha.start()
    linha.parar()
    linha.join(timeout=10)
    assert not linha.is_alive() and linha.erro is None
    assert detector.fechado


def test_parar_durante_o_carregamento_nem_abre_a_camera():
    carregando, pode_seguir = threading.Event(), threading.Event()
    detector, aberturas = DetectorFalso(None), []

    def carregar_devagar():
        carregando.set()
        pode_seguir.wait(timeout=10)
        return detector

    linha = Captura(lambda: aberturas.append(1), carregar_devagar)
    linha.start()
    assert carregando.wait(timeout=10)
    linha.parar()
    pode_seguir.set()
    linha.join(timeout=10)
    assert not linha.is_alive() and linha.erro is None
    assert not aberturas and detector.fechado


def test_guarda_todos_os_quadros_enquanto_grava():
    linha = Captura(lambda: CameraFalsa(20), lambda: DetectorFalso(rosto()))
    linha.comecar_gravacao()
    linha.start()
    linha.join(timeout=10)
    guardadas = linha.terminar_gravacao()
    assert len(guardadas) == 20
    assert guardadas[-1] is linha.leitura
    assert linha.terminar_gravacao() == []
