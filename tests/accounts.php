<?php
declare(strict_types=1);

namespace Pixipet;

use PDO;
use PDOStatement;
use RuntimeException;

require_once __DIR__.'/../server/auth.php';
require_once __DIR__.'/../server/mail.php';

// Тест не подключается к почтовому серверу или боевой базе.
function mail(string $to, string $subject, string $body, array $headers): bool
{
    check(preg_match('/^multipart\/alternative; boundary="([^"]+)"$/', $headers['Content-Type'], $match) === 1);
    $parts = explode('--'.$match[1], $body);
    check(count($parts) === 4 && trim($parts[3]) === '--');
    foreach ([1=>'plain', 2=>'html'] as $index=>$type) {
        [$meta, $encoded] = explode("\r\n\r\n", $parts[$index], 2);
        check(str_contains($meta, "Content-Type: text/$type; charset=UTF-8"));
        $content = base64_decode($encoded, true);
        check($content !== false && str_contains($content, '10 минут'));
        if ($type === 'plain') {
            $GLOBALS['letter'] = $content;
            check(preg_match('/[0-9]{6}/', $content, $digits) === 1);
        } else {
            check(str_contains($content, '>'.$digits[0].'</div>'));
        }
    }
    return $to === 'guest@example.org' && str_starts_with($headers['From'], 'MoodyPet <');
}

function check(bool $ok): void
{
    if (!$ok) throw new RuntimeException('Проверка не прошла');
}

function rejects(int $status, callable $action): void
{
    try {
        $action();
    } catch (ApiError $e) {
        check($e->getCode()===$status);
        return;
    }
    throw new RuntimeException('Ожидалась ошибка '.$status);
}

$db = new class('sqlite::memory:') extends PDO {
    public function prepare(string $query, array $options = []): PDOStatement|false
    {
        return parent::prepare(str_replace(['INSERT IGNORE',' FOR UPDATE'], ['INSERT OR IGNORE',''], $query), $options);
    }
};
$db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$sql = file_get_contents(__DIR__.'/../server/migrations/001_accounts.sql');
$sql = preg_replace('/,\s*INDEX mp_\w+ \(expires_at\)/', '', $sql);
$db->exec(str_replace([' ENGINE=InnoDB DEFAULT CHARSET=ascii',' CHARACTER SET utf8mb4'], '', $sql));
require_once __DIR__.'/../server/migrations/002_pets.php';
$db->exec('ALTER TABLE mp_users ADD active_pet_id CHAR(32)');
$sql=file_get_contents(__DIR__.'/../server/migrations/002_pets.sql');
$sql=str_replace([' ENGINE=InnoDB DEFAULT CHARSET=ascii',' CHARACTER SET utf8mb4',' ON UPDATE CURRENT_TIMESTAMP'],'',$sql);
$db->exec($sql);
$db->exec("INSERT INTO mp_users (id,identity_hash) VALUES ('old','hash'),('older','hash2')");
$cat=['name'=>'Персик','born'=>1,'updated'=>2,'sleeping'=>false,'food'=>80,'energy'=>99,
    'joy'=>10,'clean'=>91,'species'=>'cat','coat'=>'ginger'];
$dog=array_replace($cat,['name'=>'Бублик','species'=>'dog','coat'=>'mint','paused'=>true]);
$old=[['user_id'=>'old','version'=>10,'state_json'=>json_encode(['pets'=>[$cat,$dog],'active'=>1])],
      ['user_id'=>'older','version'=>3,'state_json'=>json_encode($cat)]];
