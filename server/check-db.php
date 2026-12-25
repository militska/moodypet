<?php
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require_once __DIR__ . '/database.php';

try {
    $db = Pixipet\connectDatabase();
    if ((int) $db->query('SELECT 1')->fetchColumn() !== 1) {
        throw new RuntimeException();
    }
    echo "MySQL OK\n";
} catch (Throwable $error) {
    fwrite(STDERR, "Ошибка подключения к MySQL. Код: " . $error->getCode() . PHP_EOL);
    exit(1);
}
