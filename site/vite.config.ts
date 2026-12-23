import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { politicaDeSeguranca } from './csp.ts'

const politicaNoHtml: Plugin = {
  name: 'politica-de-seguranca',
  transformIndexHtml(_html, contexto) {
    return [
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: politicaDeSeguranca(Boolean(contexto.server)),
        },
        injectTo: 'head-prepend',
      },
    ]
  },
}

// As gravações ficam presas ao endereço: se a porta mudasse, elas "sumiriam".
const servidor = { port: 5180, strictPort: true }

export default defineConfig({
  base: './',
  plugins: [react(), politicaNoHtml],
  server: servidor,
  preview: servidor,
  // sem isto, o Vite recarrega a página quando a câmera é ligada
  optimizeDeps: { include: ['@mediapipe/tasks-vision'] },
})
