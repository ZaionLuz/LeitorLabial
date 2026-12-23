"""Guarda, conta e apaga as gravações. Tudo fica em dados/, que está no .gitignore.

Cada gravação é um arquivo: dados/gravacoes/P01/sessao-1/agua_20261223-101530-123456.npz
"""

import datetime
import json
import os
import re
import shutil
from collections import Counter
from dataclasses import dataclass
from importlib.metadata import version
from pathlib import Path

import numpy as np

from leitorlabial.boca import LADO_DO_RECORTE, TOTAL_DE_PONTOS, recortar

PASTA = Path(__file__).resolve().parent.parent / "dados" / "gravacoes"

NADA = "nada"
# palavra -> como aparece no nome do arquivo
CLASSES = {
    "água": "agua",
    "dor": "dor",
    "ajuda": "ajuda",
    "banheiro": "banheiro",
    "obrigado": "obrigado",
    NADA: "nada",
}
# 20 por classe, em 2 sessões
POR_SESSAO = 10
SESSOES = 2
# A sessão nova precisa ser outro momento: a pessoa sai, volta e se senta de novo.
INTERVALO_ENTRE_SESSOES = datetime.timedelta(minutes=30)

VERSAO_DO_FORMATO = 1
VERSAO_DO_CONSENTIMENTO = 1
CONSENTIMENTO = (
    "Concordo em gravar os pontos do meu rosto e imagens da região da minha boca, sem som. "
    "Eles ficam só neste computador e servem para treinar e avaliar este protótipo. "
    "Posso pedir para apagar tudo quando quiser. "
    "Se tenho menos de 18 anos, um responsável autorizou."
)

_NOME = re.compile(r"([a-z]+)_(\d{8}-\d{6}-\d{6})\.npz")
_CODIGO = re.compile(r"P(?!00)[0-9]{2}")
_DATA_NO_NOME = "%Y%m%d-%H%M%S-%f"


class NaoPrecisaGravar(Exception):
    """Agora não é hora de gravar. `titulo` e o texto explicam por quê."""

    titulo = ""


class MetaCompleta(NaoPrecisaGravar):
    titulo = "Meta completa"

    def __init__(self):
        super().__init__(f"As {SESSOES} sessões desta pessoa estão completas. Obrigado!")


