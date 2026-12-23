"""Traz para o treino o arquivo exportado pelo site.

Uso:  python -m leitorlabial.importar "C:\\Users\\...\\Downloads\\leitorlabial-P01.zip"
"""

import argparse
import io
import os
import re
import sys
import zipfile
from pathlib import Path

import numpy as np

from leitorlabial import gravacoes
from leitorlabial.boca import LADO_DO_RECORTE, TOTAL_DE_PONTOS

_CAMINHO = re.compile(r"(P(?!00)[0-9]{2})/sessao-([1-9])/([a-z]+)_[0-9]{8}-[0-9]{6}-[0-9]{6}\.npz")
# uma gravação tem perto de 1 MB; muito mais do que isso não é uma
TAMANHO_MAXIMO = 20 * 1024 * 1024


class ArquivoInvalido(ValueError):
    pass


def _conferir(nome, conteudo):
    """Recusa o que não for uma gravação do site. O arquivo pode ter vindo de outro computador."""
    partes = _CAMINHO.fullmatch(nome)
    if not partes:
        raise ArquivoInvalido(f"{nome} não é uma gravação do site.")
    try:
        gravacao = gravacoes.carregar(io.BytesIO(conteudo))
        dados = gravacao.dados
        certa = (
            dados["pessoa"] == partes[1]
            and dados["sessao"] == int(partes[2])
            and gravacoes.CLASSES.get(dados["palavra"]) == partes[3]
            and dados["origem"] == "site"
        )
    except (ValueError, KeyError, TypeError, OSError, EOFError, zipfile.BadZipFile) as erro:
        raise ArquivoInvalido(f"{nome} está estragado: {erro}") from erro
    quadros = len(gravacao.tempos_ms)
    if (
        not certa
        or gravacao.pontos.shape != (quadros, TOTAL_DE_PONTOS, 3)
        or gravacao.bocas.shape != (quadros, LADO_DO_RECORTE, LADO_DO_RECORTE)
        or quadros < 2
        or np.any(np.diff(gravacao.tempos_ms) <= 0)
    ):
        raise ArquivoInvalido(f"{nome} não tem o conteúdo esperado.")
    return partes[1]


def importar(arquivo, pasta=gravacoes.PASTA):
    """Copia as gravações novas e devolve (quantas entraram, quantas já existiam).

    Confere tudo antes de escrever: ou o arquivo inteiro serve, ou nada muda.
    """
    pasta = Path(pasta)
    try:
        with zipfile.ZipFile(arquivo) as zip_:
            if grandes := [i.filename for i in zip_.infolist() if i.file_size > TAMANHO_MAXIMO]:
                raise ArquivoInvalido(f"{grandes[0]} é grande demais para ser uma gravação.")
            conteudos = {nome: zip_.read(nome) for nome in zip_.namelist()}
    except zipfile.BadZipFile as erro:
        raise ArquivoInvalido(f"Este arquivo não é um .zip inteiro: {erro}") from erro
    if not conteudos:
        raise ArquivoInvalido("O arquivo não tem nenhuma gravação.")

    for pessoa in sorted({_conferir(nome, conteudo) for nome, conteudo in conteudos.items()}):
        # a janela e o site usam a câmera de jeitos diferentes: misturados, atrapalhariam o teste
        for caminho in gravacoes.arquivos(pasta, pessoa):
            if gravacoes.carregar(caminho).dados.get("origem") != "site":
                raise ArquivoInvalido(
                    f"{pessoa} já tem gravações feitas na janela do programa. "
                    "Apague-as por lá, ou grave no site com outro número."
                )

    novas = {nome: conteudo for nome, conteudo in conteudos.items() if not (pasta / nome).exists()}
    for nome, conteudo in novas.items():
        destino = pasta / nome
        destino.parent.mkdir(parents=True, exist_ok=True)
        parcial = destino.with_suffix(".parcial")
        parcial.write_bytes(conteudo)
        os.replace(parcial, destino)
    return len(novas), len(conteudos) - len(novas)


def main(argumentos=None):
    opcoes = argparse.ArgumentParser(description="Importa as gravações exportadas pelo site.")
    opcoes.add_argument("arquivo", type=Path)
    args = opcoes.parse_args(argumentos)
    try:
        novas, repetidas = importar(args.arquivo)
    except (ArquivoInvalido, OSError) as erro:
        sys.exit(f"Nada foi importado. {erro}")
    print(f"Gravações novas: {novas}. Já estavam aqui: {repetidas}.")


if __name__ == "__main__":
    main()
