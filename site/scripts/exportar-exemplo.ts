// Escreve um arquivo exportado com gravações inventadas, para o teste do Python ler.
// Uso: node scripts/exportar-exemplo.ts destino.zip
import { writeFileSync } from 'node:fs'
import { montarGravacao } from '../src/gravacao/arquivo.ts'
import { montarZip } from '../src/gravacao/zip.ts'

const leituras = Array.from({ length: 50 }, (_, i) => ({
  largura: 640,
  altura: 480,
  tempoMs: 1000 + i * 33,
  // o terceiro quadro não tem rosto
  pontos: i === 2 ? null : Float32Array.from({ length: 478 * 3 }, (_, n) => (n + i) / 2048),
  boca: null,
  recorte: i === 2 ? null : new Uint8Array(96 * 96).fill(i),
  avisos: [],
  quadrosPorSegundo: 30,
}))
const quem = { pessoa: 'P07', sessao: 1, mediapipe: { versao: '0.10.21', delegado: 'CPU' } }
const quando = new Date(2026, 11, 24, 9, 5, 7, 42)
const entradas = await Promise.all([
  montarGravacao(quem, { palavra: 'água', instrucao: 'Articule sem som' }, leituras, quando),
  montarGravacao(quem, { palavra: 'nada', instrucao: 'Aperte e solte os lábios' }, leituras, quando),
])
writeFileSync(process.argv[2], new Uint8Array(await montarZip(entradas).arrayBuffer()))
