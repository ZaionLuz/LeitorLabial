// Envia dist/ para o ramo gh-pages, de onde o GitHub Pages serve o site. Use: npm run publicar
// O MediaPipe e o detector do rosto vão junto, copiados deste computador: ficam fora do ramo principal.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const dist = fileURLToPath(new URL('../dist', import.meta.url))
const git = (args, env) =>
  execFileSync('git', args, { cwd: dist, encoding: 'utf8', env: { ...process.env, ...env } }).trim()

if (!existsSync(join(dist, 'modelo', 'face_landmarker.task'))) {
  throw new Error('Falta o detector do rosto em dist/: rode npm run build.')
}
if (git(['status', '--porcelain'])) throw new Error('Há mudanças sem commit: faça o commit antes de publicar.')

// sem este arquivo, o GitHub passaria o site pelo Jekyll
writeFileSync(join(dist, '.nojekyll'), '')

// monta o commit num índice temporário, sem mexer nos arquivos nem no ramo em que você está
const temporaria = mkdtempSync(join(tmpdir(), 'publicar-'))
const env = {
  GIT_DIR: git(['rev-parse', '--absolute-git-dir']),
  GIT_WORK_TREE: dist,
  GIT_INDEX_FILE: join(temporaria, 'indice'),
}
try {
  git(['-c', 'core.autocrlf=false', 'add', '--all', '--force', '.'], env)
  const arvore = git(['write-tree'], env)
  const existe = git(['ls-remote', 'origin', 'refs/heads/gh-pages']) !== ''
  if (existe) git(['fetch', '--quiet', 'origin', '+refs/heads/gh-pages:refs/remotes/origin/gh-pages'])
  const pai = existe ? ['-p', 'refs/remotes/origin/gh-pages'] : []
  const versao = git(['rev-parse', '--short', 'HEAD'])
  const commit = git(['commit-tree', arvore, ...pai, '-m', `Publica o site a partir de ${versao}`])
  // acima de 1 MB o git envia em pedaços e não repete o envio se o GitHub pede a senha: erro 401
  git(['-c', 'http.postBuffer=104857600', 'push', 'origin', `${commit}:refs/heads/gh-pages`])
  console.log(`Site enviado (versão ${versao}). O GitHub leva cerca de um minuto para atualizar.`)
} finally {
  rmSync(temporaria, { recursive: true, force: true })
}
