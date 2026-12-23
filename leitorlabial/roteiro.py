"""Conduz uma sessão de gravação: sorteia a ordem, conta 3, 2, 1, grava e confere cada exemplo.

Não conhece a janela nem a câmera, então dá para testar sem nenhuma das duas.
"""

import random
from collections import Counter
from dataclasses import dataclass
from itertools import cycle

from leitorlabial.avisos import QUADROS_POR_SEGUNDO_MINIMO
from leitorlabial.gravacoes import NADA

CONTAGEM_MS = 3000
GRAVACAO_MS = 2500
MOSTRAR_SALVA_MS = 800
MOSTRAR_RECUSADA_MS = 3000
# um aviso em mais quadros do que isto estraga o exemplo
TOLERANCIA = 0.1
# com menos, a câmera travou no meio; 80% porque o primeiro e o último quadro podem faltar
MINIMO_DE_QUADROS = int(0.8 * QUADROS_POR_SEGUNDO_MINIMO * GRAVACAO_MS / 1000)

# "Nada" precisa ter de tudo o que não é palavra; senão o modelo só aprende "boca parada".
INSTRUCOES_DO_NADA = (
    "Fique com a boca parada",
    "Sorria",
    "Mastigue, como se comesse",
    "Aperte e solte os lábios",
    "Abra e feche a boca devagar",
)

ESPERANDO, CONTANDO, GRAVANDO, SALVA, RECUSADA, PAUSADA, FIM = (
    "esperando", "contando", "gravando", "salva", "recusada", "pausada", "fim",
)  # fmt: skip


@dataclass(frozen=True)
class Item:
    palavra: str
    instrucao: str


def sortear_ordem(faltam, sorteio=random):
    """Rodadas com uma gravação de cada palavra que falta, cada rodada em ordem sorteada.

    Sem sorteio, o cansaço e a posição da pessoa acompanhariam a palavra, e o modelo poderia
    aprender isso. Em rodadas, uma sessão interrompida fica equilibrada.
    """
    faltam = dict(faltam)
    do_nada = cycle(sorteio.sample(INSTRUCOES_DO_NADA, len(INSTRUCOES_DO_NADA)))
    ordem = []
    while rodada := [palavra for palavra, quantas in faltam.items() if quantas > 0]:
        sorteio.shuffle(rodada)
        for palavra in rodada:
            faltam[palavra] -= 1
            instrucao = next(do_nada) if palavra == NADA else "Articule sem som"
            ordem.append(Item(palavra, instrucao))
    return ordem


def problema(leituras):
    """O aviso que estragou a gravação, ou None se ela serve."""
    vezes = Counter(aviso for leitura in leituras for aviso in leitura.avisos)
    aviso, quantas = vezes.most_common(1)[0] if vezes else (None, 0)
    if quantas > TOLERANCIA * len(leituras):
        return aviso
    if len(leituras) < MINIMO_DE_QUADROS:
        return "A câmera travou no meio."
    return None


class Roteiro:
    """Chame `atualizar` a todo momento; `fase`, `item` e `mensagem` dizem o que mostrar.

    `comecar()` manda guardar os quadros, `terminar()` devolve os guardados,
    `salvar(item, leituras)` grava e devolve o caminho, e `apagar(caminho)` desfaz.
    """

    def __init__(self, ordem, comecar, terminar, salvar, apagar):
        self._fila = list(ordem)
        self._comecar, self._terminar = comecar, terminar
        self._salvar, self._apagar = salvar, apagar
        self._ultima = None  # (caminho, item) da última salva, enquanto der para desfazer
        self._desde = 0
        self.total = len(self._fila)
        self.fase = ESPERANDO if self._fila else FIM
        self.mensagem = ""

    @property
    def item(self):
        return self._fila[0] if self._fila else None

    @property
    def restam(self):
        return len(self._fila)

    @property
    def pode_desfazer(self):
        return self._ultima is not None and self.fase != GRAVANDO

    def contagem(self, agora):
        """3, 2 ou 1."""
        return max(1, -(-(CONTAGEM_MS - (agora - self._desde)) // 1000))

    def progresso(self, agora):
        """Quanto da gravação já passou, de 0 a 1."""
        return min(1.0, (agora - self._desde) / GRAVACAO_MS)

    def _ir(self, fase, agora, mensagem=""):
        self.fase, self._desde, self.mensagem = fase, agora, mensagem

    def atualizar(self, agora, leitura):
        passou = agora - self._desde
        if self.fase == ESPERANDO:
            # sem a velocidade medida, ainda não dá para saber se a câmera está lenta
            if leitura and leitura.quadros_por_segundo is not None and not leitura.avisos:
                self._ir(CONTANDO, agora)
        elif self.fase == CONTANDO:
            if leitura is None or leitura.avisos:
                self._ir(ESPERANDO, agora)
            elif passou >= CONTAGEM_MS:
                self._comecar()
                self._ir(GRAVANDO, agora)
        elif self.fase == GRAVANDO:
            if passou >= GRAVACAO_MS:
                self._conferir(agora)
        elif self.fase == SALVA and passou >= MOSTRAR_SALVA_MS:
            self._ir(ESPERANDO if self._fila else FIM, agora)
        elif self.fase == RECUSADA and passou >= MOSTRAR_RECUSADA_MS:
            self._ir(ESPERANDO, agora)

    def _conferir(self, agora):
        leituras = self._terminar()
        if motivo := problema(leituras):
            self._ir(RECUSADA, agora, motivo)
            return
        item = self._fila[0]
        caminho = self._salvar(item, leituras)
        self._fila.pop(0)
        self._ultima = (caminho, item)
        self._ir(SALVA, agora)

    def pausar(self, agora):
        """Pausa ou continua. Uma gravação pela metade é descartada."""
        if self.fase == PAUSADA:
            self._ir(ESPERANDO, agora)
        elif self.fase != FIM:
            if self.fase == GRAVANDO:
                self._terminar()
            self._ir(PAUSADA if self._fila else FIM, agora)

    def desfazer(self, agora):
        """Apaga a última gravação e pede a mesma palavra de novo."""
        if not self.pode_desfazer:
            return
        caminho, item = self._ultima
        self._apagar(caminho)
        self._ultima = None
        self._fila.insert(0, item)
        if self.fase != PAUSADA:
            self._ir(ESPERANDO, agora)


def textos(roteiro, leitura, agora):
    """O que mostrar sobre o vídeo: (título, linha de baixo)."""
    if roteiro.fase == FIM:
        return "Sessão completa", "Obrigado!"
    item = roteiro.item
    if item is None:  # a última acabou de ser salva
        return "Sessão completa", "Salva ✓"
    # "nada" não é para articular: o que a pessoa precisa ler é a instrução
    titulo = item.instrucao if item.palavra == NADA else item.palavra
    if roteiro.fase == SALVA:
        return titulo, "Salva ✓ Prepare-se para esta"
    if roteiro.fase == RECUSADA:
        return titulo, f"Não valeu, vamos repetir. {roteiro.mensagem}"
    if roteiro.fase == PAUSADA:
        return titulo, "Pausada"
    if roteiro.fase == CONTANDO:
        return titulo, f"Comece em {roteiro.contagem(agora)}"
    if roteiro.fase == GRAVANDO:
        return titulo, "AGORA: faça isso" if item.palavra == NADA else "AGORA: articule sem som"
    if leitura is None:
        return titulo, "Esperando a câmera…"
    if leitura.avisos:
        return titulo, "Resolva o aviso abaixo para continuar"
    return titulo, "Prepare-se"
