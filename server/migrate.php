<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/database.php';
umask(0077);
try {
    $key = Pixipet\hmacKey(Pixipet\loadConfig());
    $legacyFile = __DIR__ . '/auth.key';
    if (file_exists($legacyFile) && !hash_equals($key, file_get_contents($legacyFile))) {
        throw new RuntimeException('Ключ в config.php отличается от прежнего auth.key. Проверьте перенос.');
    }
    $db = Pixipet\connectDatabase();
    $sql = file_get_contents(__DIR__ . '/migrations/001_accounts.sql');
    foreach (explode(';', $sql) as $statement) {
        if (trim($statement) !== '') {
            $db->exec($statement);
        }
    }
    echo "001_accounts OK\n";
    require_once __DIR__.'/migrations/002_pets.php';
    Pixipet\migratePets($db);
    echo "002_pets OK\n";
} catch (Throwable $e) {
    fwrite(STDERR, $e instanceof PDOException ? "Ошибка MySQL: ".$e->getCode()."\n" : $e->getMessage()."\n");
    exit(1);
}
