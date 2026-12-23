"""Baixa uma vez o modelo que acha os pontos do rosto. Depois disso, o programa não usa a internet.

Uso:  python -m leitorlabial.baixar_modelo
"""

import hashlib
import sys
import urllib.request

from leitorlabial.detector import MODELO

ENDERECO = (
    "https://storage.googleapis.com/mediapipe-models/face_landmarker/"
    "face_landmarker/float16/1/face_landmarker.task"
)
# impressão digital do arquivo baixado em 23/12/2026: outro arquivo mudaria os pontos sem avisar
SHA256 = "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff"


def conferir(conteudo):
    return hashlib.sha256(conteudo).hexdigest() == SHA256


def main():
    if MODELO.exists() and conferir(MODELO.read_bytes()):
        print("O modelo já está no computador.")
        return
    print("Baixando o modelo do rosto (3,8 MB)...")
    try:
        with urllib.request.urlopen(ENDERECO, timeout=30) as resposta:
            conteudo = resposta.read()
    except OSError as erro:
        sys.exit(f"Não foi possível baixar: {erro}")
    if not conferir(conteudo):
        sys.exit("O arquivo baixado não é o esperado. Nada foi salvo.")
    MODELO.parent.mkdir(exist_ok=True)
    MODELO.write_bytes(conteudo)
    print(f"Pronto: {MODELO}")


if __name__ == "__main__":
    main()
