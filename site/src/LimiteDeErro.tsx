import { Component, type ReactNode } from 'react'

/** Se uma tela quebrar, mostra o que fazer em vez de uma página vazia. O React só oferece isto em classe. */
export default class LimiteDeErro extends Component<{ children: ReactNode }, { quebrou: boolean }> {
  state = { quebrou: false }

  static getDerivedStateFromError() {
    return { quebrou: true }
  }

  render() {
    if (!this.state.quebrou) return this.props.children
    return (
      <main className="quebrou" role="alert">
        <h1>O site parou.</h1>
        <p>A câmera foi desligada. O que já foi gravado continua guardado. Recarregue para continuar.</p>
        <button type="button" className="principal" onClick={() => location.reload()}>
          Recarregar
        </button>
      </main>
    )
  }
}
