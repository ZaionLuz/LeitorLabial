"""Testa cada modelo numa sessão que ele não viu e resume os acertos."""

from dataclasses import dataclass

import numpy as np

from leitorlabial.exemplos import juntar
from leitorlabial.gravacoes import CLASSES, NADA

NOMES = list(CLASSES)
PALAVRAS = [c for c in NOMES if c != NADA]
ACASO = 1 / len(NOMES)
# combinado antes de gravar: abaixo disto, na média das palavras (sem o "nada"), o projeto para
MINIMO_PARA_SEGUIR = 0.60


class FaltamGravacoes(ValueError):
    pass


@dataclass(frozen=True)
class Dobra:
    pessoa: str
    sessao: int  # a de teste
    treino: list
    teste: list


@dataclass(frozen=True)
class Resultado:
    modelo: str
    matriz: np.ndarray  # linha: o que a pessoa articulou; coluna: o que o modelo respondeu
    por_dobra: list  # (dobra, matriz dela)

    @property
    def acuracia(self):
        return acuracia(self.matriz)

    @property
    def das_palavras(self):
        return media_das_palavras(self.matriz)


def acuracia(matriz):
    return float(np.trace(matriz) / matriz.sum())


def media_das_palavras(matriz):
    """Média do acerto de cada palavra. O "nada" fica fora: ele pode ser fácil e inflar o número."""
    indices = [NOMES.index(p) for p in PALAVRAS]
    return float(np.mean([matriz[i, i] / matriz[i].sum() for i in indices]))


def montar_dobras(exemplos):
    """Cada sessão é testada por um modelo treinado só nas outras sessões da mesma pessoa."""
    dobras = []
    for pessoa in sorted({e.pessoa for e in exemplos}):
        dela = [e for e in exemplos if e.pessoa == pessoa]
        sessoes = sorted({e.sessao for e in dela})
        if len(sessoes) < 2:
            raise FaltamGravacoes(f"{pessoa} só tem a sessão {sessoes[0]}. São precisas pelo menos 2.")
        for sessao in sessoes:
            if faltam := set(NOMES) - {e.palavra for e in dela if e.sessao == sessao}:
                raise FaltamGravacoes(
                    f"Na sessão {sessao} de {pessoa} falta gravar: {', '.join(sorted(faltam))}."
                )
            dobras.append(
                Dobra(
                    pessoa,
                    sessao,
                    [e for e in dela if e.sessao != sessao],
                    [e for e in dela if e.sessao == sessao],
                )
            )
    if not dobras:
        raise FaltamGravacoes("Ainda não há gravações.")
    return dobras


def responder(prever, exemplos):
    """O índice da resposta para cada exemplo. Boca parada é "nada" sem passar pelo modelo.

    É o que vai acontecer ao vivo: sem movimento, nada é reconhecido. Uma palavra em que o movimento
    não foi achado conta como erro.
    """
    respostas = np.full(len(exemplos), NOMES.index(NADA))
    com_movimento = [i for i, e in enumerate(exemplos) if e.sequencia is not None]
    if com_movimento:
        notas = prever(*juntar([exemplos[i] for i in com_movimento]))
        respostas[com_movimento] = notas.argmax(axis=1)
    return respostas


def avaliar_modelo(nome, treinar, dobras):
    por_dobra = []
    for dobra in dobras:
        treino = [e for e in dobra.treino if e.sequencia is not None]
        rotulos = np.array([NOMES.index(e.palavra) for e in treino])
        prever = treinar(*juntar(treino), rotulos, len(NOMES))
        matriz = np.zeros((len(NOMES), len(NOMES)), dtype=int)
        certas = [NOMES.index(e.palavra) for e in dobra.teste]
        np.add.at(matriz, (certas, responder(prever, dobra.teste)), 1)
        por_dobra.append((dobra, matriz))
    return Resultado(nome, sum(m for _, m in por_dobra), por_dobra)


def margem(acertos, total):
    """Intervalo de Wilson de 95%: onde o acerto verdadeiro deve estar, com tão poucos testes."""
    z = 1.96
    p = acertos / total
    centro = (p + z**2 / (2 * total)) / (1 + z**2 / total)
    raio = z * np.sqrt(p * (1 - p) / total + z**2 / (4 * total**2)) / (1 + z**2 / total)
    return centro - raio, centro + raio


def porcento(valor):
    return f"{100 * valor:.1f}%".replace(".", ",")


