<?php
declare(strict_types=1);

namespace Pixipet;

use PDO;
use RuntimeException;

function loadConfig(): array
{
    $file = __DIR__ . '/config.php';
    if (!is_readable($file)) {
        throw new RuntimeException('Не найден конфиг MySQL.');
    }

    return require $file;
}

function hmacKey(array $config): string
{
    $hex = $config['hmac_key'] ?? null;
    if (!is_string($hex) || !preg_match('/^[a-fA-F0-9]{64}$/D', $hex)) {
        throw new RuntimeException('Проверьте hmac_key в config.php. Ожидается 64 шестнадцатеричных символа.');
    }

    return hex2bin($hex);
}

function connectDatabase(?array $config = null): PDO
{
    $config ??= loadConfig();
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
        $config['host'],
        $config['port'],
        $config['database']
    );

    return new PDO($dsn, $config['username'], $config['password'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_TIMEOUT => 5,
    ]);
}
