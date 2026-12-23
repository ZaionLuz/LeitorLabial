/** Transforma uma gravação no .npz que leitorlabial/gravacoes.py já sabe ler. */
import { LADO_DO_RECORTE, TOTAL_DE_PONTOS } from '../boca/pontos.ts'
import type { Leitura } from '../camera/useCamera.ts'
import type { Item } from './roteiro.ts'
import { CLASSES } from './sessao.ts'
import { comprimir, crc32, montarZip, type Entrada } from './zip.ts'

export const CONSENTIMENTO = {
  versao: 2, // a 1 é a da janela em Python
  texto:
    'Concordo em gravar os pontos do meu rosto e imagens da região da minha boca, sem som. ' +
    'Eles ficam só neste navegador até eu exportar o arquivo, e servem para treinar e avaliar este ' +
    'protótipo. Posso apagar tudo quando quiser. Se tenho menos de 18 anos, um responsável autorizou.',
}

export interface Quem {
  pessoa: string
  sessao: number
  mediapipe: { versao: string; delegado: string }
}

type Numeros = Float32Array<ArrayBuffer> | Int32Array<ArrayBuffer> | Uint32Array<ArrayBuffer> | Uint8Array<ArrayBuffer>

/** O formato .npy: um cabeçalho em texto, completado até um múltiplo de 64, e os números. */
function npy(tipo: string, formato: number[], numeros: Numeros) {
  const lista = formato.map((n) => `${n},`).join(' ')
  const texto = `{'descr': '${tipo}', 'fortran_order': False, 'shape': (${lista}), }`
  const tamanho = Math.ceil((10 + texto.length + 1) / 64) * 64
  const bytes = new Uint8Array(tamanho + numeros.byteLength)
  bytes.set([0x93, ...new TextEncoder().encode('NUMPY'), 1, 0])
  new DataView(bytes.buffer).setUint16(8, tamanho - 10, true)
  bytes.set(new TextEncoder().encode(`${texto.padEnd(tamanho - 11)}\n`), 10)
  bytes.set(new Uint8Array(numeros.buffer, numeros.byteOffset, numeros.byteLength), tamanho)
  return bytes
}

const dois = (n: number) => String(n).padStart(2, '0')

/** Na hora do lugar, como o Python: 20261223-101530-123000 e 2026-12-23T10:15:30. */
function datas(quando: Date) {
  const dia = [quando.getFullYear(), dois(quando.getMonth() + 1), dois(quando.getDate())]
  const hora = [quando.getHours(), quando.getMinutes(), quando.getSeconds()].map(dois)
  const fracao = String(quando.getMilliseconds() * 1000).padStart(6, '0')
  return { noNome: `${dia.join('')}-${hora.join('')}-${fracao}`, iso: `${dia.join('-')}T${hora.join(':')}` }
}

export async function montarGravacao(
  { pessoa, sessao, mediapipe }: Quem,
  item: Item,
  leituras: readonly Leitura[],
  quando: Date,
): Promise<Entrada> {
  const { largura, altura, tempoMs: inicio } = leituras[0]
  const { noNome, iso } = datas(quando)
  const quadros = leituras.length
  const porBoca = LADO_DO_RECORTE ** 2
  const pontos = new Float32Array(quadros * TOTAL_DE_PONTOS * 3).fill(NaN) // NaN: quadro sem rosto
  const bocas = new Uint8Array(quadros * porBoca)
  leituras.forEach((leitura, i) => {
    if (leitura.pontos) pontos.set(leitura.pontos, i * TOTAL_DE_PONTOS * 3)
    if (leitura.recorte) bocas.set(leitura.recorte, i * porBoca)
  })
  const dados = JSON.stringify({
    formato: 1,
    consentimento: CONSENTIMENTO.versao,
    pessoa,
    sessao,
    palavra: item.palavra,
    instrucao: item.instrucao,
    data: iso,
    largura,
    altura,
    mediapipe: mediapipe.versao,
    origem: 'site',
    delegado: mediapipe.delegado,
  })
  const letras = Uint32Array.from([...dados].map((letra) => letra.codePointAt(0)!))
  const partes = await Promise.all([
    comprimir('dados.npy', npy(`<U${letras.length}`, [], letras)),
    comprimir('tempos_ms.npy', npy('<i4', [quadros], Int32Array.from(leituras, (l) => l.tempoMs - inicio))),
    comprimir('pontos.npy', npy('<f4', [quadros, TOTAL_DE_PONTOS, 3], pontos)),
    comprimir('bocas.npy', npy('|u1', [quadros, LADO_DO_RECORTE, LADO_DO_RECORTE], bocas)),
  ])
  const npz = montarZip(partes)
  return {
    nome: `${pessoa}/sessao-${sessao}/${CLASSES[item.palavra]}_${noNome}.npz`,
    bytes: npz,
    comprimido: false, // o .npz já é comprimido
    crc: crc32(new Uint8Array(await npz.arrayBuffer())),
    tamanho: npz.size,
  }
}
