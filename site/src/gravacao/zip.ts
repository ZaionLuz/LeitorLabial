/** Um .zip simples: é o formato do arquivo exportado e também o dos .npz, que o NumPy lê. */

export interface Entrada {
  nome: string
  /** Os bytes como ficam no arquivo, comprimidos ou não. */
  bytes: Blob
  comprimido: boolean
  /** Do conteúdo sem compressão. */
  crc: number
  tamanho: number
}

const TABELA = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1
  return n
})

/** A soma que o .zip usa para perceber um arquivo estragado. */
export function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) crc = TABELA[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

export async function comprimir(nome: string, conteudo: Uint8Array<ArrayBuffer>): Promise<Entrada> {
  const fluxo = new Blob([conteudo]).stream().pipeThrough(new CompressionStream('deflate-raw'))
  const bytes = await new Response(fluxo).blob()
  return { nome, bytes, comprimido: true, crc: crc32(conteudo), tamanho: conteudo.length }
}

const NOME_EM_UTF8 = 0x0800
const PRIMEIRO_DE_JANEIRO_DE_1980 = 0x21

export function montarZip(entradas: readonly Entrada[]): Blob {
  const partes: BlobPart[] = []
  const indice: BlobPart[] = []
  let posicao = 0
  let tamanhoDoIndice = 0
  for (const { nome, bytes, comprimido, crc, tamanho } of entradas) {
    const nomeEmBytes = new TextEncoder().encode(nome)
    // os campos que o cabeçalho e o índice têm em comum
    const comuns = (v: DataView, inicio: number) => {
      v.setUint16(inicio, 20, true)
      v.setUint16(inicio + 2, NOME_EM_UTF8, true)
      v.setUint16(inicio + 4, comprimido ? 8 : 0, true)
      v.setUint16(inicio + 8, PRIMEIRO_DE_JANEIRO_DE_1980, true)
      v.setUint32(inicio + 10, crc, true)
      v.setUint32(inicio + 14, bytes.size, true)
      v.setUint32(inicio + 18, tamanho, true)
      v.setUint16(inicio + 22, nomeEmBytes.length, true)
    }
    const cabecalho = new DataView(new ArrayBuffer(30))
    cabecalho.setUint32(0, 0x04034b50, true)
    comuns(cabecalho, 4)
    partes.push(cabecalho.buffer, nomeEmBytes, bytes)

    const linha = new DataView(new ArrayBuffer(46))
    linha.setUint32(0, 0x02014b50, true)
    linha.setUint16(4, 20, true)
    comuns(linha, 6)
    linha.setUint32(42, posicao, true)
    indice.push(linha.buffer, nomeEmBytes)

    posicao += 30 + nomeEmBytes.length + bytes.size
    tamanhoDoIndice += 46 + nomeEmBytes.length
  }
  const fim = new DataView(new ArrayBuffer(22))
  fim.setUint32(0, 0x06054b50, true)
  fim.setUint16(8, entradas.length, true)
  fim.setUint16(10, entradas.length, true)
  fim.setUint32(12, tamanhoDoIndice, true)
  fim.setUint32(16, posicao, true)
  return new Blob([...partes, ...indice, fim.buffer], { type: 'application/zip' })
}
