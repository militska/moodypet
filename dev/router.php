<?php
declare(strict_types=1);

if ($_SERVER['REQUEST_URI'] !== '/auth.php') {
    http_response_code(404);
    exit;
}
define('MOODYPET_LOCAL', true);
define('MOODYPET_TUNNEL_PORT', 13306);
if (function_exists('post_message_to_js')) {
    $deliverCode = static fn(string $email, string $code): bool =>
        post_message_to_js(json_encode([$email, $code], JSON_THROW_ON_ERROR)) === 'sent';
}
require dirname(__DIR__) . '/web/auth.php';
