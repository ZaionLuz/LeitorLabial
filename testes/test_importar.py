import shutil
import subprocess
import zipfile
from pathlib import Path

import numpy as np
import pytest

from leitorlabial import gravacoes
from leitorlabial.importar import ArquivoInvalido, importar

SITE = Path(__file__).parent.parent / "site"
AGUA = "P07/sessao-1/agua_20261224-090507-042000.npz"


@pytest.fixture(scope="module")
def exportado(tmp_path_factory):
    """Um arquivo feito pelo código do próprio site."""
    if not shutil.which("node"):
        pytest.skip("precisa do Node")
    destino = tmp_path_factory.mktemp("site") / "leitorlabial-P07.zip"
    subprocess.run(["node", SITE / "scripts" / "exportar-exemplo.ts", destino], check=True)
    return destino


def refazer(origem, destino, mudar):
    with zipfile.ZipFile(origem) as de, zipfile.ZipFile(destino, "w") as para:
        for nome in de.namelist():
            para.writestr(*mudar(nome, de.read(nome)))
    return destino


def test_o_python_le_o_que_o_site_exporta(exportado, tmp_path):
    assert importar(exportado, tmp_path) == (2, 0)
    gravacao = gravacoes.carregar(tmp_path / AGUA)
    assert gravacao.dados["palavra"] == "água"
    assert gravacao.dados["data"] == "2026-12-24T09:05:07"
    assert gravacao.tempos_ms.tolist() == [i * 33 for i in range(50)]
    assert np.isnan(gravacao.pontos[2]).all() and not gravacao.bocas[2].any()
    esperado = (np.arange(478 * 3).reshape(478, 3) + 7) / 2048
    np.testing.assert_allclose(gravacao.pontos[7], esperado)
    assert (gravacao.bocas[7] == 7).all()
    assert gravacoes.contar(tmp_path, "P07") == {1: {"água": 1, "nada": 1}}


def test_importar_de_novo_nao_repete(exportado, tmp_path):
    importar(exportado, tmp_path)
    assert importar(exportado, tmp_path) == (0, 2)


@pytest.mark.parametrize(
    "mudar",
    [
        lambda nome, bytes_: ("../" + nome, bytes_),
        lambda nome, bytes_: (nome.replace("P07", "P08"), bytes_),
        lambda nome, bytes_: (nome.replace("agua", "dor"), bytes_),
        lambda nome, bytes_: (nome, bytes_[:5000]),
        lambda nome, bytes_: (nome, b"texto"),
    ],
    ids=["sai da pasta", "outra pessoa", "outra palavra", "cortado", "não é npz"],
)
def test_recusa_arquivos_errados_sem_escrever_nada(exportado, tmp_path, mudar):
    errado = refazer(exportado, tmp_path / "errado.zip", mudar)
    with pytest.raises(ArquivoInvalido):
        importar(errado, tmp_path / "dados")
    assert not (tmp_path / "dados").exists()


def test_nao_mistura_com_as_gravacoes_da_janela(exportado, tmp_path):
    importar(exportado, tmp_path)
    caminho = tmp_path / AGUA
    with np.load(caminho) as npz:
        partes = dict(npz)
    partes["dados"] = np.array(str(partes["dados"]).replace('"origem":"site",', ""))
    np.savez(caminho, **partes)
    with pytest.raises(ArquivoInvalido, match="janela"):
        importar(exportado, tmp_path)
