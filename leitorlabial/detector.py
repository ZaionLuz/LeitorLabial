"""Acha os pontos do rosto com o Face Landmarker do MediaPipe, só com o processador."""

from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import vision
from mediapipe.tasks.python.core.base_options import BaseOptions

MODELO = Path(__file__).resolve().parent.parent / "modelos" / "face_landmarker.task"


class DetectorDeRosto:
    def __init__(self, modelo=MODELO):
        if not modelo.exists():
            raise FileNotFoundError(
                "Falta o modelo do rosto. Rode: python -m leitorlabial.baixar_modelo"
            )
        self._detector = vision.FaceLandmarker.create_from_options(
            vision.FaceLandmarkerOptions(
                # o conteúdo, e não o caminho: evita problema com pastas que têm acento no nome
                base_options=BaseOptions(
                    model_asset_buffer=modelo.read_bytes(), delegate=BaseOptions.Delegate.CPU
                ),
                running_mode=vision.RunningMode.VIDEO,
                num_faces=1,
            )
        )

    def detectar(self, imagem, tempo_ms):
        """Os 478 pontos (x, y, z), ou None sem rosto. `tempo_ms` precisa crescer a cada chamada."""
        rgb = cv2.cvtColor(imagem, cv2.COLOR_BGR2RGB)
        resultado = self._detector.detect_for_video(
            mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb), tempo_ms
        )
        if not resultado.face_landmarks:
            return None
        return np.array([(p.x, p.y, p.z) for p in resultado.face_landmarks[0]])

    def fechar(self):
        self._detector.close()
