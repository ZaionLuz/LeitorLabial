"""A janela do programa: webcam ao vivo, avisos e a boca normalizada."""

import ctypes
import sys
import tkinter as tk

import cv2
from PIL import Image, ImageTk

from leitorlabial.captura import ALTURA, LARGURA, Captura
from leitorlabial.desenho import desenhar_boca

FUNDO = "#53003A"
PAINEL = "#3A0028"
TEXTO = "#FFE9DC"
AVISO = "#FFC266"
FONTE = "Segoe UI"

LADO = 260  # do quadro que mostra a boca normalizada, em pixels
AMPLIACAO = 230  # pixels para cada distância entre os olhos
INTERVALO_MS = 15


class Janela(tk.Tk):
    def __init__(self, criar_captura=Captura):
        super().__init__()
        self.title("LeitorLabial")
        self.configure(bg=FUNDO, padx=20, pady=20)
        self.resizable(False, False)
        self._criar_captura = criar_captura
        self._captura = None
        self._mostrada = None  # a última leitura desenhada
        self._foto = None  # o Tkinter não segura a imagem: sem esta referência, ela some
        self._montar()
        self.protocol("WM_DELETE_WINDOW", self.fechar)
        self.ligar()

    def _montar(self):
        self.video = tk.Canvas(self, width=LARGURA, height=ALTURA, bg="black", highlightthickness=0)
        self.video.grid(row=0, column=0, sticky="n")
        self._quadro = self.video.create_image(0, 0, anchor="nw")
        self._recado = self.video.create_text(
            LARGURA // 2, ALTURA // 2, fill=TEXTO, font=(FONTE, 14), width=LARGURA - 80, justify="center"
        )

        # altura fixa para dois avisos: a janela não muda de tamanho quando eles aparecem
        self.avisos = tk.Label(
            self, bg=FUNDO, font=(FONTE, 14, "bold"), justify="left", anchor="nw", height=2
        )
        self.avisos.grid(row=1, column=0, columnspan=2, sticky="we", pady=(16, 0))

        lateral = tk.Frame(self, bg=FUNDO)
        lateral.grid(row=0, column=1, sticky="ns", padx=(20, 0))
        self._texto(lateral, "Boca normalizada", 13, "bold").pack(anchor="w")
        self.boca = tk.Canvas(lateral, width=LADO, height=LADO, bg=PAINEL, highlightthickness=0)
        self.boca.pack(pady=(6, 6))
        self._texto(
            lateral,
            "Mova ou incline a cabeça: este desenho deve ficar no lugar. Ele só muda quando a boca se mexe.",
            10,
        ).pack(anchor="w")
        self.numeros = self._texto(lateral, "", 10)
        self.numeros.pack(anchor="w", pady=(14, 0))
        self.botao = tk.Button(
            lateral, font=(FONTE, 12), bg=TEXTO, fg=FUNDO, activebackground=AVISO, relief="flat",
            command=self.alternar, pady=6,
        )  # fmt: skip
        self.botao.pack(side="bottom", fill="x")
        self._texto(lateral, "Nada é gravado nesta tela.", 10).pack(side="bottom", anchor="w", pady=(0, 10))

    def _texto(self, pai, texto, tamanho, peso="normal"):
        return tk.Label(
            pai, text=texto, bg=FUNDO, fg=TEXTO, font=(FONTE, tamanho, peso),
            wraplength=LADO, justify="left",
        )  # fmt: skip

    def alternar(self):
        if self._captura:
            self.desligar("Câmera desligada.")
        else:
            self.ligar()

    def ligar(self):
        self._captura = self._criar_captura()
        self._captura.start()
        self.botao.config(text="Desligar câmera")
        self._limpar("Abrindo a câmera…")
        self._atualizar(self._captura)

    def desligar(self, recado):
        # não espera a câmera soltar aqui, para a janela não travar
        self._captura.parar()
        self._captura = None
        self.botao.config(text="Ligar câmera")
        self._limpar(recado)

    def _limpar(self, recado):
        self._mostrada = self._foto = None
        self.video.itemconfig(self._quadro, image="")
        self.video.itemconfig(self._recado, text=recado)
        self.boca.delete("all")
        self.avisos.config(text="")
        self.numeros.config(text="")

    def _atualizar(self, captura):
        if captura is not self._captura:  # foi desligada: este ciclo acabou
            return
        if captura.erro:
            self.desligar(captura.erro)
            return
        leitura = captura.leitura
        if leitura is not None and leitura is not self._mostrada:
            self._mostrada = leitura
            self._mostrar(leitura)
        self.after(INTERVALO_MS, self._atualizar, captura)

    def _mostrar(self, leitura):
        tela = cv2.cvtColor(desenhar_boca(leitura.imagem, leitura.pontos), cv2.COLOR_BGR2RGB)
        if tela.shape[:2] != (ALTURA, LARGURA):
            tela = cv2.resize(tela, (LARGURA, ALTURA))
        self._foto = ImageTk.PhotoImage(Image.fromarray(tela))
        self.video.itemconfig(self._quadro, image=self._foto)
        self.video.itemconfig(self._recado, text="")

        if leitura.avisos:
            self.avisos.config(text="\n".join(f"⚠ {a}" for a in leitura.avisos), fg=AVISO)
        else:
            self.avisos.config(text="✓ Tudo certo: a boca está visível.", fg=TEXTO)
        velocidade = leitura.quadros_por_segundo
        self.numeros.config(
            text=f"Quadros por segundo: {'medindo…' if velocidade is None else round(velocidade)}\n"
            f"Luz no rosto: {leitura.brilho:.0f} de 255"
        )
        self._desenhar_boca_normalizada(leitura.boca)

    def _desenhar_boca_normalizada(self, boca):
        self.boca.delete("all")
        if boca is None:
            return
        # espelhada, como o vídeo; a origem é a base do nariz, um pouco acima da boca
        xy = boca[:, :2] * (-AMPLIACAO, AMPLIACAO) + (LADO / 2, LADO / 4)
        for contorno in (xy[:20], xy[20:]):
            self.boca.create_polygon(*contorno.ravel().tolist(), outline=TEXTO, fill="", width=2)

    def fechar(self):
        captura, self._captura = self._captura, None
        if captura:
            captura.parar()
            captura.join(timeout=3)  # dá tempo de soltar a câmera
        self.destroy()


def main():
    if sys.platform == "win32":
        ctypes.windll.shcore.SetProcessDpiAwareness(1)  # letras nítidas em telas ampliadas
    Janela().mainloop()