copyPets($db,$old);
copyPets($db,$old);
check($db->query('SELECT COUNT(*) FROM mp_pets_next')->fetchColumn()===3);
$db->exec("DELETE FROM mp_pets_next; DELETE FROM mp_users; ALTER TABLE mp_pets RENAME TO mp_pets_legacy; ALTER TABLE mp_pets_next RENAME TO mp_pets");
echo "Migration OK\n";
function payload(array $session, int $slot, array $pet): array {
    return ['account'=>$session['account'],'active'=>$slot,'changes'=>[
        ['slot'=>$slot,'pet'=>$pet]+($session['records'][$slot]??['version'=>0])
    ]];
}
$service = new Accounts($db, random_bytes(32));
$ip = '127.0.0.1';
$input = ['email'=>'Guest@example.org','phrase'=>'кошка'];
$send = function () use ($db,$service,$ip,&$input) {
    $db->exec('DELETE FROM mp_limits');
    $request=$service->requestCode($input,$ip,'Pixipet\\sendCode');
    check(preg_match('/[0-9]{6}/',$GLOBALS['letter'],$match)===1);
    return $request+['code'=>$match[0]];
};
$login=$send();
rejects(429, fn()=>$service->requestCode($input,$ip,'Pixipet\\sendCode'));
$bad=$login;
$bad['code']=$login['code']==='000000'?'111111':'000000';
for ($i=0;$i<5;$i++) rejects(400, fn()=>$service->verify($bad,$ip));
rejects(400, fn()=>$service->verify($login,$ip));
$login=$send();
$db->exec('UPDATE mp_codes SET expires_at=0');
rejects(400, fn()=>$service->verify($login,$ip));
$login=$send();
check((int)$db->query('SELECT COUNT(*) FROM mp_users')->fetchColumn()===0);
$token=$service->verify($login,$ip);
rejects(400, fn()=>$service->verify($login,$ip));
$save=payload($service->session($token),0,$cat);
check($service->save($token,$save)['saved'][0]['version']===1);
rejects(409,fn()=>$service->save($token,$save));
$service->logout($token);
rejects(401,fn()=>$service->session($token));
$token=$service->verify($send(),$ip);
$state=$service->session($token);
check($state['pet']['pets'][0]==$cat);
check((int)$db->query('SELECT COUNT(*) FROM mp_users')->fetchColumn()===1);
$updated=payload($state,0,array_replace($cat,['joy'=>20]));
check($service->save($token,$updated)['saved'][0]['version']===2);
$input['phrase']='другая';
$second=$service->verify($send(),$ip);
check($service->session($second)['pet']===null);
rejects(409,fn()=>$service->save($second,$save));
echo "Accounts OK\n";

require_once __DIR__.'/../server/database.php';
$legacy = random_bytes(32);
$config = ['hmac_key'=>bin2hex($legacy)];
check(hmacKey($config)===$legacy);
check(hmacKey($config)===hmacKey($config));
foreach (['', 'bad', str_repeat('x',64)] as $invalid) {
    try {
        hmacKey(['hmac_key'=>$invalid]);
    } catch (RuntimeException $e) {
        continue;
    }
    throw new RuntimeException('Invalid HMAC key accepted');
}
echo "Config OK\n";

$testKey = random_bytes(32);
$testLogin = ['enabled'=>true,'email'=>'test@test.test','phrase'=>'test','code'=>'1234'];
$testService = new Accounts($db, $testKey, $testLogin);
$neverMail = function () { throw new RuntimeException('Unexpected email'); };
$credentials = ['email'=>'test@test.test','phrase'=>'test'];
$request = fn($fields)=>$testService->requestCode($fields,$ip,$neverMail);

rejects(400,fn()=>$request(['email'=>'test@test.test','phrase'=>'wrong']));
$userCount = fn() => (int)$db->query('SELECT COUNT(*) FROM mp_users')->fetchColumn();
$before = $userCount();
$attempt=$request($credentials);
check(!isset($attempt['code']) && !isset($attempt['testCode']) && $attempt['testing']);
rejects(400,fn()=>$testService->verify($attempt+['code'=>'0000'],$ip));
$disabled = new Accounts($db, $testKey);
rejects(400,fn()=>$disabled->verify($attempt+['code'=>'1234'],$ip));
check($userCount() === $before);
$first=$testService->verify($attempt+['code'=>'1234'],$ip);
rejects(400,fn()=>$testService->verify($attempt+['code'=>'1234'],$ip));
check($userCount() === $before + 1);
$account=$testService->session($first);
$testService->save($first, payload($account,0,$cat));
$testService->logout($first);
$next=$testService->verify($request($credentials)+['code'=>'1234'],$ip);
check($testService->session($next)['pet']['pets'][0]==$cat);
echo "Test login OK\n";

