<?php
declare(strict_types=1);

namespace Pixipet;

require_once __DIR__ . '/auth.php';

function loginEmailHtml(string $code): string
{
    $minutes = Accounts::CODE_MINUTES;
    $code = htmlspecialchars($code, ENT_QUOTES, 'UTF-8');
    return <<<HTML
<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Код для входа в MoodyPet</title>
</head>
<body style="margin:0;background:#f5f3f7;color:#322a40;font-family:Arial,Helvetica,sans-serif">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0">Одноразовый код действует $minutes минут. Никому его не сообщайте.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f3f7">
    <tr><td align="center" style="padding:36px 12px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border:1px solid #e7e2ec;border-radius:20px">
        <tr><td align="center" style="padding:32px 20px 26px;font-size:21px;font-weight:bold;letter-spacing:-0.6px">
          <span style="color:#e34d70" aria-hidden="true">&#9829;</span>&nbsp; MoodyPet
        </td></tr>
        <tr><td align="center" style="padding:0 24px">
          <h1 style="margin:0 0 12px;font-size:26px;line-height:32px;letter-spacing:-0.6px">Код для входа</h1>
          <p style="margin:0;color:#60596b;font-size:16px;line-height:24px">Введите этот код в окне входа в MoodyPet.</p>
          <div dir="ltr" style="margin:24px 0 16px;padding:20px 0 20px 6px;background:#f2edfc;color:#39295a;border-radius:14px;font:bold 36px/44px 'Courier New',monospace;letter-spacing:6px">$code</div>
          <p style="margin:0 0 26px;font-size:15px;line-height:23px">Код действует <strong>$minutes минут</strong>.<br>Никому его не сообщайте.</p>
        </td></tr>
        <tr><td align="center" style="border-top:1px solid #eeeaf2;padding:22px 24px 26px;color:#70697b;font-size:14px;line-height:21px">
          Если вы не запрашивали код, просто проигнорируйте это письмо.
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>
HTML;
}

function sendCode(string $email, string $code): bool
{
    $site = is_file(__DIR__ . '/site.php') ? require __DIR__ . '/site.php' : [];
    $from = $site['mail_from'] ?? 'no-reply@example.org';
    if (!filter_var($from, FILTER_VALIDATE_EMAIL)) return false;
    $subject = '=?UTF-8?B?' . base64_encode('Код для входа в MoodyPet') . '?=';
    $text = "Ваш код для входа в MoodyPet: $code\r\n\r\n"
        . 'Код действует ' . Accounts::CODE_MINUTES . " минут. Никому его не сообщайте.\r\n"
        . "Если вы не запрашивали код, просто проигнорируйте это письмо.";
    $boundary = 'moodypet_' . bin2hex(random_bytes(16));
    $message = '';
    foreach (['plain' => $text, 'html' => loginEmailHtml($code)] as $type => $content) {
        $message .= "--$boundary\r\nContent-Type: text/$type; charset=UTF-8\r\n"
            . "Content-Transfer-Encoding: base64\r\n\r\n"
            . chunk_split(base64_encode($content));
    }
    $message .= "--$boundary--\r\n";
    return mail($email, $subject, $message, [
        'From' => "MoodyPet <$from>",
        'MIME-Version' => '1.0',
        'Content-Type' => 'multipart/alternative; boundary="' . $boundary . '"',
    ]);
}
