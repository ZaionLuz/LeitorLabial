/** As gravações ficam no IndexedDB, que é do navegador e deste endereço: nada sai do aparelho. */
import type { Ficha } from './sessao.ts'
import { montarZip, type Entrada } from './zip.ts'

export interface Guardada extends Ficha {
  /** O nome dentro do arquivo exportado; também identifica a gravação. */
  nome: string
  entrada: Entrada
}

const GAVETA = 'gravacoes'

const resposta = <T>(pedido: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
  })

let aberto: Promise<IDBDatabase> | null = null

function abrir() {
  aberto ??= new Promise<IDBDatabase>((resolve, reject) => {
    const pedido = indexedDB.open('leitor-labial', 1)
    pedido.onupgradeneeded = () => {
      pedido.result.createObjectStore(GAVETA, { keyPath: 'nome' }).createIndex('pessoa', 'pessoa')
    }
    pedido.onsuccess = () => resolve(pedido.result)
    pedido.onerror = () => reject(pedido.error)
  }).catch((erro: unknown) => {
    aberto = null // para tentar de novo depois
    throw erro
  })
  return aberto
}

/** Só dá certo quando tudo foi mesmo escrito, e não quando o pedido foi aceito. */
async function escrever(fazer: (gaveta: IDBObjectStore) => void) {
  const transacao = (await abrir()).transaction(GAVETA, 'readwrite', { durability: 'strict' })
  await new Promise<void>((resolve, reject) => {
    transacao.oncomplete = () => resolve()
    transacao.onabort = () => {
      const cheio = transacao.error?.name === 'QuotaExceededError'
      reject(cheio ? new Error('Não há mais espaço neste aparelho.') : transacao.error)
    }
    fazer(transacao.objectStore(GAVETA))
  })
}

const daPessoa = async (pessoa: string): Promise<Guardada[]> =>
  resposta((await abrir()).transaction(GAVETA).objectStore(GAVETA).index('pessoa').getAll(pessoa))

export const guardar = (gravacao: Guardada) => escrever((gaveta) => gaveta.add(gravacao))

export const apagar = (nome: string) => escrever((gaveta) => gaveta.delete(nome))

export async function listar(pessoa: string): Promise<Ficha[]> {
  return (await daPessoa(pessoa)).map(({ sessao, palavra, quando }) => ({ pessoa, sessao, palavra, quando }))
}

export const apagarPessoa = (pessoa: string) =>
  escrever((gaveta) => {
    const pedido = gaveta.index('pessoa').openKeyCursor(pessoa)
    pedido.onsuccess = () => {
      const cursor = pedido.result
      if (!cursor) return
      gaveta.delete(cursor.primaryKey)
      cursor.continue()
    }
  })

/** Um .zip com todas as gravações da pessoa, nas mesmas pastas que o treino usa. */
export async function exportar(pessoa: string): Promise<Blob> {
  return montarZip((await daPessoa(pessoa)).map((g) => g.entrada))
}

/** Pede ao navegador para não limpar as gravações quando faltar espaço. */
export const pedirParaManter = async () => (await navigator.storage?.persist?.()) ?? false
