<?php
declare(strict_types=1);

namespace Pixipet;

use PDO;
use RuntimeException;

require_once dirname(__DIR__).'/auth.php';

function migratePets(PDO $db): void
{
    if ($db->query("SHOW COLUMNS FROM mp_pets LIKE 'id'")->fetch()) return;
    if ($db->query("SHOW TABLES LIKE 'mp_pets_legacy'")->fetch()) {
        throw new RuntimeException('Архив уже существует. Проверьте схему.');
    }
    if (!$db->query("SHOW COLUMNS FROM mp_users LIKE 'active_pet_id'")->fetch()) {
        $db->exec('ALTER TABLE mp_users ADD active_pet_id CHAR(32) NULL');
    }
    $db->exec(file_get_contents(__DIR__.'/002_pets.sql'));
    $db->beginTransaction();
    try {
        $old = $db->query('SELECT * FROM mp_pets FOR UPDATE')->fetchAll();
        copyPets($db, $old);
        $db->commit();
    } catch (\Throwable $error) {
        if ($db->inTransaction()) $db->rollBack();
        throw $error;
    }
    $db->exec('RENAME TABLE mp_pets TO mp_pets_legacy, mp_pets_next TO mp_pets');
}

function copyPets(PDO $db, array $old): void
{
    $insert = $db->prepare('INSERT INTO mp_pets_next
        (id,user_id,slot,name,species,coat,state_json,version) VALUES (?,?,?,?,?,?,?,?)');
    $activate = $db->prepare('UPDATE mp_users SET active_pet_id=? WHERE id=?');
    $check = $db->prepare('SELECT p.*,u.active_pet_id FROM mp_pets_next p
        JOIN mp_users u ON u.id=p.user_id WHERE p.user_id=? ORDER BY p.slot');
    $total = 0;
    foreach ($old as $row) {
        $home = json_decode($row['state_json'], true, 32, JSON_THROW_ON_ERROR);
        $pets = $home['pets'] ?? [$home];
        $active = $home['active'] ?? 0;
        if (!array_is_list($pets) || !is_int($active) || !isset($pets[$active])) {
            throw new RuntimeException('Неверный список питомцев.');
        }
        $check->execute([$row['user_id']]);
        if (!$check->fetchAll()) {
            foreach ($pets as $slot => $pet) {
                $id = bin2hex(random_bytes(16));
                $insert->execute([$id,$row['user_id'],$slot,$pet['name'],$pet['species']??'cat',
                    $pet['coat']??'ginger', petState($pet),$row['version']]);
                if ($slot===$active) $activate->execute([$id,$row['user_id']]);
            }
        }
        $check->execute([$row['user_id']]);
        $rows = $check->fetchAll();
        if (count($pets)!==count($rows)) throw new RuntimeException('Не совпало число питомцев.');
        foreach ($rows as $i=>$item) {
            $expected = $pets[$i] + ['species'=>'cat','coat'=>'ginger'];
            if ((int)$item['slot']!==$i || (int)$item['version']!==(int)$row['version'] ||
                ($item['active_pet_id']===$item['id'])!==($i===$active) || readPet($item)!=$expected) {
                throw new RuntimeException('Не совпали данные при переносе питомцев.');
            }
        }
        $total += count($rows);
    }
    if ((int)$db->query('SELECT COUNT(*) FROM mp_pets_next')->fetchColumn()!==$total) {
        throw new RuntimeException('Проверьте промежуточную таблицу.');
    }
}
