import numpy as np
import pytest
from mediapipe.tasks.python.vision import FaceLandmarksConnections

from leitorlabial.boca import LABIO_DE_DENTRO, LABIO_DE_FORA
from leitorlabial.detector import MODELO, DetectorDeRosto


def test_os_contornos_da_boca_sao_os_do_mediapipe_instalado():
    do_mediapipe = {
        frozenset((c.start, c.end)) for c in FaceLandmarksConnections.FACE_LANDMARKS_LIPS
    }
    nossos = {
        frozenset((volta[i - 1], volta[i]))
        for volta in (LABIO_DE_FORA, LABIO_DE_DENTRO)
        for i in range(len(volta))
    }
    assert nossos == do_mediapipe


def test_sem_o_modelo_diz_o_que_fazer(tmp_path):
    with pytest.raises(FileNotFoundError, match="baixar_modelo"):
        DetectorDeRosto(tmp_path / "nao-existe.task")


@pytest.mark.skipif(not MODELO.exists(), reason="o modelo não foi baixado")
def test_imagem_vazia_nao_tem_rosto():
    detector = DetectorDeRosto()
    try:
        assert detector.detectar(np.zeros((480, 640, 3), dtype=np.uint8), 0) is None
    finally:
        detector.fechar()
