import { describe, expect, it } from 'vitest'
import { cameraParou, mensagemDeErro } from './erros.ts'

const erro = (nome: string) => Object.assign(new Error('x'), { name: nome })

describe('mensagemDeErro', () => {
  it.each([
    ['NotAllowedError', /permissão/i],
    ['NotFoundError', /nenhuma câmera/i],
    ['NotReadableError', /outro programa/i],
  ])('explica %s em português', (nome, esperado) => {
    expect(mensagemDeErro(erro(nome))).toMatch(esperado)
  })

  it('mostra o detalhe de um erro desconhecido', () => {
    expect(mensagemDeErro(new Error('falhou o WebAssembly'))).toContain('falhou o WebAssembly')
  })

  it('avisa quando a câmera para no meio do uso', () => {
    expect(mensagemDeErro(cameraParou())).toMatch(/câmera parou/)
  })
})
