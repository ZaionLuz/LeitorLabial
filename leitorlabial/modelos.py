"""Os dois modelos comparados: um simples e uma GRU, que lê o movimento em ordem.

Todos os valores foram fixados em 23/12/2026, antes de existir uma sessão 2 para testar. Mudar um
valor depois de ver o resultado do teste deixa a acurácia otimista.

Cada função de treino recebe (sequências, durações, rótulos, quantas classes) e devolve uma função
que leva (sequências, durações) às probabilidades de cada classe.
"""

import numpy as np
import torch
from sklearn.decomposition import PCA
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from torch import nn

SEMENTE = 0

VARIACAO_GUARDADA = 0.95  # o PCA resume os 1.921 números, muito parecidos entre si

REDES = 5  # a resposta é a média delas: com poucos dados, uma só depende demais do sorteio
OCULTOS = 32
EPOCAS = 150
LOTE = 16
TAXA_DE_APRENDIZADO = 3e-3
DROPOUT = 0.3
# cada exemplo aparece um pouco diferente a cada época
VARIACAO_DO_TAMANHO = 0.15
TREMOR = 0.1  # em desvios-padrão


def treinar_simples(sequencias, duracoes, rotulos, quantas_classes):
    """Regressão logística sobre a palavra inteira de uma vez."""
    achatar = lambda s, d: np.column_stack([s.reshape(len(s), -1), d])
    modelo = make_pipeline(
        StandardScaler(),
        PCA(VARIACAO_GUARDADA, svd_solver="full"),
        LogisticRegression(max_iter=5000),
    )
    modelo.fit(achatar(sequencias, duracoes), rotulos)

    def prever(sequencias, duracoes):
        respostas = np.zeros((len(sequencias), quantas_classes))
        respostas[:, modelo.classes_] = modelo.predict_proba(achatar(sequencias, duracoes))
        return respostas

    return prever


class Rede(nn.Module):
    def __init__(self, entradas, quantas_classes):
        super().__init__()
        self.gru = nn.GRU(entradas, OCULTOS, batch_first=True)
        self.dropout = nn.Dropout(DROPOUT)
        self.saida = nn.Linear(OCULTOS, quantas_classes)

    def forward(self, x):
        momentos, _ = self.gru(x)
        return self.saida(self.dropout(momentos.mean(dim=1)))


def treinar_gru(sequencias, duracoes, rotulos, quantas_classes, epocas=EPOCAS, redes=REDES):
    # a rede é tão pequena que dividir a conta entre núcleos atrasa: com 4, demorou 6 vezes mais
    torch.set_num_threads(1)
    # a duração entra repetida em todos os momentos
    com_duracao = lambda s, d: np.concatenate(
        [s, np.broadcast_to(np.asarray(d)[:, None, None], (*s.shape[:2], 1))], axis=2
    )
    bruto = com_duracao(sequencias, duracoes)
    media = bruto.mean(axis=(0, 1))
    desvio = bruto.std(axis=(0, 1)) + 1e-6
    preparar = lambda s, d: torch.as_tensor((com_duracao(s, d) - media) / desvio, dtype=torch.float32)

    entradas = preparar(sequencias, duracoes)
    alvos = torch.as_tensor(np.asarray(rotulos), dtype=torch.long)
    treinadas = []
    for numero in range(redes):
        torch.manual_seed(SEMENTE + numero)
        rede = Rede(entradas.shape[2], quantas_classes)
        otimizador = torch.optim.Adam(rede.parameters(), lr=TAXA_DE_APRENDIZADO, weight_decay=1e-3)
        for _ in range(epocas):
            for lote in torch.randperm(len(entradas)).split(LOTE):
                tamanho = 1 + (2 * torch.rand(len(lote), 1, 1) - 1) * VARIACAO_DO_TAMANHO
                x = entradas[lote] * tamanho + torch.randn_like(entradas[lote]) * TREMOR
                otimizador.zero_grad()
                nn.functional.cross_entropy(rede(x), alvos[lote]).backward()
                nn.utils.clip_grad_norm_(rede.parameters(), 1.0)
                otimizador.step()
        treinadas.append(rede.eval())

    def prever(sequencias, duracoes):
        if not len(sequencias):
            return np.zeros((0, quantas_classes))
        x = preparar(sequencias, duracoes)
        with torch.no_grad():
            return torch.stack([rede(x).softmax(dim=1) for rede in treinadas]).mean(dim=0).numpy()

    return prever


MODELOS = {"Regressão logística": treinar_simples, "GRU": treinar_gru}