class MuitoCedo(NaoPrecisaGravar):
    """A sessão anterior acabou há pouco tempo para começar outra."""

    titulo = "Ainda não"

    def __init__(self, espera):
        self.minutos = max(1, -(-int(espera.total_seconds()) // 60))
        super().__init__(
            f"Volte daqui a {self.minutos} min para a próxima sessão. "
            "Ela precisa ser em outro momento, para o teste ser honesto."
        )


@dataclass(frozen=True)
class Gravacao:
    dados: dict  # pessoa, sessao, palavra, instrucao, data, versões
    tempos_ms: np.ndarray  # (quadros,)
    pontos: np.ndarray  # (quadros, 478, 3), como o MediaPipe devolve; NaN sem rosto
    bocas: np.ndarray  # (quadros, 96, 96), em cinza


def codigo_da_pessoa(numero):
    """Só um número, para ninguém escrever o próprio nome."""
    if not 1 <= numero <= 99:
        raise ValueError("o número da pessoa vai de 1 a 99")
    return f"P{numero:02d}"


def _pasta_da_pessoa(pasta, pessoa):
    # o código vira caminho, e apagar_pessoa apaga esse caminho: nada além de P01 a P99 passa
    if not _CODIGO.fullmatch(pessoa):
        raise ValueError(f"código de pessoa inválido: {pessoa!r}")
    return Path(pasta) / pessoa


def salvar(pasta, pessoa, sessao, palavra, instrucao, leituras, agora):
    """Grava os quadros de um exemplo e devolve o caminho do arquivo."""
    altura, largura = leituras[0].imagem.shape[:2]
    sem_rosto = np.full((TOTAL_DE_PONTOS, 3), np.nan)
    sem_boca = np.zeros((LADO_DO_RECORTE, LADO_DO_RECORTE), dtype=np.uint8)
    pontos = [sem_rosto if q.pontos is None else q.pontos for q in leituras]
    bocas = [sem_boca if q.pontos is None else recortar(q.imagem, q.pontos) for q in leituras]
    tempos = np.array([q.tempo_ms for q in leituras])
    dados = {
        "formato": VERSAO_DO_FORMATO,
        "consentimento": VERSAO_DO_CONSENTIMENTO,
        "pessoa": pessoa,
        "sessao": sessao,
        "palavra": palavra,
        "instrucao": instrucao,
        "data": agora.isoformat(timespec="seconds"),
        "largura": largura,
        "altura": altura,
        "mediapipe": version("mediapipe"),
    }

    destino = _pasta_da_pessoa(pasta, pessoa) / f"sessao-{sessao}"
    destino.mkdir(parents=True, exist_ok=True)
    caminho = destino / f"{CLASSES[palavra]}_{agora.strftime(_DATA_NO_NOME)}.npz"
    # escreve com outro nome e troca no fim: se faltar luz no meio, não sobra um .npz pela metade
    parcial = caminho.with_suffix(".parcial")
    with open(parcial, "wb") as arquivo:
        np.savez_compressed(
            arquivo,
            dados=np.array(json.dumps(dados, ensure_ascii=False)),
            tempos_ms=tempos - tempos[0],
            pontos=np.array(pontos, dtype=np.float32),
            bocas=np.array(bocas),
        )
    os.replace(parcial, caminho)
    return caminho


def carregar(caminho):
    with np.load(caminho, allow_pickle=False) as arquivo:
        return Gravacao(
            json.loads(str(arquivo["dados"])),
            arquivo["tempos_ms"],
            arquivo["pontos"],
            arquivo["bocas"],
        )


def pessoas(pasta):
    """Os códigos de quem tem gravações."""
    pasta = Path(pasta)
    codigos = [p.name for p in pasta.iterdir() if p.is_dir()] if pasta.exists() else []
    return sorted(c for c in codigos if _CODIGO.fullmatch(c))


def arquivos(pasta, pessoa):
    return sorted(_pasta_da_pessoa(pasta, pessoa).glob("sessao-*/*.npz"))


def _listar(pasta, pessoa):
    """(sessão, palavra, data) de cada gravação, só pelos nomes dos arquivos."""
    palavra_de = {nome: palavra for palavra, nome in CLASSES.items()}
    for caminho in arquivos(pasta, pessoa):
        if (nome := _NOME.fullmatch(caminho.name)) and nome[1] in palavra_de:
            data = datetime.datetime.strptime(nome[2], _DATA_NO_NOME)
            yield int(caminho.parent.name.removeprefix("sessao-")), palavra_de[nome[1]], data


def contar(pasta, pessoa):
    """{sessão: Counter de palavras}"""
    contagem = {}
    for sessao, palavra, _ in _listar(pasta, pessoa):
        contagem.setdefault(sessao, Counter())[palavra] += 1
    return contagem


def sessao_de_agora(pasta, pessoa, agora):
    """O número da sessão a gravar e quantas gravações faltam de cada palavra.

    Uma sessão incompleta continua de onde parou. Depois de completa, a próxima só começa passado
    o intervalo; antes disso, levanta MuitoCedo. Com todas completas, levanta MetaCompleta.
    """
    contagem = contar(pasta, pessoa)
    if not contagem:
        return 1, dict.fromkeys(CLASSES, POR_SESSAO)
    ultima = max(contagem)
    faltam = {p: max(0, POR_SESSAO - contagem[ultima][p]) for p in CLASSES}
    if any(faltam.values()):
        return ultima, faltam
    if ultima >= SESSOES:
        raise MetaCompleta
    passou = agora - max(data for _, _, data in _listar(pasta, pessoa))
    if passou < INTERVALO_ENTRE_SESSOES:
        raise MuitoCedo(INTERVALO_ENTRE_SESSOES - passou)
    return ultima + 1, dict.fromkeys(CLASSES, POR_SESSAO)


def apagar_pessoa(pasta, pessoa):
    """Apaga de vez todas as gravações da pessoa. Devolve quantas eram."""
    destino = _pasta_da_pessoa(pasta, pessoa)
    quantas = sum(1 for _ in destino.rglob("*.npz"))
    if destino.exists():
        shutil.rmtree(destino)
    return quantas
