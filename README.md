# LeitorLabial

[![Testes](https://github.com/ZaionLuz/LeitorLabial/actions/workflows/testes.yml/badge.svg)](https://github.com/ZaionLuz/LeitorLabial/actions/workflows/testes.yml)

**[Abrir o site](https://zaionluz.github.io/LeitorLabial/)** (precisa de uma webcam; a imagem não sai do seu aparelho)

[![O site com a câmera ligada: 40 pontos marcam os lábios e, ao lado, a boca aparece desenhada](docs/site-em-uso.png)](https://zaionluz.github.io/LeitorLabial/)

<sub>Para não mostrar ninguém, a imagem usa um rosto desenhado no lugar da câmera.</sub>

Protótipo de TCC em Ciência da Computação. A ideia é ler pela webcam o movimento da boca de uma pessoa que articula as palavras **sem som** e transformar em texto e voz, em português do Brasil. É para quem perdeu a voz, mas ainda consegue articular.

Ele vai trabalhar com um **conjunto fechado** de palavras e frases. Não é um leitor de conversa livre.

## Em que ponto está

| Etapa | O que é | Situação |
|---|---|---|
| 1. Captura | Webcam ao vivo, pontos da boca, normalização e avisos | feita |
| 2. Gravação | Gravar exemplos de cada palavra | feita, e agora também no site |
| 3. Viabilidade | Treinar e medir se funciona | código pronto, faltam gravações |
| 4. Ao vivo | Reconhecer, mostrar o texto e falar | no site, experimental |
| 5. Versão do TCC | 20 frases, calibração e teste com outras pessoas | não começou |

**O site lê cinco palavras de forma experimental:** a pessoa ensina cada uma 5 vezes, e o navegador compara o movimento novo com esses exemplos (DTW sobre os pontos dos lábios). A leitura só abre se ele acertar pelo menos 60% deles, deixando um de fora por vez. Funcionou no uso de uma pessoa, a que o desenvolveu; **o acerto ainda não foi medido** em outra sessão nem com outras pessoas, e a etapa 3 continua por fazer.

## As duas partes

- **O site**, em `site/`: mostra a boca ao vivo, aprende palavras com a própria pessoa e grava os exemplos para o treino. Feito em React e TypeScript.
- **O treino**, em `leitorlabial/`: importa as gravações, treina e testa os modelos. Feito em Python.

As contas da boca existem nas duas linguagens. O arquivo `fixtures/boca.json` prende uma à outra: se uma mudar sozinha, os testes falham.

## Como instalar

Precisa de uma webcam, do [Node](https://nodejs.org) 22.18 ou mais novo e do Python 3.12 (o MediaPipe usado aqui não funciona em versões mais novas). Com o [uv](https://docs.astral.sh/uv/), que baixa o Python certo sozinho:

```
uv venv --python 3.12 .venv
uv pip install -r requirements.txt
.venv\Scripts\python -m leitorlabial.baixar_modelo
npm.cmd --prefix site install
```

O terceiro comando baixa o modelo do rosto (3,8 MB), que o site também usa. Depois disso, nada precisa de internet.

## Abrir o site no computador

Para só usar, abra o [site publicado](https://zaionluz.github.io/LeitorLabial/). Para rodar daqui:

```
npm.cmd --prefix site run usar
```

Ele monta a versão final e abre em `http://localhost:5180`. Para mexer no código, use `run dev` no lugar de `run usar`, mas não grave nele: salvar um arquivo pode recarregar a página no meio.

- **Ver a boca:** a webcam com os 40 pontos, a boca normalizada, os quadros por segundo e os avisos de pouca luz, câmera lenta, nenhum rosto e rosto saindo do quadro.
- **Gravar:** escolha o número da pessoa, leia o consentimento e comece.

## Gravar exemplos

- São 6 classes: água, dor, ajuda, banheiro, obrigado e "nada" (boca parada, sorriso, mastigar e outros movimentos).
- Cada sessão tem 10 gravações de cada classe, em ordem sorteada. A meta é 2 sessões, ou 20 por classe.
- Cada gravação dura 2,5 segundos, depois de uma contagem de 3.
- Se o rosto sumir, faltar luz ou a câmera travar, a gravação é recusada e a palavra se repete.
- **Ver a última** repete a gravação na boca desenhada. **Apagar a última** desfaz um erro.
- Dá para pausar, encerrar e continuar outro dia.
- A sessão 2 só abre 30 minutos depois da 1. Levante e volte: o teste precisa de um momento diferente do treino.
- **Pessoa 99:** serve para experimentar e nunca entra no treino.

As gravações ficam **no navegador, presas ao endereço**: as feitas em `localhost` não aparecem no site publicado, e o contrário também. Faça as duas sessões no mesmo navegador e exporte ao terminar cada uma, porque limpar os dados do navegador apaga tudo.

Cada gravação guarda os 478 pontos do rosto sem normalizar, os tempos, imagens de 96 × 96 da região da boca em tons de cinza, e a pessoa (só um número), a sessão, a palavra e a data.

Antes de gravar outras pessoas para o TCC, confirme com o orientador se é preciso passar pelo comitê de ética.

## Levar as gravações para o treino

No site, clique em **Exportar arquivo**. Depois:

```
.venv\Scripts\python -m leitorlabial.importar "C:\caminho\leitorlabial-P01.zip"
```

As gravações vão para `dados/gravacoes/`. Importar de novo só acrescenta o que falta. Um arquivo estragado é recusado inteiro.

### A janela antiga

`.venv\Scripts\python -m leitorlabial` abre a primeira versão da tela, em Python. Ela ainda funciona, e é por ela que se apagam os dados de uma pessoa em `dados/gravacoes/`. As gravações da janela e as do site não se misturam, porque a câmera é usada de um jeito diferente: a importação recusa uma pessoa que já tenha gravações da janela.

## Testar se funciona

Com as duas sessões gravadas:

```
.venv\Scripts\python -m leitorlabial.viabilidade
```

Leva alguns minutos e escreve `saida/viabilidade.md`, com a acurácia, a matriz de confusão e o valor do acaso.

- **Dois modelos:** uma regressão logística, que olha a palavra inteira de uma vez, e uma GRU, que lê o movimento em ordem.
- **Teste separado:** o modelo treina numa sessão e é testado na outra, e depois o contrário. As duas nunca se misturam.
- **O número que decide** é a média das 5 palavras, sem o "nada", que pode ser fácil e inflar o resultado. Abaixo de 60%, o projeto para e investiga.
- **Valores fixos:** os ajustes dos modelos foram escolhidos antes de existir a sessão 2, para nada ser ajustado olhando o teste. Os limites que acham o início e o fim da palavra foram escolhidos olhando 6 gravações de experiência, que não entram no resultado.

## Como funciona

1. O MediaPipe acha 478 pontos do rosto em cada quadro. O programa usa os 40 dos lábios.
2. A **normalização** tira o que não é fala: a base do nariz vira a origem, a linha dos olhos fica na horizontal e a distância entre os olhos vale 1. O tamanho não vem da boca, porque a largura dela muda com o som: o "u" fecha, o "i" estica.
3. O **início e o fim** da palavra vêm da velocidade dos pontos da boca. A mesma conta vai servir para o treino e para o uso ao vivo.
4. Do trecho sai a média, para sobrar o **movimento** e não o formato da boca da pessoa.
5. A **luz** é medida só no rosto. Assim, uma janela clara atrás da pessoa não engana o aviso.

## Limitações

- Virar o rosto para os lados, para cima ou para baixo ainda muda a boca normalizada. Só a inclinação para o ombro é corrigida.
- Com pouca luz a webcam fica lenta. Na usada no desenvolvimento, caiu de 30 para 10 quadros por segundo, e uma palavra curta ficaria com poucos quadros.
- No computador do desenvolvimento, o site leva 13 ms por quadro na placa de vídeo e 28 no processador. Sem uma placa que sirva, pode não chegar a 30 quadros por segundo.
- Os limites dos avisos (luz 60 de 255 e 20 quadros por segundo) foram escolhidos à mão e só vistos em uma webcam.

## Privacidade

- Fora da gravação, nada é guardado: a imagem é analisada na memória e descartada.
- As gravações ficam no navegador até serem exportadas ou apagadas. São sem nome e sem som.
- **Apagar no site não apaga o que já foi exportado ou importado.** Para apagar tudo de uma pessoa, apague também o arquivo `.zip` e use a janela antiga para limpar `dados/`.
- No site publicado é igual: não existe servidor que receba imagens. O GitHub, que hospeda as páginas, só registra o acesso, como em qualquer site.
- O áudio nunca é usado: o site só pede a câmera.
- A versão final do site só pode se conectar ao próprio endereço, por uma regra do navegador (`site/csp.ts`).
- Vídeos, dados das pessoas e modelos ficam fora do GitHub, pelo `.gitignore`.
- O MediaPipe está fixo na versão 0.10.21. As versões novas [enviam dados de uso ao Google](https://github.com/google-ai-edge/mediapipe/issues/6291) e não têm opção para desligar. Em 23/12/2026, o detector de rosto rodou por 4 minutos neste projeto, com imagens sem rosto, e não abriu nenhuma conexão de rede.

## Testes

```
.venv\Scripts\python -m pytest
npm.cmd --prefix site test
```

Os testes usam um rosto inventado e não ligam a câmera. Os da tela podem fazer janelas piscarem por um instante; para rodar sem eles, acrescente `--ignore testes/test_janela.py`.

No GitHub, os mesmos testes rodam a cada envio, menos os da janela antiga.

## Publicar o site

```
npm.cmd --prefix site run publicar
```

Monta a versão final e envia para o ramo `gh-pages`, de onde o GitHub Pages serve o site. Só funciona com tudo guardado no git.

## Créditos

- [MediaPipe](https://github.com/google-ai-edge/mediapipe) e o detector de rosto Face Landmarker, do Google (Apache 2.0).
- Letra [Atkinson Hyperlegible Next](https://www.brailleinstitute.org/freefont/), do Braille Institute (OFL 1.1).

## Licença

O código e os desenhos têm a [licença MIT](LICENSE): pode usar, mudar e distribuir, desde que mantenha o aviso com o nome do autor. Ela não cobre o detector de rosto e a letra, que têm as licenças acima.
