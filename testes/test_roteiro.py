import random
from collections import Counter
from types import SimpleNamespace

import pytest

from leitorlabial import roteiro as r
from leitorlabial.avisos import POUCA_LUZ, SEM_ROSTO
from leitorlabial.gravacoes import CLASSES, NADA

BOA = SimpleNamespace(avisos=[], quadros_por_segundo=30.0)
ESCURA = SimpleNamespace(avisos=[POUCA_LUZ], quadros_por_segundo=30.0)


class Estudio:
    """Faz o papel da câmera e do disco, com um relógio que só anda quando o teste manda."""

    def __init__(self, palavras=("água", "dor")):
        self.guardados = None
        self.salvas, self.apagadas = [], []
        self.agora = 0
        ordem = [r.Item(p, "Articule sem som") for p in palavras]
        self.roteiro = r.Roteiro(ordem, self.comecar, self.terminar, self.salvar, self.apagadas.append)

    def comecar(self):
        self.guardados = []

    def terminar(self):
        guardados, self.guardados = self.guardados, None
        return guardados

    def salvar(self, item, leituras):
        self.salvas.append(item.palavra)
        return f"{item.palavra}.npz"

    def passar(self, ms, leitura=BOA):
        for _ in range(ms // 10):
            self.agora += 10
            if self.guardados is not None and leitura:
                self.guardados.append(leitura)
            self.roteiro.atualizar(self.agora, leitura)

    def ate(self, fase, leitura=BOA):
        for _ in range(2000):
            if self.roteiro.fase == fase:
                return
            self.passar(10, leitura)
        raise AssertionError(f"parou em {self.roteiro.fase}, sem chegar a {fase}")


def test_a_ordem_tem_todas_as_palavras_em_rodadas_equilibradas():
    ordem = r.sortear_ordem(dict.fromkeys(CLASSES, 10), random.Random(1))
    assert Counter(i.palavra for i in ordem) == dict.fromkeys(CLASSES, 10)
    for inicio in range(0, 60, 6):
        assert {i.palavra for i in ordem[inicio : inicio + 6]} == set(CLASSES)
    rodadas = {tuple(i.palavra for i in ordem[k : k + 6]) for k in range(0, 60, 6)}
    assert len(rodadas) > 1


def test_o_nada_passa_por_todas_as_instrucoes():
    ordem = r.sortear_ordem({NADA: 10}, random.Random(1))
    assert Counter(i.instrucao for i in ordem) == dict.fromkeys(r.INSTRUCOES_DO_NADA, 2)


def test_a_ordem_respeita_o_que_falta():
    ordem = r.sortear_ordem({"água": 0, "dor": 2, NADA: 1}, random.Random(1))
    assert Counter(i.palavra for i in ordem) == {"dor": 2, NADA: 1}


def test_grava_todas_ate_o_fim():
    estudio = Estudio()
    estudio.ate(r.FIM)
    assert estudio.salvas == ["água", "dor"]
    assert estudio.roteiro.item is None and estudio.roteiro.restam == 0


def test_conta_tres_dois_um():
    estudio = Estudio()
    estudio.ate(r.CONTANDO)
    vistos = []
    while estudio.roteiro.fase == r.CONTANDO:
        vistos.append(estudio.roteiro.contagem(estudio.agora))
        estudio.passar(10)
    assert list(dict.fromkeys(vistos)) == [3, 2, 1]


def test_nao_comeca_com_aviso_nem_antes_de_medir_a_velocidade():
    estudio = Estudio()
    estudio.passar(5000, ESCURA)
    assert estudio.roteiro.fase == r.ESPERANDO
    estudio.passar(5000, SimpleNamespace(avisos=[], quadros_por_segundo=None))
    assert estudio.roteiro.fase == r.ESPERANDO
    estudio.passar(5000, None)
    assert estudio.roteiro.fase == r.ESPERANDO


def test_aviso_durante_a_contagem_volta_a_esperar():
    estudio = Estudio()
    estudio.ate(r.CONTANDO)
    estudio.passar(10, ESCURA)
    assert estudio.roteiro.fase == r.ESPERANDO


def test_gravacao_ruim_e_recusada_e_a_palavra_se_repete():
    estudio = Estudio()
    estudio.ate(r.GRAVANDO)
    estudio.ate(r.RECUSADA, ESCURA)
    assert estudio.roteiro.mensagem == POUCA_LUZ
    assert estudio.salvas == [] and estudio.roteiro.item.palavra == "água"
    estudio.ate(r.SALVA)
    assert estudio.salvas == ["água"]


@pytest.mark.parametrize("ruins, resposta", [(10, None), (11, SEM_ROSTO)])
def test_tolera_poucos_quadros_ruins(ruins, resposta):
    sem_rosto = SimpleNamespace(avisos=[SEM_ROSTO])
    assert r.problema([sem_rosto] * ruins + [BOA] * (100 - ruins)) == resposta


@pytest.mark.parametrize("quadros", [0, 39])
def test_camera_que_travou_no_meio_e_recusada(quadros):
    assert "travou" in r.problema([BOA] * quadros)
    assert r.problema([BOA] * 40) is None


def test_pausar_no_meio_descarta_e_continuar_repete_a_palavra():
    estudio = Estudio()
    estudio.ate(r.GRAVANDO)
    estudio.roteiro.pausar(estudio.agora)
    assert estudio.guardados is None
    estudio.passar(10_000)
    assert estudio.roteiro.fase == r.PAUSADA and estudio.salvas == []
    estudio.roteiro.pausar(estudio.agora)
    estudio.ate(r.SALVA)
    assert estudio.salvas == ["água"]


def test_desfazer_apaga_a_ultima_e_pede_de_novo_uma_vez_so():
    estudio = Estudio()
    estudio.ate(r.SALVA)
    estudio.roteiro.desfazer(estudio.agora)
    assert estudio.apagadas == ["água.npz"]
    assert estudio.roteiro.item.palavra == "água" and estudio.roteiro.restam == 2
    estudio.roteiro.desfazer(estudio.agora)
    assert estudio.apagadas == ["água.npz"]


def test_desfazer_depois_do_fim_volta_a_gravar():
    estudio = Estudio(["dor"])
    estudio.ate(r.FIM)
    estudio.roteiro.desfazer(estudio.agora)
    estudio.ate(r.FIM)
    assert estudio.salvas == ["dor", "dor"]


def test_nao_desfaz_durante_uma_gravacao():
    estudio = Estudio()
    estudio.ate(r.SALVA)
    estudio.ate(r.GRAVANDO)
    estudio.roteiro.desfazer(estudio.agora)
    assert estudio.apagadas == [] and estudio.roteiro.fase == r.GRAVANDO


def test_sem_nada_para_gravar_ja_comeca_no_fim():
    assert Estudio([]).roteiro.fase == r.FIM


def test_textos_de_cada_fase():
    estudio = Estudio()
    textos = lambda leitura=BOA: r.textos(estudio.roteiro, leitura, estudio.agora)
    assert textos(None) == ("água", "Esperando a câmera…")
    assert textos(ESCURA) == ("água", "Resolva o aviso abaixo para continuar")
    estudio.ate(r.CONTANDO)
    assert textos() == ("água", "Comece em 3")
    estudio.ate(r.GRAVANDO)
    assert textos() == ("água", "AGORA: articule sem som")
    estudio.ate(r.RECUSADA, ESCURA)
    assert POUCA_LUZ in textos()[1]
    estudio.ate(r.SALVA)
    assert textos() == ("dor", "Salva ✓ Prepare-se para esta")
    estudio.ate(r.FIM)
    assert textos() == ("Sessão completa", "Obrigado!")


def test_no_nada_o_titulo_e_a_instrucao():
    estudio = Estudio([])
    estudio.roteiro = r.Roteiro([r.Item(NADA, "Sorria")], estudio.comecar, None, None, None)
    estudio.ate(r.GRAVANDO)
    assert r.textos(estudio.roteiro, BOA, estudio.agora) == ("Sorria", "AGORA: faça isso")
