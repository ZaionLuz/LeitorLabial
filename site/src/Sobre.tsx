import Boca from './boca/Boca.tsx'
import { FORMAS, pontosDaForma, type NomeDaForma } from './boca/formas.ts'

const EXEMPLO = pontosDaForma(FORMAS.e)
/** "ajuda", em quatro momentos. */
const MOMENTOS: NomeDaForma[] = ['a', 'u', 'e', 'a']

/** O caminho da imagem até o exemplo e o que o projeto ainda não faz. */
export default function Sobre() {
  return (
    <>
      <section className="caminho" id="como-funciona" aria-labelledby="titulo-caminho">
        <h2 id="titulo-caminho">Da câmera ao movimento</h2>
        <ol>
          <li>
            <div className="quadro">
              <Boca pontos={EXEMPLO} />
            </div>
            <h3>A câmera vê a boca</h3>
            <p>Só a imagem, nunca o som. Cada quadro é analisado na hora, no seu aparelho.</p>
          </li>
          <li>
            <div className="quadro">
              <Boca pontos={EXEMPLO} mostrar="tudo" />
            </div>
            <h3>O detector marca 40 pontos</h3>
            <p>O MediaPipe, do Google, acha o contorno de fora e o de dentro dos lábios.</p>
          </li>
          <li>
            <div className="quadro">
              <Boca pontos={EXEMPLO} mostrar="pontos" />
            </div>
            <h3>A cabeça sai da conta</h3>
            <p>
              Tudo é medido a partir do nariz e da distância entre os olhos. Chegar perto ou inclinar a
              cabeça não muda a boca.
            </p>
          </li>
          <li>
            <div className="quadro momentos">
              {MOMENTOS.map((nome, i) => (
                <Boca key={i} pontos={pontosDaForma(FORMAS[nome])} />
              ))}
            </div>
            <h3>O movimento vira um exemplo</h3>
            <p>Uma palavra é a boca mudando no tempo. É com muitos exemplos assim que o modelo aprende.</p>
          </li>
        </ol>
      </section>

      <section className="limites" id="limites" aria-labelledby="titulo-limites">
        <h2 id="titulo-limites">O que ainda falta</h2>
        <div>
          <h3>Saber quanto ele acerta</h3>
          <p>
            O site aprende cinco palavras com os seus exemplos e só abre a leitura se acertar pelo menos 60%
            neles. Já funcionou no uso de uma pessoa; ainda falta medir com mais gente, e em outra sessão.
          </p>
        </div>
        <div>
          <h3>Conversa livre</h3>
          <p>
            Não é o objetivo. Será uma lista fechada de palavras e frases curtas, escolhidas para pedir ajuda
            e dizer o que se sente.
          </p>
        </div>
        <div>
          <h3>Palavras iguais nos lábios</h3>
          <p>
            “Pato”, “bato” e “mato” têm quase o mesmo movimento, porque P, B e M fecham a boca do mesmo jeito.
            Só pela imagem, não dá para separar.
          </p>
        </div>
      </section>
    </>
  )
}
