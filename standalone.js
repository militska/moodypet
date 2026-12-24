import {readFileSync, writeFileSync} from 'node:fs'

const read = path => readFileSync('dist/' + path, 'utf8')
const html = read('index.html')
  .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/, (_, path) =>
    '<script type="module">' + read(path).replaceAll('</script', '<\\/script') + '\n</script>')
  .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/, (_, path) => {
    const css = read(path).replace(/url\(\.\/([\w.-]+\.woff2)\)/g, (_, font) =>
      'url(data:font/woff2;base64,' + readFileSync('dist/assets/' + font).toString('base64') + ')')
    return '<style>' + css + '</style>'
  })
if (html.includes('./assets/')) throw Error('Остались внешние файлы в сборке')
writeFileSync('pixipet.html', html)
