# LeitorLabial

Protótipo de TCC em Ciência da Computação. A ideia é ler pela webcam o movimento da boca de uma pessoa que articula as palavras **sem som** e transformar em texto e voz, em português do Brasil. É para quem perdeu a voz, mas ainda consegue articular.

Ele vai trabalhar com um **conjunto fechado** de palavras e frases. Não é um leitor de conversa livre.

## Em que ponto está

| Etapa | O que é | Situação |
|---|---|---|
| 1. Captura | Webcam ao vivo, pontos da boca, normalização e avisos | feita |
| 2. Gravação | Gravar exemplos de cada palavra | feita |
| 3. Viabilidade | Treinar e medir se funciona | código pronto, faltam gravações |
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

## Gravar exemplos

Clique em **Gravar exemplos**, escolha o número da pessoa, leia o consentimento e comece.

- São 6 classes: água, dor, ajuda, banheiro, obrigado e "nada" (boca parada, sorriso, mastigar e outros movimentos).
- Cada sessão tem 10 gravações de cada classe, em ordem sorteada. A meta é 2 sessões, ou 20 por classe.
- Cada gravação dura 2,5 segundos, depois de uma contagem de 3.
- Se o rosto sumir, faltar luz ou a câmera travar, a gravação é recusada e a palavra se repete.
- **Apagar a última** desfaz um erro. Dá para pausar, encerrar e continuar outro dia.
- A sessão 2 só abre 30 minutos depois da 1. Levante e volte: o teste precisa de um momento diferente do treino.
- **Apagar dados desta pessoa** remove todas as gravações dela, de vez.

Cada arquivo, em `dados/gravacoes/`, guarda os 478 pontos do rosto sem normalizar, os tempos, imagens de 96 × 96 da região da boca em tons de cinza, e a pessoa (só um número), a sessão, a palavra e a data.

Antes de gravar outras pessoas para o TCC, confirme com o orientador se é preciso passar pelo comitê de ética.

## Testar se funciona

Com as duas sessões gravadas:

```
.venv\Scripts\python -m leitorlabial.viabilidade
```

Leva alguns minutos e escreve `saida/viabilidade.md`, com a acurácia, a matriz de confusão e o valor do acaso.

- **Dois modelos:** uma regressão logística, que olha a palavra inteira de uma vez, e uma GRU, que lê o movimento em ordem.
- **Teste separado:** o modelo treina numa sessão e é testado na outra, e depois o contrário. As duas nunca se misturam.
- **O número que decide** é a média das 5 palavras, sem o "nada", que pode ser fácil e inflar o resultado. Abaixo de 60%, o projeto para e investiga.
- **Valores fixos:** os ajustes dos modelos foram escolhidos antes de existir a sessão 2, para nada ser ajustado olhando o teste.
- **Pessoa 99:** serve para experimentar a tela e nunca entra no treino.

## Como funciona

1. O MediaPipe acha 478 pontos do rosto em cada quadro. O programa usa os 40 dos lábios.
2. A **normalização** tira o que não é fala: a base do nariz vira a origem, a linha dos olhos fica na horizontal e a distância entre os olhos vale 1. O tamanho não vem da boca, porque a largura dela muda com o som: o "u" fecha, o "i" estica.
3. O **início e o fim** da palavra vêm da velocidade dos pontos da boca. A mesma conta vai servir para o treino e para o uso ao vivo.
4. Do trecho sai a média, para sobrar o **movimento** e não o formato da boca da pessoa.
5. A **luz** é medida só no rosto. Assim, uma janela clara atrás da pessoa não engana o aviso.

## Limitações

- Virar o rosto para os lados, para cima ou para baixo ainda muda a boca normalizada. Só a inclinação para o ombro é corrigida.
- Com pouca luz a webcam fica lenta. Na usada no desenvolvimento, caiu de 30 para 10 quadros por segundo, e uma palavra curta ficaria com poucos quadros.
- Os limites dos avisos (luz 60 de 255 e 20 quadros por segundo) foram escolhidos à mão e só vistos em uma webcam.

## Privacidade

- Fora da tela de gravação, nada é gravado: a imagem é analisada na memória e descartada.
- As gravações ficam só neste computador, sem nome e sem som.
- O áudio nunca é usado.
- Vídeos, dados das pessoas e modelos ficam fora do GitHub, pelo `.gitignore`.
- O MediaPipe está fixo na versão 0.10.21. As versões novas [enviam dados de uso ao Google](https://github.com/google-ai-edge/mediapipe/issues/6291) e não têm opção para desligar. Em 23/12/2026, o detector de rosto rodou por 4 minutos neste projeto, com imagens sem rosto, e não abriu nenhuma conexão de rede.

## Testes

```
.venv\Scripts\python -m pytest
```

Os testes usam um rosto inventado e não ligam a câmera. Os da tela podem fazer janelas piscarem por um instante; para rodar sem eles, acrescente `--ignore testes/test_janela.py`.
