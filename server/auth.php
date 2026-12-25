<?php
declare(strict_types=1);

namespace Pixipet;

use PDO;
use PDOStatement;
use RuntimeException;

final class ApiError extends RuntimeException {}

final class Accounts
{
    public const CODE_MINUTES = 10;
    public const LIFETIME = 30 * 86400;

    public function __construct(private PDO $db, private string $key, private array $testLogin = [])
    {
        if (strlen($key) !== 32) {
            throw new RuntimeException('Invalid key');
        }
    }

    public function testing(): bool
    {
        return ($this->testLogin['enabled'] ?? false) === true;
    }

    private function testIdentity(): string
    {
        return $this->digest('identity', strtolower(trim($this->testLogin['email'])), $this->testLogin['phrase']);
    }

    private function query(string $sql, array $args = []): PDOStatement
    {
        $statement = $this->db->prepare($sql);
        $statement->execute($args);
        return $statement;
    }

    private function digest(string $purpose, string ...$parts): string
    {
        return hash_hmac('sha256', json_encode([$purpose, ...$parts], JSON_THROW_ON_ERROR), $this->key);
    }

    private function limit(string $scope, string $value, int $seconds, int $max): void
    {
        $now = time();
        $bucket = $this->digest($scope, $value);
        // Истёкшее окно удаляется до вставки. Обновление счётчика атомарно.
        $this->query('DELETE FROM mp_limits WHERE bucket=? AND expires_at<=?', [$bucket, $now]);
        $this->query('INSERT IGNORE INTO mp_limits (bucket,hits,expires_at) VALUES (?,0,?)',
            [$bucket, $now + $seconds]);
        if (!$this->query('UPDATE mp_limits SET hits=hits+1 WHERE bucket=? AND hits<?',
            [$bucket, $max])->rowCount()) {
            throw new ApiError('Слишком много запросов. Попробуй позже.', 429);
        }
    }

    public function requestCode(array $input, string $ip, callable $deliver): array
    {
        $email = $input['email'] ?? null;
        $phrase = $input['phrase'] ?? null;
        if (!is_string($email) || !is_string($phrase)) {
            throw new ApiError('Проверь данные.', 400);
        }
        $email = strtolower(trim($email));
        if (strlen($email)>254 || !filter_var($email, FILTER_VALIDATE_EMAIL) ||
            !preg_match('/\A[^\s@]+@[^\s@]+\z/', $email) ||
            !trim($phrase) || strlen($phrase)>512) {
            throw new ApiError('Проверь почту и секретную фразу.', 400);
        }

        $this->limit('ip', $ip, 3600, 20);
        $identity = $this->digest('identity', $email, $phrase);
        $test = $this->testing() && $email === strtolower(trim($this->testLogin['email']));
        if ($test) {
            if (!hash_equals($this->testIdentity(), $identity)) {
                throw new ApiError('Проверь тестовую почту и секретную фразу.', 400);
            }
            $code = $this->testLogin['code'];
            if (!is_string($code) || !preg_match('/^[0-9]{4}$/D', $code)) {
                throw new RuntimeException('Invalid test configuration');
            }
        } else {
            $this->limit('mail', $email, 60, 1);
            $this->limit('hour', $email, 3600, 6);
            $this->limit('global', 'mail', 60, 20);
            $code = sprintf('%06d', random_int(0, 999999));
        }
        foreach (['mp_limits','mp_codes','mp_sessions'] as $table) {
            $this->query("DELETE FROM $table WHERE expires_at<=?", [time()]);
        }

        $challenge = bin2hex(random_bytes(16));
        $intent = $test ? 'test' : 'login';
        // В тестовом режиме у каждой вкладки свой запрос, но аккаунт общий.
        $requestIdentity = $identity;
        if ($test) {
            $requestIdentity = $this->digest('test-request', $identity, $challenge);
        } else {
            $this->query('DELETE FROM mp_codes WHERE identity_hash=?', [$identity]);
        }
        $this->query('INSERT INTO mp_codes (challenge,identity_hash,intent,code_hash,attempts,expires_at)
            VALUES (?,?,?,?,5,?)', [$challenge, $requestIdentity, $intent,
            $this->digest('code', $challenge, $code), time() + self::CODE_MINUTES * 60]);

