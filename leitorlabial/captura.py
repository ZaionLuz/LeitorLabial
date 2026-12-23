"""Lê a webcam e analisa cada quadro numa linha de execução separada, para a janela não travar."""

import threading
import time
from dataclasses import dataclass

import cv2
import numpy as np

from leitorlabial.avisos import avaliar, medir_brilho
from leitorlabial.boca import normalizar

LARGURA, ALTURA, QUADROS_POR_SEGUNDO = 640, 480, 30
# a webcam pode falhar em alguns quadros ao ligar; depois disto, foi desligada ou está em uso
FALHAS_SEGUIDAS = 30
# quantos quadros esperar para dizer a velocidade: os primeiros costumam atrasar
QUADROS_PARA_MEDIR = 30


class ErroDeCamera(RuntimeError):
    pass


@dataclass(frozen=True)
class Leitura:
    """Tudo o que se sabe de um quadro. A imagem não está espelhada."""

    imagem: np.ndarray
    tempo_ms: int
    pontos: np.ndarray | None  # os 478 do rosto, como o MediaPipe devolve
    boca: np.ndarray | None  # os 40 da boca, normalizados
    brilho: float
    avisos: list
    quadros_por_segundo: float | None  # None nos primeiros quadros


def abrir_camera(numero=0):
    # DirectShow: na webcam usada no desenvolvimento, o modo padrão do Windows deu 13 quadros por
    # segundo, e este, 30
    camera = cv2.VideoCapture(numero, cv2.CAP_DSHOW)
    if not camera.isOpened():
        camera.release()
        raise ErroDeCamera("Nenhuma câmera encontrada. Confira se ela está ligada ao computador.")
    camera.set(cv2.CAP_PROP_FRAME_WIDTH, LARGURA)
    camera.set(cv2.CAP_PROP_FRAME_HEIGHT, ALTURA)
    camera.set(cv2.CAP_PROP_FPS, QUADROS_POR_SEGUNDO)
    return camera


def _criar_detector():
    # só aqui, porque importar o MediaPipe demora alguns segundos: a janela já está aberta
    from leitorlabial.detector import DetectorDeRosto

    return DetectorDeRosto()


class Captura(threading.Thread):
    """Enquanto roda, `leitura` é sempre a mais nova. Se algo falhar, `erro` diz o quê."""

    def __init__(self, abrir=abrir_camera, criar_detector=_criar_detector):
        # sem daemon: ao fechar a janela, o Python espera a câmera e o detector serem soltos
        super().__init__(daemon=False)
        self._abrir = abrir
        self._criar_detector = criar_detector
        self._parar = threading.Event()
        self._guardadas = None  # lista de leituras, só enquanto grava
        self.leitura = None
        self.erro = None

    def parar(self):
        self._parar.set()

    def comecar_gravacao(self):
        """Passa a guardar todos os quadros: a janela mostra só o mais novo e pularia alguns."""
        self._guardadas = []

    def terminar_gravacao(self):
        guardadas, self._guardadas = self._guardadas, None
        return guardadas or []

    def run(self):
        camera = detector = None
        try:
            detector = self._criar_detector()
            if self._parar.is_set():
                return
            camera = self._abrir()
            self._ler(camera, detector)
        except Exception as erro:  # a janela mostra a mensagem; sem isto, ela ficaria esperando
            self.erro = str(erro)
        finally:
            if camera is not None:
                camera.release()
            if detector is not None:
                detector.fechar()

    def _ler(self, camera, detector):
        inicio = time.monotonic()
        anterior = -1
        intervalo = None  # média dos últimos quadros, em ms
        falhas = quadros = 0
        while not self._parar.is_set():
            chegou, imagem = camera.read()
            if not chegou:
                falhas += 1
                if falhas >= FALHAS_SEGUIDAS:
                    raise ErroDeCamera(
                        "A câmera parou de mandar imagem. Feche outros programas que a usam."
                    )
                time.sleep(0.03)
                continue
            falhas = 0
            quadros += 1
            tempo_ms = max(anterior + 1, round((time.monotonic() - inicio) * 1000))
            if anterior >= 0:
                passou = tempo_ms - anterior
                intervalo = passou if intervalo is None else 0.9 * intervalo + 0.1 * passou
            anterior = tempo_ms
            velocidade = 1000 / intervalo if quadros > QUADROS_PARA_MEDIR else None

            pontos = detector.detectar(imagem, tempo_ms)
            altura, largura = imagem.shape[:2]
            brilho = medir_brilho(imagem, pontos)
            leitura = Leitura(
                imagem=imagem,
                tempo_ms=tempo_ms,
                pontos=pontos,
                boca=None if pontos is None else normalizar(pontos, largura, altura),
                brilho=brilho,
                avisos=avaliar(brilho, pontos, velocidade),
                quadros_por_segundo=velocidade,
            )
            guardadas = self._guardadas
            if guardadas is not None:
                guardadas.append(leitura)
            self.leitura = leitura
