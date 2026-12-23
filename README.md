# LeitorLabial

Protótipo de TCC em Ciência da Computação. A ideia é ler pela webcam o movimento da boca de uma pessoa que articula as palavras **sem som** e transformar em texto e voz, em português do Brasil. É para quem perdeu a voz, mas ainda consegue articular.

Ele vai trabalhar com um **conjunto fechado** de palavras e frases. Não é um leitor de conversa livre.

## Em que ponto está

| Etapa | O que é | Situação |
|---|---|---|
| 1. Captura | Webcam ao vivo, pontos da boca, normalização e avisos | feita |
| 2. Gravação | Gravar exemplos de cada palavra | não começou |
| 3. Viabilidade | Treinar e medir se funciona | não começou |
| 4. Ao vivo | Reconhecer, mostrar o texto e falar | não começou |
| 5. Versão do TCC | 20 frases, calibração e teste com outras pessoas | não começou |

**Ainda não reconhece nenhuma palavra**, e não há nenhum resultado de acurácia.

## Como instalar

Precisa de Windows, uma webcam e o Python 3.12 (o MediaPipe usado aqui não funciona em versões mais novas). Com o [uv](https://docs.astral.sh/uv/), que baixa o Python certo sozinho:

```
uv venv --python 3.12 .venv
uv pip install -r requirements.txt
.venv\Scripts\python -m leitorlabial.baixar_modelo
```

O último comando baixa o modelo do rosto (3,8 MB). Depois disso, o programa não precisa de internet.

## Como usar

```
.venv\Scripts\python -m leitorlabial
```

A janela mostra:

- **a webcam**, espelhada, com os 40 pontos da boca;
- **a boca normalizada**, que fica no lugar quando a cabeça se move ou inclina e só muda quando a boca se mexe;
- **os avisos** de pouca luz, câmera lenta, nenhum rosto e rosto saindo do quadro.

## Como funciona

1. O MediaPipe acha 478 pontos do rosto em cada quadro. O programa usa os 40 dos lábios.
2. A **normalização** tira o que não é fala: a base do nariz vira a origem, a linha dos olhos fica na horizontal e a distância entre os olhos vale 1. O tamanho não vem da boca, porque a largura dela muda com o som: o "u" fecha, o "i" estica.
3. A **luz** é medida só no rosto. Assim, uma janela clara atrás da pessoa não engana o aviso.

## Limitações

- Virar o rosto para os lados, para cima ou para baixo ainda muda a boca normalizada. Só a inclinação para o ombro é corrigida.
- Com pouca luz a webcam fica lenta. Na usada no desenvolvimento, caiu de 30 para 10 quadros por segundo, e uma palavra curta ficaria com poucos quadros.
- Os limites dos avisos (luz 60 de 255 e 20 quadros por segundo) foram escolhidos à mão e só vistos em uma webcam.

## Privacidade

- A etapa atual não grava nada. A imagem é analisada na memória e descartada.
- O áudio nunca é usado.
- Vídeos, dados das pessoas e modelos ficam fora do GitHub, pelo `.gitignore`.
- O MediaPipe está fixo na versão 0.10.21. As versões novas [enviam dados de uso ao Google](https://github.com/google-ai-edge/mediapipe/issues/6291) e não têm opção para desligar.

## Testes

```
.venv\Scripts\python -m pytest
```

Os testes usam um rosto inventado e não ligam a câmera.
