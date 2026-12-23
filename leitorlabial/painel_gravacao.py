"""A coluna ao lado do vídeo quando se gravam exemplos."""

import datetime
import time
import tkinter as tk
from tkinter import messagebox

from leitorlabial import gravacoes, roteiro
from leitorlabial.estilo import AVISO, FONTE, FUNDO, LADO, TEXTO


class PainelDeGravacao(tk.Frame):
    """`janela` precisa ter `captura`, `ligar()`, `mostrar_faixa()`, `esconder_faixa()` e `voltar()`."""

    def __init__(self, pai, janela, pasta=gravacoes.PASTA):
        super().__init__(pai, bg=FUNDO)
        self._janela = janela
        self._pasta = pasta
        self._roteiro = None
        self._sessao = None
        self._numero = tk.IntVar(self, 1)
        self._aceitou = tk.BooleanVar(self, False)
        self._preparo = tk.Frame(self, bg=FUNDO)
        self._gravando = tk.Frame(self, bg=FUNDO)
        self._montar_preparo()
        self._montar_gravando()
        self._preparo.pack(fill="both", expand=True)
        self._atualizar_pessoa()

    @property
    def pessoa(self):
        return gravacoes.codigo_da_pessoa(self._numero.get())

    def _texto(self, pai, texto="", tamanho=10, peso="normal"):
        return tk.Label(
            pai, text=texto, bg=FUNDO, fg=TEXTO, font=(FONTE, tamanho, peso),
            wraplength=LADO, justify="left",
        )  # fmt: skip

    def _botao(self, pai, texto, comando, principal=False):
        cores = {"bg": TEXTO, "fg": FUNDO} if principal else {"bg": FUNDO, "fg": TEXTO}
        return tk.Button(
            pai, text=texto, command=comando, font=(FONTE, 11), activebackground=AVISO,
            relief="flat" if principal else "ridge", pady=4, **cores,
        )  # fmt: skip

    def _montar_preparo(self):
        pai = self._preparo
        self._texto(pai, "Gravar exemplos", 13, "bold").pack(anchor="w")
        linha = tk.Frame(pai, bg=FUNDO)
        linha.pack(anchor="w", pady=(8, 4))
        self._texto(linha, "Pessoa número").pack(side="left")
        tk.Spinbox(
            linha, from_=1, to=99, width=4, font=(FONTE, 11), state="readonly",
            textvariable=self._numero, command=self._atualizar_pessoa,
        ).pack(side="left", padx=(8, 0))  # fmt: skip
        self._texto(pai, "Use sempre o mesmo número para a mesma pessoa. Não use nomes.", 9).pack(anchor="w")
        self.situacao = self._texto(pai, peso="bold")
        self.situacao.pack(anchor="w", pady=(8, 8))
        self._texto(pai, gravacoes.CONSENTIMENTO, 9).pack(anchor="w")
        tk.Checkbutton(
            pai, text="Li e concordo", variable=self._aceitou, command=self._atualizar_botao,
            bg=FUNDO, fg=TEXTO, selectcolor=FUNDO, activebackground=FUNDO, activeforeground=TEXTO,
            font=(FONTE, 11),
        ).pack(anchor="w", pady=(4, 8))  # fmt: skip
        self.botao_comecar = self._botao(pai, "Começar", self.comecar, principal=True)
        self.botao_comecar.pack(fill="x")
        self._botao(pai, "Apagar dados desta pessoa", self.apagar_pessoa).pack(fill="x", pady=(8, 0))
        self._botao(pai, "Voltar", self._janela.voltar).pack(fill="x", pady=(8, 0))

    def _montar_gravando(self):
        pai = self._gravando
        self.titulo = self._texto(pai, tamanho=13, peso="bold")
        self.titulo.pack(anchor="w")
        self.restam = self._texto(pai, tamanho=11)
        self.restam.pack(anchor="w", pady=(6, 10))
        self._texto(
            pai,
            "Olhe para a câmera, com a boca fechada e parada. Quando aparecer AGORA, articule a "
            "palavra uma vez, sem som, e fique com a boca parada até a barra terminar. "
            "Errou? Clique em Apagar a última.",
        ).pack(anchor="w", pady=(0, 12))
        self.botao_pausar = self._botao(pai, "Pausar", self.pausar, principal=True)
        self.botao_pausar.pack(fill="x")
        self.botao_desfazer = self._botao(pai, "Apagar a última", self.desfazer)
        self.botao_desfazer.pack(fill="x", pady=(8, 0))
        self._botao(pai, "Encerrar", self.encerrar).pack(fill="x", pady=(8, 0))

    # Preparo

    def _atualizar_pessoa(self):
        self._aceitou.set(False)  # o consentimento é de cada pessoa
        contagem = gravacoes.contar(self._pasta, self.pessoa)
        por_sessao = gravacoes.POR_SESSAO * len(gravacoes.CLASSES)
        linhas = [f"{self.pessoa}: {'nenhuma gravação' if not contagem else ''}".strip()]
        linhas += [
            f"Sessão {sessao}: {palavras.total()} de {por_sessao}"
            for sessao, palavras in sorted(contagem.items())
        ]
        self.situacao.config(text="\n".join(linhas))
        self._atualizar_botao()

    def _atualizar_botao(self):
        self.botao_comecar.config(state="normal" if self._aceitou.get() else "disabled")

    def comecar(self):
        try:
            self._sessao, faltam = gravacoes.sessao_de_agora(
                self._pasta, self.pessoa, datetime.datetime.now()
            )
        except gravacoes.NaoPrecisaGravar as motivo:
            messagebox.showinfo(motivo.titulo, str(motivo), parent=self)
            return
        pessoa, sessao = self.pessoa, self._sessao

        def salvar(item, leituras):
            return gravacoes.salvar(
                self._pasta, pessoa, sessao, item.palavra, item.instrucao, leituras,
                datetime.datetime.now(),
            )  # fmt: skip

        self._roteiro = roteiro.Roteiro(
            roteiro.sortear_ordem(faltam),
            comecar=lambda: self._janela.captura.comecar_gravacao(),
            terminar=self._terminar,
            salvar=salvar,
            apagar=lambda caminho: caminho.unlink(missing_ok=True),
        )
        self.titulo.config(text=f"{pessoa}, sessão {sessao}")
        self._preparo.pack_forget()
        self._gravando.pack(fill="both", expand=True)
        if self._janela.captura is None:
            self._janela.ligar()

    def apagar_pessoa(self):
        pessoa = self.pessoa
        quantas = sum(p.total() for p in gravacoes.contar(self._pasta, pessoa).values())
        if not quantas:
            messagebox.showinfo("Nada para apagar", f"{pessoa} não tem gravações.", parent=self)
            return
        if messagebox.askyesno(
            f"Apagar os dados de {pessoa}?",
            f"Isto apaga de vez as {quantas} gravações de {pessoa}. Não dá para desfazer.",
            icon="warning", default="no", parent=self,
        ):  # fmt: skip
            try:
                gravacoes.apagar_pessoa(self._pasta, pessoa)
            except OSError as erro:
                messagebox.showerror("Não foi possível apagar tudo", str(erro), parent=self)
            self._atualizar_pessoa()

    # Sessão

    def _terminar(self):
        captura = self._janela.captura
        return captura.terminar_gravacao() if captura else []

    def atualizar(self, leitura):
        """A janela chama a todo momento, com a leitura mais nova ou None."""
        if self._roteiro is None:
            return
        agora = time.monotonic() * 1000
        try:
            self._roteiro.atualizar(agora, leitura)
        except OSError as erro:  # disco cheio, por exemplo: a palavra continua na fila
            self._roteiro.pausar(agora)
            messagebox.showerror("Não foi possível salvar", str(erro), parent=self)
        titulo, linha = roteiro.textos(self._roteiro, leitura, agora)
        gravando = self._roteiro.fase == roteiro.GRAVANDO
        self._janela.mostrar_faixa(
            titulo, linha, self._roteiro.progresso(agora) if gravando else None
        )
        self.restam.config(text=f"Faltam {self._roteiro.restam} gravações")
        self.botao_pausar.config(
            text="Continuar" if self._roteiro.fase == roteiro.PAUSADA else "Pausar",
            state="disabled" if self._roteiro.fase == roteiro.FIM else "normal",
        )
        self.botao_desfazer.config(state="normal" if self._roteiro.pode_desfazer else "disabled")

    def pausar(self):
        self._roteiro.pausar(time.monotonic() * 1000)
        if self._roteiro.fase != roteiro.PAUSADA and self._janela.captura is None:
            self._janela.ligar()

    def desfazer(self):
        try:
            self._roteiro.desfazer(time.monotonic() * 1000)
        except OSError as erro:
            messagebox.showerror("Não foi possível apagar", str(erro), parent=self)

    def camera_vai_desligar(self):
        if self._roteiro and self._roteiro.fase != roteiro.PAUSADA:
            self._roteiro.pausar(time.monotonic() * 1000)

    def encerrar(self):
        """Volta ao preparo. O que já foi salvo continua, e dá para seguir depois."""
        if self._roteiro.fase == roteiro.GRAVANDO:
            self._terminar()
        self._roteiro = None
        self._janela.esconder_faixa()
        self._gravando.pack_forget()
        self._preparo.pack(fill="both", expand=True)
        self._atualizar_pessoa()
