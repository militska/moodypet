import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
import { format } from 'prettier'
import style from './.prettierrc.json' with { type: 'json' }

const read = (path) => readFileSync('dist/' + path, 'utf8')
const page = read('index.html')
const script = /<script type="module" crossorigin src="([^"]+)"><\/script>/
const entry = page.match(script)[1]

// Собираем модули в памяти, чтобы автономный HTML работал через file://.
const { output } = await build({
  configFile: false,
  logLevel: 'error',
  build: {
    write: false,
    minify: false,
    rolldownOptions: {
      input: 'dist/' + entry,
      output: { codeSplitting: false },
    },
  },
})
const js = await format(output.find((file) => file.isEntry).code, {
  ...style,
  parser: 'babel',
})

const html = page
  .replace(
    script,
    () =>
      '<script type="module">\n' +
      js.replaceAll('</script', '<\\/script') +
      '</script>',
  )
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, path) => {
    const css = read(path).replace(
      /url\(['"]?\.\/([\w.-]+\.woff2)['"]?\)/g,
      (_, font) =>
        'url(data:font/woff2;base64,' +
        readFileSync('dist/assets/' + font).toString('base64') +
        ')',
    )
    return '<style>\n' + css + '</style>'
  })
if (html.includes('./assets/') || html.includes('.woff2'))
  throw Error('Остались внешние файлы в сборке')
writeFileSync('pixipet.html', html)
