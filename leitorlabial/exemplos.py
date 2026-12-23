"""Transforma cada gravação no que o modelo recebe."""

from dataclasses import dataclass

import numpy as np

from leitorlabial import gravacoes
from leitorlabial.boca import normalizar
from leitorlabial.movimento import achar_trecho

# Mude quando a conta mudar: um modelo treinado só vale para a mesma versão.
VERSAO_DOS_EXEMPLOS = 1
PASSOS = 24  # toda palavra vira este número de momentos, durando pouco ou muito
VALORES = 80  # x e y dos 40 pontos; o z do MediaPipe é estimado e treme mais


@dataclass(frozen=True)
class Exemplo:
    palavra: str
    pessoa: str
    sessao: int
    sequencia: np.ndarray | None  # (PASSOS, VALORES), ou None se a boca não se mexeu
    segundos: float


def sequencia_da_boca(tempos_ms, boca):
    """O trecho com movimento, com tamanho fixo, e quanto ele durou. (None, 0) sem movimento."""
    trecho = achar_trecho(tempos_ms, boca)
    if trecho is None:
        return None, 0.0
    tempos = np.asarray(tempos_ms[slice(*trecho)], dtype=float)
    valores = boca[slice(*trecho), :, :2].reshape(len(tempos), VALORES)
    momentos = np.linspace(tempos[0], tempos[-1], PASSOS)
    fixa = np.column_stack([np.interp(momentos, tempos, coluna) for coluna in valores.T])
    # sem a média do trecho sobra o movimento, e não o formato da boca da pessoa
    return fixa - fixa.mean(axis=0), (tempos[-1] - tempos[0]) / 1000


def boca_da_gravacao(gravacao):
    """Os 40 pontos normalizados de cada quadro que tem rosto, e os tempos deles."""
    com_rosto = ~np.isnan(gravacao.pontos).any(axis=(1, 2))
    tamanho = gravacao.dados["largura"], gravacao.dados["altura"]
    boca = np.array([normalizar(p, *tamanho) for p in gravacao.pontos[com_rosto]])
    return gravacao.tempos_ms[com_rosto], boca.reshape(-1, 40, 3)


def exemplo_da_gravacao(gravacao):
    sequencia, segundos = sequencia_da_boca(*boca_da_gravacao(gravacao))
    d = gravacao.dados
    return Exemplo(d["palavra"], d["pessoa"], d["sessao"], sequencia, segundos)


def carregar_exemplos(pasta, pessoas):
    return [
        exemplo_da_gravacao(gravacoes.carregar(caminho))
        for pessoa in pessoas
        for caminho in gravacoes.arquivos(pasta, pessoa)
    ]


def juntar(exemplos):
    """(sequências, durações) dos exemplos com movimento, prontas para o modelo."""
    return (
        np.array([e.sequencia for e in exemplos]).reshape(-1, PASSOS, VALORES),
        np.array([e.segundos for e in exemplos]),
    )
