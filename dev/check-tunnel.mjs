import { PHP } from '@php-wasm/universal'
import { loadNodeRuntime } from '@php-wasm/node'
import { readFileSync } from 'node:fs'

const php = new PHP(
  await loadNodeRuntime('8.3', {
    emscriptenOptions: { processId: process.pid },
  }),
)
for (const name of ['database.php', 'config.php']) {
  php.writeFile('/' + name, readFileSync('server/' + name))
}
const result = await php.run({
  code: `<?php
ini_set('display_errors','0');
require '/database.php';
try {
    $config = Pixipet\\loadConfig();
    $config['host'] = '127.0.0.1';
    $config['port'] = 13306;
    $db = Pixipet\\connectDatabase($config);
    $db->query('SELECT p.id, p.version, u.active_pet_id FROM mp_pets p JOIN mp_users u ON u.id=p.user_id LIMIT 0');
    echo 'OK';
} catch (Throwable $error) {
    echo 'ERROR';
}`,
})
if (result.text !== 'OK') {
  console.error('Не удалось проверить подключение к MySQL и схему игры.')
  process.exit(1)
}
console.log(
  '127.0.0.1:13306 → MySQL. Подключение и схема игры проверены.',
)
process.exit(0)
