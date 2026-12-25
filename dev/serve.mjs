import { PHP } from '@php-wasm/universal'
import { loadNodeRuntime } from '@php-wasm/node'
import { parseEnv } from 'node:util'
import { existsSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
const php = new PHP(
  await loadNodeRuntime('8.3', {
    emscriptenOptions: { processId: process.pid },
  }),
)
// PHP-WASM не имеет sendmail. Адрес и код передаём только через stdin.
const settings = existsSync('dev/.env.local')
  ? parseEnv(readFileSync('dev/.env.local', 'utf8'))
  : {}
const mailer = process.env.MOODYPET_MAILER || settings.MOODYPET_MAILER
php.onMessage(
  (data) =>
    new Promise((resolve) => {
      if (!mailer) return resolve('failed')
      const child = execFile(mailer, [], { timeout: 12000 }, (error) =>
        resolve(error ? 'failed' : 'sent'),
      )
      child.stdin.on('error', () => resolve('failed'))
      child.stdin.end(data)
    }),
)
for (const dir of ['server', 'dev', 'web']) php.mkdir('/' + dir)
let queue = Promise.resolve()
async function run(req, res, body) {
  for (const file of [
    'server/auth.php',
    'server/mail.php',
    'server/database.php',
    'server/config.php',
    'web/auth.php',
    'dev/router.php',
  ])
    php.writeFile('/' + file, readFileSync(file))
  const result = await php.run({
    scriptPath: '/dev/router.php',
    relativeUri: '/auth.php',
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json',
      cookie: req.headers.cookie || '',
      origin: req.headers.origin,
      'x-moodypet': '1',
    },
    $_SERVER: { REMOTE_ADDR: '127.0.0.1', REQUEST_URI: '/auth.php' },
  })
  for (const name of ['set-cookie', 'content-type', 'cache-control'])
    if (result.headers[name]) res.setHeader(name, result.headers[name])
  res.writeHead(result.httpStatusCode)
  res.end(result.bytes)
}
createServer(async (req, res) => {
  if (
    req.url !== '/auth.php' ||
    req.method !== 'POST' ||
    req.headers['x-moodypet'] !== '1' ||
    !req.headers.origin
  ) {
    res.writeHead(403)
    res.end()
    return
  }
  const parts = []
  let size = 0
  for await (const data of req) {
    size += data.length
    if (size > 16384) {
      res.writeHead(413)
      res.end()
      return
    }
    parts.push(data)
  }
  queue = queue
    .then(() => run(req, res, Buffer.concat(parts)))
    .catch((e) => {
      console.error('PHP request failed')
      res.writeHead(500)
      res.end()
    })
}).listen(8181, '127.0.0.1', () => console.log('PHP 8.3 loopback'))