// Вход во второй вкладке не должен отзывать запрос первой.
$tabOne = $request($credentials);
$tabTwo = $request($credentials);
foreach ([$tabTwo, $tabOne] as $tab) {
    $session = $testService->verify($tab + ['code'=>'1234'], $ip);
    check($testService->session($session)['account'] === $account['account']);
}
check($userCount() === $before + 1);
echo "Parallel login OK\n";

$home=$testService->session($next);
$testService->save($next,payload($home,1,$dog));
$restored=$testService->session($next);
check($restored['pet']==['active'=>1,'pets'=>[$cat,$dog]]);
foreach (['name'=>'Рекс','species'=>'cat','coat'=>'smoke'] as $field=>$value) {
    rejects(409,fn()=>$testService->save($next,payload($restored,1,array_replace($dog,[$field=>$value]))));
}
rejects(400,fn()=>$testService->save($next,payload($restored,12,$dog)));
rejects(400,fn()=>$testService->save($next,payload($restored,1,['species'=>'bad']+$dog)));
$updateCat=payload($restored,0,['joy'=>67]+$cat);
$updateDog=payload($restored,1,['joy'=>42]+$dog);
$testService->save($next,$updateCat);
$testService->save($next,$updateDog);
rejects(409,fn()=>$testService->save($next,$updateCat));
$latest=$testService->session($next);
check(array_column($latest['pet']['pets'],'joy')===[67,42]);
$testService->save($next,['account'=>$latest['account'],'changes'=>[],'active'=>0]);
check($testService->session($next)['records']===$latest['records']);
$batch=payload($latest,0,$cat);
$batch['changes'][]=$updateDog['changes'][0];
rejects(409,fn()=>$testService->save($next,$batch));
check($testService->session($next)['records']===$latest['records']);
echo "Multi-pet save OK\n";

$db->exec('DELETE FROM mp_limits');
unset($GLOBALS['letter']);
$debug = $request(['email'=>' TEST@test.test ', 'phrase'=>'test']);
check(!isset($GLOBALS['letter']));
$real = $testService->requestCode(['email'=>'guest@example.org','phrase'=>'test','testing'=>true],$ip,'Pixipet\sendCode');
check(!$real['testing'] && preg_match('/[0-9]{6}/',$GLOBALS['letter'],$match)===1);
rejects(400,fn()=>$testService->verify(['testing'=>true,'code'=>'1234']+$real,$ip));
rejects(400,fn()=>$testService->verify($debug+['code'=>$match[0]],$ip));
$realToken = $testService->verify($real+['code'=>$match[0]],$ip);
$debugToken = $testService->verify($debug+['code'=>'1234'],$ip);
check($testService->session($realToken)['account'] !== $testService->session($debugToken)['account']);
echo "Mixed login OK\n";

$house = $testService->session($debugToken);
$give = ['account'=>$house['account'], 'slot'=>0] + $house['records'][0];
rejects(409, fn()=>$testService->rehome($realToken,$give));
rejects(409, fn()=>$testService->rehome($debugToken,['version'=>0]+$give));
rejects(409, fn()=>$testService->rehome($debugToken,['slot'=>1]+$give));
check($testService->session($debugToken)===$house);
$one=$testService->rehome($debugToken,$give);
check($one['records']===[$house['records'][1]]);
check($one['pet']===['active'=>0,'pets'=>[$house['pet']['pets'][1]]]);
rejects(409, fn()=>$testService->rehome($debugToken,$give));
$testService->save($debugToken,payload($one,0,$dog));
$one=$testService->session($debugToken);
$empty=$testService->rehome($debugToken,['account'=>$one['account'],'slot'=>0]+$one['records'][0]);
check($empty['pet']===null && $empty['records']===[]);
$testService->save($debugToken,payload($empty,0,$cat));
check($testService->session($debugToken)['pet']['pets'][0]==$cat);
echo "Rehome OK\n";

// Управляем временем только внутри тестового пространства имён.
function time(): int
{
    return $GLOBALS['clock'] ?? \time();
}

$GLOBALS['clock'] = \time();
$valid = $send();
check($valid['codeMinutes'] === 10);
$GLOBALS['clock'] += 599;
$service->logout($service->verify($valid, $ip));
$expired = $send();
$GLOBALS['clock'] += 600;
rejects(400, fn()=>$service->verify($expired, $ip));
unset($GLOBALS['clock']);
echo "Email and 10-minute expiry OK\n";
