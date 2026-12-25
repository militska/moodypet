<?php
declare(strict_types=1);

// На виртуальном хостинге PHP обращается к MySQL через localhost.
return [
    'host' => 'localhost',
    'port' => 3306,
    'database' => 'database_name',
    'username' => 'database_name',
    'password' => '',
    // 32 случайных байта в виде 64 шестнадцатеричных символов.
    'hmac_key' => '',
    // Включать только для тестирования. Только тестовый адрес входит без письма.
    'test_login' => [
        'enabled' => false,
        'email' => 'test@test.test',
        'phrase' => 'test',
        'code' => '1234',
    ],
];
