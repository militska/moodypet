<?php
declare(strict_types=1);

use Pixipet\Accounts;
use Pixipet\ApiError;

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

// Локальный запуск возможен только из отдельной точки входа разработчика.
define('LOCAL_RUN', defined('MOODYPET_LOCAL'));
const SESSION_COOKIE = LOCAL_RUN ? 'moodypet_local_mysql' : '__Host-moodypet';

function respond(array $body, int $status = 200): never
{
    http_response_code($status);
    echo json_encode($body, JSON_THROW_ON_ERROR);
    exit;
}

function setSession(string $token): void
{
    setcookie(SESSION_COOKIE, $token, [
        'expires' => $token === '' ? 1 : time() + Accounts::LIFETIME,
        'path' => '/', 'secure' => !LOCAL_RUN, 'httponly' => true, 'samesite' => 'Lax',
    ]);
}

try {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $private = dirname(__DIR__) . (LOCAL_RUN ? '/server' : '/moodypet-private');
    $site = LOCAL_RUN ? [] : require $private . '/site.php';
    $allowed = LOCAL_RUN
        ? preg_match('~^http://(127\.0\.0\.1|localhost|\[::1\]):[0-9]+$~D', $origin)
        : str_starts_with($origin, 'https://') && $origin === ($site['origin'] ?? null);
    if ($_SERVER['REQUEST_METHOD']!=='POST' ||
        !$allowed ||
        ($_SERVER['HTTP_X_MOODYPET'] ?? '')!=='1' ||
        ($_SERVER['CONTENT_TYPE'] ?? '')!=='application/json') {
        respond(['error'=>'Запрос отклонён.'], 403);
    }
    $data = file_get_contents('php://input', false, null, 0, 16385);
    if (strlen($data)>16384) respond(['error'=>'Слишком большой запрос.'], 413);
    $input = json_decode($data, true, 32);
    if (!is_array($input)) respond(['error'=>'Проверь запрос.'], 400);
    $action = $input['action'] ?? '';
    $token = $_COOKIE[SESSION_COOKIE] ?? '';


    require_once $private . '/database.php';
    require_once $private . '/auth.php';
    require_once $private . '/mail.php';
    $config = Pixipet\loadConfig();
    $testLogin = $config['test_login'] ?? [];
    if ($action==='status' && !$token) {
        respond(['account'=>null, 'testing'=>($testLogin['enabled'] ?? false) === true]);
    }
    if (LOCAL_RUN) {
        // Только локальный SSH-туннель. На хостинге остаётся адрес из конфига.
        $config['host'] = '127.0.0.1';
        $config['port'] = MOODYPET_TUNNEL_PORT;
    }
    try {
        $db = Pixipet\connectDatabase($config);
    } catch (PDOException $e) {
        if (LOCAL_RUN) {
            respond(['error'=>'Нет подключения к MySQL. Проверь SSH-туннель и настройки базы.'], 503);
        }
        throw $e;
    }
    $service = new Accounts($db, Pixipet\hmacKey($config), $testLogin);
    $ip = $_SERVER['REMOTE_ADDR'];
    switch ($action) {
        case 'request':
            respond($service->requestCode($input, $ip, $deliverCode ?? 'Pixipet\\sendCode'));
        case 'verify':
            $newToken = $service->verify($input, $ip);
            if ($token) $service->logout($token);
            setSession($newToken);
            respond($service->session($newToken));
        case 'status':
            respond($service->session($token));
        case 'save':
            respond($service->save($token, $input));
        case 'rehome':
            respond($service->rehome($token, $input));
        case 'logout':
            $service->logout($token);
            setSession('');
            respond(['account'=>null]);
        default:
            respond(['error'=>'Неизвестная операция.'], 400);
    }
} catch (ApiError $e) {
    if ($e->getCode()===401) setSession('');
    respond(['error'=>$e->getMessage()], $e->getCode());
} catch (Throwable $e) {
    respond(['error'=>'Сервис временно недоступен.'], 503);
}