        if (!$test && !$deliver($email, $code)) {
            $this->query('DELETE FROM mp_codes WHERE challenge=?', [$challenge]);
            throw new ApiError('Не удалось отправить письмо. Попробуй через минуту.', 503);
        }
        return ['challenge'=>$challenge, 'testing'=>$test, 'codeMinutes'=>self::CODE_MINUTES];
    }

    public function verify(array $input, string $ip): string
    {
        $challenge = $input['challenge'] ?? '';
        $code = $input['code'] ?? '';
        if (!is_string($challenge) || !preg_match('/^[a-f0-9]{32}$/D', $challenge) ||
            !is_string($code) || !preg_match('/^(?:[0-9]{4}|[0-9]{6})$/D', $code)) {
            throw new ApiError('Проверь код подтверждения.', 400);
        }
        $this->limit('verify', $ip, 300, 40);
        $this->db->beginTransaction();
        try {
            // UPDATE блокирует строку до конца транзакции, в том числе при двух одновременных запросах.
            $used = $this->query('UPDATE mp_codes SET attempts=attempts-1
                WHERE challenge=? AND attempts>0 AND expires_at>?', [$challenge, time()]);
            $row = $this->query('SELECT * FROM mp_codes WHERE challenge=?', [$challenge])->fetch();
            if (!$row || $row['expires_at'] <= time()) {
                $this->db->commit();
                throw new ApiError('Запрос больше не действует. Вернись к вводу почты и начни заново.', 400);
            }
            // Тип подтверждения определяет запись запроса, а не клиент.
            $test = $row['intent'] === 'test' && $this->testing();
            $identity = $test ? $this->testIdentity() : $row['identity_hash'];
            if (!$used->rowCount() ||
                strlen($code) !== ($test ? 4 : 6) ||
                $row['intent'] !== ($test ? 'test' : 'login') ||
                ($test && (!hash_equals($this->digest('test-request', $identity, $challenge), $row['identity_hash']) ||
                    !hash_equals($this->testLogin['code'], $code))) ||
                !hash_equals($row['code_hash'], $this->digest('code', $challenge, $code))) {
                $this->db->commit();
                throw new ApiError('Код неверный или истёк. После пяти ошибок нужен новый код.', 400);
            }
            $this->query('DELETE FROM mp_codes WHERE challenge=?', [$challenge]);
            // При одновременном первом входе обе вкладки должны получить один аккаунт.
            $this->query('INSERT IGNORE INTO mp_users (id,identity_hash) VALUES (?,?)',
                [bin2hex(random_bytes(16)), $identity]);
            $id = $this->query('SELECT id FROM mp_users WHERE identity_hash=?', [$identity])->fetchColumn();
            if (!$id) {
                throw new RuntimeException('Account creation failed');
            }
            $token = bin2hex(random_bytes(32));
            $this->query('INSERT INTO mp_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)',
                [hash('sha256',$token), $id, time()+self::LIFETIME]);
            $this->db->commit();
            return $token;
        } catch (\Throwable $e) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    public function logout(string $token): void
    {
        $this->query('DELETE FROM mp_sessions WHERE token_hash=?', [hash('sha256',$token)]);
    }

    private function owner(string $token): string
    {
        $owner = $this->query('SELECT user_id FROM mp_sessions WHERE token_hash=? AND expires_at>?',
            [hash('sha256',$token),time()])->fetchColumn();
        if (!$owner) throw new ApiError('Войди в аккаунт заново.', 401);
        return $owner;
    }

    public function session(string $token): array
    {
        $user = $this->owner($token);
        $rows = $this->query('SELECT p.*,u.active_pet_id FROM mp_pets p
            JOIN mp_users u ON u.id=p.user_id WHERE p.user_id=? ORDER BY p.slot',[$user]);
        $pets = $records = [];
        $active = 0;
        foreach ($rows as $row) {
            if ($row['id']===$row['active_pet_id']) $active = count($pets);
            $pets[] = readPet($row);
            $records[] = ['id'=>$row['id'],'version'=>(int)$row['version']];
        }
        return ['account'=>$user, 'records'=>$records,
            'pet'=>$pets ? ['active'=>$active,'pets'=>$pets] : null];
    }

    public function rehome(string $token, array $input): array
    {
        $user = $this->owner($token);
        $slot = $input['slot'] ?? null;
        $conflict = new ApiError('Список питомцев изменился. Обнови страницу.', 409);
        if (($input['account'] ?? null) !== $user || !is_int($slot)) throw $conflict;

        $this->db->beginTransaction();
        try {
            // Та же блокировка, что у save. За время переноса слоты не должны измениться.
            $active = $this->query('SELECT active_pet_id FROM mp_users WHERE id=? FOR UPDATE', [$user])->fetchColumn();
            $rows = $this->query('SELECT id,version FROM mp_pets WHERE user_id=? ORDER BY slot', [$user])->fetchAll();
            $pet = $rows[$slot] ?? null;
            if (!$pet || ($input['id'] ?? null) !== $pet['id'] ||
                ($input['version'] ?? null) !== (int)$pet['version']) throw $conflict;

            $this->query('DELETE FROM mp_pets WHERE user_id=? AND id=?', [$user, $pet['id']]);
            // Сдвигаем по одному в свободное место, сохраняя UNIQUE(user_id, slot).
            for ($i = $slot + 1; $i < count($rows); $i++) {
                $this->query('UPDATE mp_pets SET slot=? WHERE user_id=? AND id=?',
                    [$i - 1, $user, $rows[$i]['id']]);
            }
            if ($active === $pet['id']) {
                $next = $rows[$slot + 1]['id'] ?? $rows[$slot - 1]['id'] ?? null;
                $this->query('UPDATE mp_users SET active_pet_id=? WHERE id=?', [$next, $user]);
            }
            $result = $this->session($token);
            $this->db->commit();
            return $result;
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
    }

    public function save(string $token, array $input): array
    {
        $user = $this->owner($token);
        $conflict = new ApiError('Сохранение изменилось. Обнови страницу.', 409);
        if (($input['account']??null)!==$user || !isset($input['changes'])) throw $conflict;
        $changes = $input['changes'];
        $invalid = new ApiError('Проверь список питомцев.',400);
        if (!is_array($changes) || !array_is_list($changes) || count($changes)>12) throw $invalid;

        $this->db->beginTransaction();
        try {
            // Сериализуем добавления в один дом, версии сверяем только у изменённых питомцев.
            $this->query('SELECT id FROM mp_users WHERE id=? FOR UPDATE',[$user])->fetch();
            $rows = $this->query('SELECT id,version,name,species,coat FROM mp_pets
                WHERE user_id=? ORDER BY slot',[$user])->fetchAll();
            $saved = [];
            foreach ($changes as $change) {
                $slot = $change['slot'] ?? null;
                if (!is_int($slot) || $slot<0 || $slot>=12 || isset($saved[$slot])) throw $invalid;
                $pet = validatePet($change['pet']??null);
                $name = $pet['name'];
                $species = $pet['species'] ?? 'cat';
                $coat = $pet['coat'] ?? 'ginger';
                $row = $rows[$slot] ?? null;
                if (!$row) {
                    if ($slot!==count($rows) || isset($change['id']) || ($change['version']??null)!==0) throw $conflict;
                    $id = bin2hex(random_bytes(16));
                    $this->query('INSERT INTO mp_pets (id,user_id,slot,name,species,coat,state_json)
                        VALUES (?,?,?,?,?,?,?)',[$id,$user,$slot,$name,$species,$coat,petState($pet)]);
                    $rows[$slot] = ['id'=>$id];
                    $version = 1;
                } else {
                    $id = $row['id'];
                    if (($change['id']??null)!==$id || ($change['version']??null)!==(int)$row['version']) throw $conflict;
                    if ($name!==$row['name'] || $species!==$row['species'] || $coat!==$row['coat']) {
                        throw new ApiError('Имя, вид и окрас выбираются только при создании.', 409);
                    }
                    $updated = $this->query('UPDATE mp_pets SET state_json=?,version=version+1
                        WHERE id=? AND user_id=? AND version=?',[petState($pet),$id,$user,$row['version']]);
                    if (!$updated->rowCount()) throw $conflict;
                    $version = (int)$row['version']+1;
                }
                $saved[$slot] = compact('slot','id','version');
            }
            if (array_key_exists('active',$input)) {
                $active = $input['active'];
                if (!is_int($active) || !isset($rows[$active])) throw $invalid;
                $this->query('UPDATE mp_users SET active_pet_id=? WHERE id=?',[$rows[$active]['id'],$user]);
            }
            $this->db->commit();
            return ['saved'=>array_values($saved)];
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $error;
        }
    }
}

function petState(array $pet): string
{
    unset($pet['name'],$pet['species'],$pet['coat']);
    return json_encode($pet, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_PRESERVE_ZERO_FRACTION);
}

function readPet(array $row): array
{
    return ['name'=>$row['name'],'species'=>$row['species'],'coat'=>$row['coat']]
        + json_decode($row['state_json'],true,32,JSON_THROW_ON_ERROR);
}

function validatePet(mixed $pet): array
{
    $invalid = new ApiError('Проверь данные питомца.', 400);
    if (!is_array($pet) || !is_string($pet['name'] ?? null) || !trim($pet['name']) ||
        !preg_match('/^.{1,14}$/uD', $pet['name']) || !is_bool($pet['sleeping'] ?? null)) {
        throw $invalid;
    }
    foreach (['born','updated'] as $field) {
        if (!is_int($pet[$field] ?? null) || $pet[$field]<0 || $pet[$field]>9007199254740991) {
            throw $invalid;
        }
    }
    foreach (['food','joy','energy','clean'] as $field) {
        $n = $pet[$field] ?? null;
        if ((!is_float($n) && !is_int($n)) || $n<0 || $n>100) {
            throw $invalid;
        }
    }
    if (array_key_exists('species', $pet) && !in_array($pet['species'], ['cat','dog'], true)) {
        throw $invalid;
    }
    if (isset($pet['coat']) && !in_array($pet['coat'],['ginger','cocoa','smoke','lilac','mint'],true)) {
        throw $invalid;
    }
    foreach (['mode','coat','speed'] as $field) {
        if (isset($pet[$field]) && !is_string($pet[$field])) throw $invalid;
    }
    foreach (['paused','down','strokeDown'] as $field) {
        if (isset($pet[$field]) && !is_bool($pet[$field])) throw $invalid;
    }
    if (isset($pet['traits']) && (!is_array($pet['traits']) || !array_is_list($pet['traits']) ||
        array_filter($pet['traits'], fn($t)=>!is_string($t)))) throw $invalid;
    $allowed = ['name','born','updated','sleeping','food','joy','energy','clean','mode','coat',
        'speed','traits','paused','down','strokeDown','sweetLeft','gamesPlayed','species'];
    return array_intersect_key($pet,array_flip($allowed));
}
