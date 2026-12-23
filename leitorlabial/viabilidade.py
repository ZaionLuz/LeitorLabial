"""Treina os dois modelos, testa cada um em sessões que ele não viu e escreve o relatório.

Uso:  python -m leitorlabial.viabilidade
"""

import argparse
import datetime
import sys
from pathlib import Path

from leitorlabial import gravacoes
from leitorlabial.avaliacao import (
    ACASO,
    FaltamGravacoes,
    avaliar_modelo,
    decisao,
    montar_dobras,
    porcento,
    relatorio,
    sessoes_incompletas,
)
from leitorlabial.exemplos import carregar_exemplos

SAIDA = Path(__file__).resolve().parent.parent / "saida" / "viabilidade.md"
PESSOA_DE_TESTE = "P99"  # serve para experimentar a tela; nunca entra no treino


def main(argumentos=None):
    opcoes = argparse.ArgumentParser(description="Testa se dá para reconhecer as palavras.")
    opcoes.add_argument("--gravacoes", type=Path, default=gravacoes.PASTA)
    opcoes.add_argument("--saida", type=Path, default=SAIDA)
    args = opcoes.parse_args(argumentos)

    pessoas = [p for p in gravacoes.pessoas(args.gravacoes) if p != PESSOA_DE_TESTE]
    print("Lendo as gravações...")
    exemplos = carregar_exemplos(args.gravacoes, pessoas)
    try:
        dobras = montar_dobras(exemplos)
    except FaltamGravacoes as falta:
        sys.exit(f"Ainda não dá para testar. {falta}")

    from leitorlabial.modelos import MODELOS  # demora a carregar: só quando vai treinar

    resultados = []
    for nome, treinar in MODELOS.items():
        print(f"Treinando e testando: {nome}...")
        resultados.append(avaliar_modelo(nome, treinar, dobras))
        print(f"  média das 5 palavras: {porcento(resultados[-1].das_palavras)} (acaso: {porcento(ACASO)})")

    texto = relatorio(resultados, exemplos, gravacoes.POR_SESSAO, datetime.date.today().isoformat())
    args.saida.parent.mkdir(parents=True, exist_ok=True)
    args.saida.write_text(texto, encoding="utf-8")
    parcial = bool(sessoes_incompletas(dobras, gravacoes.POR_SESSAO))
    print(decisao(resultados, parcial).replace("**", ""))
    print(f"Relatório completo: {args.saida}")


if __name__ == "__main__":
    main()