def _margem(acertos, total):
    return " a ".join(porcento(limite) for limite in margem(acertos, total))


def _tabela(cabecalho, linhas):
    escrever = lambda celulas: "| " + " | ".join(map(str, celulas)) + " |"
    return [escrever(cabecalho), "|---" * len(cabecalho) + "|", *map(escrever, linhas)]


def sessoes_incompletas(dobras, meta_por_sessao):
    return [
        f"{d.pessoa} sessão {d.sessao}"
        for d in dobras
        if any(sum(e.palavra == c for e in d.teste) < meta_por_sessao for c in NOMES)
    ]


def relatorio(resultados, exemplos, meta_por_sessao, data):
    """O relatório em Markdown, só com números medidos."""
    pessoas = sorted({e.pessoa for e in exemplos})
    dobras = [dobra for dobra, _ in resultados[0].por_dobra]
    linhas = [
        "# Teste de viabilidade",
        "",
        f"- Data: {data}",
        f"- Pessoas: {len(pessoas)} ({', '.join(pessoas)})",
        f"- Gravações: {len(exemplos)}",
        f"- Acaso: {porcento(ACASO)} ({len(NOMES)} classes)",
        "",
        "Cada sessão foi testada por um modelo treinado só nas outras sessões da mesma pessoa. "
        "Isto **não** mede se funciona com pessoas que não estavam no treino.",
        "",
    ]
    if incompletas := sessoes_incompletas(dobras, meta_por_sessao):
        linhas += [f"> **Resultado parcial:** sessões incompletas: {', '.join(incompletas)}.", ""]

    linhas += ["## Comparação", ""]
    comparacao = []
    for r in resultados:
        das_palavras = [NOMES.index(p) for p in PALAVRAS]
        acertos = int(r.matriz[das_palavras, das_palavras].sum())
        comparacao.append(
            [
                r.modelo,
                porcento(r.das_palavras),
                _margem(acertos, int(r.matriz[das_palavras].sum())),
                porcento(r.acuracia),
                _margem(int(np.trace(r.matriz)), int(r.matriz.sum())),
            ]
        )
    linhas += _tabela(
        ["modelo", "média das 5 palavras", "margem de 95%", "acurácia com o “nada”", "margem de 95%"],
        comparacao,
    )
    linhas += [
        "",
        "A margem supõe testes independentes. As gravações são da mesma pessoa, em poucas sessões, "
        "então a incerteza real é maior.",
        "",
        "## Por sessão de teste",
        "",
    ]
    linhas += _tabela(
        ["pessoa", "sessão de teste", "gravações", *(f"{r.modelo}: 5 palavras" for r in resultados)],
        [
            [d.pessoa, d.sessao, len(d.teste), *(porcento(media_das_palavras(r.por_dobra[i][1])) for r in resultados)]
            for i, d in enumerate(dobras)
        ],
    )
    for r in resultados:
        linhas += ["", f"## Matriz de confusão: {r.modelo}", ""]
        linhas += ["Linha: o que a pessoa articulou. Coluna: o que o modelo respondeu.", ""]
        linhas += _tabela(
            ["", *NOMES, "acerto"],
            [[f"**{c}**", *r.matriz[i], porcento(r.matriz[i, i] / r.matriz[i].sum())] for i, c in enumerate(NOMES)],
        )
    sem_movimento = sum(e.sequencia is None for e in exemplos if e.palavra != NADA)
    linhas += [
        "",
        f"Palavras em que o movimento da boca não foi achado (contam como erro): {sem_movimento}.",
        "",
        "## Decisão",
        "",
        decisao(resultados, parcial=bool(incompletas)),
    ]
    return "\n".join(linhas) + "\n"


def decisao(resultados, parcial=False):
    melhor = max(resultados, key=lambda r: r.das_palavras)
    texto = (
        f"O melhor foi {melhor.modelo}, com {porcento(melhor.das_palavras)} na média das 5 palavras. "
        f"O mínimo combinado é {porcento(MINIMO_PARA_SEGUIR)}. "
    )
    if parcial:
        return texto + "**Ainda não dá para decidir:** complete as sessões e rode de novo."
    if melhor.das_palavras < MINIMO_PARA_SEGUIR:
        return texto + "**Pare aqui** e investigue as causas antes de seguir."
    return texto + (
        "**Dá para seguir** para a etapa 4. Escolher o melhor olhando este mesmo teste deixa o número "
        "dele um pouco otimista."
    )
