import numpy as np
import pytest

from fala_de_teste import gravacao
from leitorlabial import avaliacao as a
from leitorlabial import viabilidade
from leitorlabial.exemplos import Exemplo, exemplo_da_gravacao
from leitorlabial.gravacoes import CLASSES, NADA
from leitorlabial.modelos import MODELOS, treinar_gru, treinar_simples


def falas(sessoes=(1, 2), por_sessao=4, pessoa="P01"):
    sorteio = np.random.default_rng(5)
    return [
        exemplo_da_gravacao(gravacao(palavra, sessao, pessoa, sorteio))
        for sessao in sessoes
        for _ in range(por_sessao)
        for palavra in CLASSES
    ]


@pytest.fixture(scope="module")
def exemplos():
    return falas()


def test_treino_e_teste_nunca_dividem_uma_sessao(exemplos):
    dobras = a.montar_dobras(exemplos + falas(pessoa="P02", por_sessao=1))
    assert [(d.pessoa, d.sessao) for d in dobras] == [("P01", 1), ("P01", 2), ("P02", 1), ("P02", 2)]
    for d in dobras:
        assert {(e.pessoa, e.sessao) for e in d.teste} == {(d.pessoa, d.sessao)}
        assert {(e.pessoa, e.sessao) for e in d.treino} == {(d.pessoa, 3 - d.sessao)}


def test_diz_o_que_falta_gravar(exemplos):
    with pytest.raises(a.FaltamGravacoes, match="Ainda não há"):
        a.montar_dobras([])
    with pytest.raises(a.FaltamGravacoes, match="só tem a sessão 1"):
        a.montar_dobras([e for e in exemplos if e.sessao == 1])
    with pytest.raises(a.FaltamGravacoes, match="sessão 2 de P01 falta gravar: dor"):
        a.montar_dobras([e for e in exemplos if (e.sessao, e.palavra) != (2, "dor")])


@pytest.mark.parametrize("treinar", [treinar_simples, lambda *d: treinar_gru(*d, epocas=40, redes=1)])
def test_aprende_movimentos_faceis(treinar, exemplos):
    """Só mostra que o caminho todo funciona: são movimentos inventados, não fala."""
    assert a.avaliar_modelo("teste", treinar, a.montar_dobras(exemplos)).acuracia > 0.9


def test_com_rotulos_trocados_ao_acaso_nao_aprende(exemplos):
    """Se aqui o acerto fosse alto, a resposta estaria vazando do teste para o treino."""
    sorteio = np.random.default_rng(1)
    acertos = []
    for _ in range(8):
        trocadas = []
        for sessao in (1, 2):
            da_sessao = [e for e in exemplos if e.sessao == sessao]
            nomes = sorteio.permutation([e.palavra for e in da_sessao])
            trocadas += [
                Exemplo(str(n), e.pessoa, e.sessao, e.sequencia, e.segundos) for n, e in zip(nomes, da_sessao)
            ]
        acertos.append(a.avaliar_modelo("x", treinar_simples, a.montar_dobras(trocadas)).acuracia)
    assert np.mean(acertos) < 0.35


def test_boca_parada_e_nada_e_palavra_sem_movimento_e_erro():
    parada = Exemplo("dor", "P01", 1, None, 0.0)
    respostas = a.responder(lambda s, d: pytest.fail("não devia usar o modelo"), [parada])
    assert respostas.tolist() == [a.NOMES.index(NADA)]


def test_a_media_das_palavras_nao_conta_o_nada():
    matriz = np.eye(6, dtype=int) * 10
    matriz[0] = [5, 5, 0, 0, 0, 0]
    assert a.media_das_palavras(matriz) == pytest.approx(0.9)
    so_nada = np.zeros((6, 6), dtype=int)
    so_nada[:, a.NOMES.index(NADA)] = 10
    assert a.media_das_palavras(so_nada) == 0
    assert a.acuracia(so_nada) == pytest.approx(a.ACASO)


def test_margem_de_erro():
    baixo, alto = a.margem(50, 100)
    assert (round(baixo, 3), round(alto, 3)) == (0.404, 0.596)


@pytest.mark.parametrize("certas, veredito", [(5, "Pare aqui"), (6, "Dá para seguir")])
def test_a_decisao_segue_o_minimo_de_60(certas, veredito):
    matriz = np.eye(6, dtype=int) * certas
    matriz[:, -1] += 10 - certas
    assert veredito in a.decisao([a.Resultado("m", matriz, [])])


def test_o_relatorio_avisa_que_e_parcial(exemplos):
    resultado = a.avaliar_modelo("Simples", treinar_simples, a.montar_dobras(exemplos))
    texto = a.relatorio([resultado], exemplos, 10, "2026-12-24")
    assert "Ainda não dá para decidir" in texto and "Dá para seguir" not in texto
    assert "Resultado parcial" in texto and "16,7%" in texto and "Matriz de confusão: Simples" in texto
    assert "Resultado parcial" not in a.relatorio([resultado], exemplos, 4, "2026-12-24")


def test_o_comando_ignora_a_pessoa_99_e_diz_o_que_falta(tmp_path, monkeypatch):
    (tmp_path / "P99").mkdir()
    (tmp_path / "P01").mkdir()
    pedidas = []
    monkeypatch.setattr(viabilidade, "carregar_exemplos", lambda pasta, p: pedidas.extend(p) or [])
    with pytest.raises(SystemExit, match="Ainda não há gravações"):
        viabilidade.main(["--gravacoes", str(tmp_path)])
    assert pedidas == ["P01"]


def test_os_dois_modelos_estao_na_comparacao():
    assert list(MODELOS) == ["Regressão logística", "GRU"]
