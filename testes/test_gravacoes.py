import datetime

import numpy as np
import pytest

from leitorlabial import gravacoes as g
from leitorlabial.captura import Leitura
from rosto_de_teste import ALTURA, LARGURA, rosto

AGORA = datetime.datetime(2026, 12, 24, 10, 0, 0)


def leituras(quantas=4, sem_rosto=()):
    imagem = np.full((ALTURA, LARGURA, 3), 130, dtype=np.uint8)
    return [
        Leitura(imagem, 5000 + 33 * i, None if i in sem_rosto else rosto(), None, 130.0, [], 30.0)
        for i in range(quantas)
    ]


def gravar(pasta, palavra="água", sessao=1, quando=AGORA, pessoa="P01", **opcoes):
    return g.salvar(pasta, pessoa, sessao, palavra, "Articule", leituras(**opcoes), quando)


def completar(pasta, sessao, inicio):
    """Uma sessão inteira. Devolve a hora da última gravação."""
    quando = inicio
    for _ in range(g.POR_SESSAO):
        for palavra in g.CLASSES:
            quando += datetime.timedelta(seconds=5)
            gravar(pasta, palavra, sessao, quando, quantas=1)
    return quando


def test_salva_e_le_de_volta(tmp_path):
    caminho = gravar(tmp_path, sem_rosto={2})
    assert caminho.parent == tmp_path / "P01" / "sessao-1"
    lida = g.carregar(caminho)
    assert lida.dados["palavra"] == "água"
    assert (lida.dados["pessoa"], lida.dados["sessao"]) == ("P01", 1)
    assert lida.dados["data"] == "2026-12-24T10:00:00"
    assert lida.tempos_ms.tolist() == [0, 33, 66, 99]
    np.testing.assert_allclose(lida.pontos[0], rosto(), atol=1e-6)
    assert np.isnan(lida.pontos[2]).all()
    assert lida.bocas.shape == (4, 96, 96)


def test_nao_sobra_arquivo_parcial(tmp_path):
    gravar(tmp_path)
    assert [p.suffix for p in tmp_path.rglob("*.*")] == [".npz"]


def test_conta_por_sessao_e_palavra(tmp_path):
    gravar(tmp_path, "água")
    gravar(tmp_path, "água", quando=AGORA + datetime.timedelta(seconds=5))
    gravar(tmp_path, "nada", sessao=2)
    gravar(tmp_path, "dor", pessoa="P02")
    assert g.contar(tmp_path, "P01") == {1: {"água": 2}, 2: {"nada": 1}}


def test_pessoa_nova_comeca_na_sessao_1(tmp_path):
    assert g.sessao_de_agora(tmp_path, "P01", AGORA) == (1, dict.fromkeys(g.CLASSES, 10))


def test_sessao_incompleta_continua_mesmo_no_dia_seguinte(tmp_path):
    gravar(tmp_path, "dor")
    sessao, faltam = g.sessao_de_agora(tmp_path, "P01", AGORA + datetime.timedelta(days=1))
    assert sessao == 1
    assert faltam["dor"] == 9 and faltam["água"] == 10


def test_sessao_nova_so_depois_do_intervalo(tmp_path):
    fim = completar(tmp_path, 1, AGORA)
    with pytest.raises(g.MuitoCedo, match="20 min"):
        g.sessao_de_agora(tmp_path, "P01", fim + datetime.timedelta(minutes=10))
    sessao, faltam = g.sessao_de_agora(tmp_path, "P01", fim + datetime.timedelta(minutes=30))
    assert sessao == 2 and set(faltam.values()) == {10}


def test_apagar_remove_so_a_pessoa_pedida(tmp_path):
    gravar(tmp_path)
    fica = gravar(tmp_path, pessoa="P02")
    assert g.apagar_pessoa(tmp_path, "P01") == 1
    assert not (tmp_path / "P01").exists()
    assert fica.exists()
    assert g.apagar_pessoa(tmp_path, "P01") == 0


@pytest.mark.parametrize("codigo", ["", ".", "..", "P00", "P1", "P01/..", "../P01", "P01\\..", "P٠١"])
def test_apagar_recusa_codigo_que_nao_seja_de_pessoa(tmp_path, codigo):
    outro = tmp_path / "importante.txt"
    outro.write_text("fica")
    with pytest.raises(ValueError):
        g.apagar_pessoa(tmp_path, codigo)
    assert outro.exists()


def test_codigo_da_pessoa():
    assert g.codigo_da_pessoa(7) == "P07"
    for numero in (0, 100):
        with pytest.raises(ValueError):
            g.codigo_da_pessoa(numero)


def test_depois_da_segunda_sessao_a_meta_esta_completa(tmp_path):
    completar(tmp_path, 1, AGORA)
    fim = completar(tmp_path, 2, AGORA + datetime.timedelta(hours=2))
    with pytest.raises(g.MetaCompleta, match="2 sessões"):
        g.sessao_de_agora(tmp_path, "P01", fim + datetime.timedelta(days=1))
