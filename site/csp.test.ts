import { describe, expect, it } from 'vitest'
import { politicaDeSeguranca } from './csp.ts'

function diretivas(politica: string) {
  return new Map(
    politica.split(';').map((parte) => {
      const [nome, ...valores] = parte.trim().split(/\s+/)
      return [nome, valores]
    }),
  )
}

describe.each([
  ['desenvolvimento', true],
  ['build', false],
])('política de segurança no modo %s', (_nome, dev) => {
  const politica = politicaDeSeguranca(dev)

  it('só permite conexões com o próprio app', () => {
    expect(diretivas(politica).get('connect-src')).toEqual(["'self'"])
    expect(diretivas(politica).get('default-src')).toEqual(["'self'"])
  })

  it('não libera nenhum endereço externo', () => {
    expect(politica).not.toMatch(/https?:|wss?:|\*/)
  })
})

it('não permite script embutido no build', () => {
  expect(diretivas(politicaDeSeguranca(false)).get('script-src')).not.toContain("'unsafe-inline'")
})
