<?php
declare(strict_types=1);

namespace Pixipet;

function sendCode(string $email, string $code): bool
{
    $site = is_file(__DIR__ . '/site.php') ? require __DIR__ . '/site.php' : [];
    $from = $site['mail_from'] ?? 'no-reply@example.org';
    if (!filter_var($from, FILTER_VALIDATE_EMAIL)) return false;
    $subject = '=?UTF-8?B?' . base64_encode('Код входа в MoodyPet') . '?=';
    $message = "Код входа в MoodyPet: $code\r\n\r\n"
        . "Код действует 5 минут. Никому его не сообщай.\r\n"
        . "Если ты не запрашивал код, просто проигнорируй письмо.";
    return mail($email, $subject, chunk_split(base64_encode($message)), [
        'From' => "MoodyPet <$from>",
        'MIME-Version' => '1.0',
        'Content-Type' => 'text/plain; charset=UTF-8',
        'Content-Transfer-Encoding' => 'base64',
    ]);
}
