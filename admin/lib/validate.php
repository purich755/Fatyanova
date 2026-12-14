<?php
/**
 * Проверка того, что пришло из админки, перед записью в content/site.json.
 * Сайт доверяет этому файлу, поэтому сюда попадают только известные поля нужного вида.
 * Ошибки — человеческим языком, с указанием, где именно.
 */
declare(strict_types=1);

const TAGS = ['На сцене', 'За кулисами', 'Со звёздами'];
const LIMITS = ['events' => 40, 'gallery' => 300, 'stars' => 40, 'star_events' => 20, 'photos' => 12];

function str_field($v, int $max, string $where, bool $required = false, bool $multiline = false): string
{
    if ($v === null) $v = '';
    if (!is_string($v) && !is_int($v)) throw new AppError("$where: неверное значение.");
    $s = (string) $v;
    // убираем управляющие символы; переносы строк — только там, где они нужны
    $s = preg_replace($multiline ? '/[^\P{C}\n\t]/u' : '/\p{C}/u', '', str_replace("\r\n", "\n", $s)) ?? '';
    $s = trim($multiline ? preg_replace("/\n{3,}/", "\n\n", $s) : preg_replace('/\s+/u', ' ', $s));
    if ($required && $s === '') throw new AppError("$where: заполните это поле.");
    if (mb_strlen($s) > $max) throw new AppError("$where: слишком длинно — до $max знаков, сейчас " . mb_strlen($s) . '.');
    return $s;
}

function slug_id($v, string $prefix): string
{
    return (is_string($v) && preg_match('/^[a-z0-9][a-z0-9-]{0,60}$/', $v)) ? $v : $prefix . '-' . bin2hex(random_bytes(3));
}

/** Фото: id встроенного снимка или загруженный файл из content/uploads/. */
function img_field($v, string $where, bool $nullable = false)
{
    if ($v === null || $v === '') {
        if ($nullable) return null;
        throw new AppError("$where: нет фото.");
    }
    if (is_string($v)) {
        if (!isset(builtin_media()[$v])) throw new AppError("$where: фото не найдено на сайте. Загрузите его заново.");
        return $v;
    }
    if (!is_array($v)) throw new AppError("$where: неверное фото.");
    $file = function ($s) use ($where): string {
        if (!is_string($s) || !preg_match('#^(' . preg_quote(UPLOAD_DIR, '#') . '|media/partners)/[a-z0-9-]+\.(webp|jpg|png)$#', $s) || !is_file(SITE_ROOT . '/' . $s)) {
            throw new AppError("$where: файл фото не найден. Загрузите его заново.");
        }
        return $s;
    };
    $out = [
        'src' => $file($v['src'] ?? null),
        'w' => max(1, min(20000, (int) ($v['w'] ?? 0))),
        'h' => max(1, min(20000, (int) ($v['h'] ?? 0))),
        'alt' => str_field($v['alt'] ?? '', 200, "$where, описание фото"),
    ];
    $set = [];
    foreach ((array) ($v['set'] ?? []) as $pair) {
        if (!is_array($pair) || count($pair) !== 2) continue;
        $set[] = [max(1, min(20000, (int) $pair[0])), $file($pair[1])];
    }
    if ($set) $out['set'] = array_slice($set, 0, 4);
    return $out;
}

function list_field($v, string $key, string $what): array
{
    if (!is_array($v) || !array_is_list($v)) throw new AppError("Список «{$what}» повреждён. Обновите страницу.");
    if (count($v) > LIMITS[$key]) throw new AppError("«{$what}»: не больше " . LIMITS[$key] . '.');
    return $v;
}

function validate_content($in, array $current): array
{
    if (!is_array($in)) throw new AppError('Данные не получены. Обновите страницу.');

    $events = [];
    $seen = [];
    foreach (list_field($in['events'] ?? [], 'events', 'Афиши') as $i => $e) {
        $n = $i + 1;
        $w = "Афиша № $n";
        if (!is_array($e)) throw new AppError("$w повреждена.");
        $date = (string) ($e['date'] ?? '');
        if (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $date, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1])) {
            throw new AppError("$w: укажите дату концерта.");
        }
        $id = slug_id($e['id'] ?? null, 'event');
        if (isset($seen[$id])) $id = slug_id(null, 'event');
        $seen[$id] = true;
        $title = str_field($e['title'] ?? '', 120, "$w, название", true);
        $ev = [
            'id' => $id,
            'date' => $date,
            'title' => $title,
            'city' => str_field($e['city'] ?? '', 60, "$w, город"),
            'venue' => str_field($e['venue'] ?? '', 140, "$w, площадка"),
            'headline' => str_field($e['headline'] ?? '', 240, "$w, подзаголовок"),
            'text' => str_field($e['text'] ?? '', 4000, "$w, описание", false, true),
            'poster' => img_field($e['poster'] ?? null, "$w, афиша", true),
        ];
        if ($ev['headline'] === '') unset($ev['headline']);
        if (($e['details'] ?? '') === 'pobeda') $ev['details'] = 'pobeda';
        $events[] = $ev;
    }
    usort($events, fn($a, $b) => strcmp($a['date'], $b['date']));

    $gallery = [];
    foreach (list_field($in['gallery'] ?? [], 'gallery', 'Галерея') as $i => $g) {
        $w = 'Галерея, кадр № ' . ($i + 1);
        if (!is_array($g)) throw new AppError("$w повреждён.");
        $tag = (string) ($g['tag'] ?? '');
        if (!in_array($tag, TAGS, true)) throw new AppError("$w: выберите раздел.");
        $gallery[] = [
            'img' => img_field($g['img'] ?? null, $w),
            'tag' => $tag,
            'caption' => str_field($g['caption'] ?? '', 200, "$w, подпись"),
        ];
    }

    $stars = [];
    $seen = [];
    foreach (list_field($in['stars'] ?? [], 'stars', 'Звёзды') as $i => $s) {
        $w = 'Звезда № ' . ($i + 1);
        if (!is_array($s)) throw new AppError("$w повреждена.");
        $name = str_field($s['name'] ?? '', 80, "$w, имя", true);
        $w = "«{$name}»";
        $id = slug_id($s['id'] ?? null, 'star');
        if (isset($seen[$id])) $id = slug_id(null, 'star');
        $seen[$id] = true;
        $evs = [];
        foreach (list_field($s['events'] ?? [], 'star_events', "$w — выступления") as $j => $e) {
            $we = "$w, выступление № " . ($j + 1);
            if (!is_array($e)) throw new AppError("$we повреждено.");
            $year = (string) ($e['year'] ?? '');
            if ($year !== '' && !preg_match('/^(19|20)\d{2}$/', $year)) throw new AppError("$we: год — четыре цифры, например 2027.");
            $photos = [];
            foreach (list_field($e['photos'] ?? [], 'photos', "$we — фото") as $k => $p) $photos[] = img_field($p, "$we, фото № " . ($k + 1));
            if (!$photos) throw new AppError("$we: добавьте хотя бы одно фото.");
            $eid = slug_id($e['id'] ?? null, $id);
            if (isset($seen[$eid])) $eid = slug_id(null, $id);
            $seen[$eid] = true;
            $evs[] = [
                'id' => $eid,
                'year' => $year,
                'caption' => str_field($e['caption'] ?? '', 300, "$we, подпись", true),
                'place' => str_field($e['place'] ?? '', 80, "$we, город"),
                'photos' => $photos,
            ];
        }
        if (!$evs) throw new AppError("$w: добавьте хотя бы одно выступление с фото.");
        $stars[] = [
            'id' => $id,
            'name' => $name,
            'title' => str_field($s['title'] ?? '', 120, "$w, звание"),
            'fact' => str_field($s['fact'] ?? '', 300, "$w, пара слов о выступлении", true),
            'events' => $evs,
        ];
    }
    if (!$stars) throw new AppError('Нужна хотя бы одна звезда — иначе блок «Со звёздами» опустеет.');

    $out = ['events' => $events, 'gallery' => $gallery, 'stars' => $stars];
    // всё остальное — по схеме admin/schema.json (те же поля, что видит Анна)
    foreach (schema()['tabs'] as $tab) {
        foreach ($tab['blocks'] as $b) $out[$b['key']] = by_schema($b, $in[$b['key']] ?? null, $b['title']);
    }
    return $out;
}

/* ---------------- проверка по схеме ---------------- */

function schema(): array
{
    static $s = null;
    if ($s === null) {
        $s = json_decode((string) @file_get_contents(ADMIN_DIR . '/schema.json'), true);
        if (!is_array($s) || !isset($s['tabs'])) throw new AppError('Не найден файл admin/schema.json. Сообщите разработчику.', 500);
    }
    return $s;
}

/** Видео: встроенное /media/video/*.mp4 или загруженное /content/uploads/vid-*.mp4|webm|mov + обложка + подпись. */
function video_field($v, string $where): array
{
    if (!is_array($v)) throw new AppError("$where: нет видео.");
    $src = function ($s, bool $builtinOnly = false) use ($where): string {
        $ok = is_string($s) && (preg_match('#^/media/video/[a-z0-9-]+\.mp4$#', $s) || (!$builtinOnly && preg_match('#^/' . preg_quote(UPLOAD_DIR, '#') . '/vid-\d{14}-[0-9a-f]{6}\.(mp4|webm|mov)$#', $s)));
        if (!$ok || !is_file(SITE_ROOT . $s)) throw new AppError("$where: файл видео не найден. Загрузите его заново.");
        return $s;
    };
    $out = [
        'src' => $src($v['src'] ?? null),
        'poster' => img_field($v['poster'] ?? null, "$where, обложка"),
        'label' => str_field($v['label'] ?? '', 200, "$where, подпись", true),
    ];
    // облегчённая версия для телефонов есть только у встроенного видео первого экрана
    if (!empty($v['mobile']) && str_starts_with($out['src'], '/media/')) $out['mobile'] = $src($v['mobile'], true);
    return $out;
}

function by_schema(array $f, $v, string $where)
{
    $label = $f['label'] ?? '';
    $w = $label !== '' ? "$where, $label" : $where;
    $max = (int) ($f['max'] ?? 300);
    $req = !empty($f['required']);
    switch ($f['type']) {
        case 'text':
            return str_field($v, $max, $w, $req);
        case 'area':
        case 'lines':
            return str_field($v, $max, $w, $req, true);
        case 'url':
            $s = str_field($v, $max, $w, $req);
            if ($s !== '' && !preg_match('#^https?://[^\s<>"]+$#i', $s)) throw new AppError("$w: ссылка должна начинаться с https://");
            return $s;
        case 'email':
            $s = str_field($v, $max, $w, $req);
            if ($s !== '' && !filter_var($s, FILTER_VALIDATE_EMAIL)) throw new AppError("$w: проверьте адрес почты.");
            return $s;
        case 'select':
            $keys = array_map(fn($o) => $o[0], $f['options']);
            return in_array($v, $keys, true) ? $v : $keys[0];
        case 'image':
            return img_field($v, $w, !$req);
        case 'video':
            return video_field($v, $w);
        case 'id':
            return slug_id($v, 'item');
        case 'object':
            if (!is_array($v)) $v = [];
            $o = [];
            foreach ($f['fields'] as $sub) $o[$sub['k']] = by_schema($sub, $v[$sub['k']] ?? null, $w);
            return $o;
        case 'list':
            if ($v === null) $v = [];
            if (!is_array($v) || !array_is_list($v)) throw new AppError("$w: список повреждён. Обновите страницу.");
            $n = count($v);
            if (isset($f['max']) && $n > (int) $f['max']) throw new AppError("$w: не больше {$f['max']}.");
            if (isset($f['min']) && $n < (int) $f['min']) throw new AppError("$w: нужен хотя бы " . (int) $f['min'] . ' пункт.');
            $o = [];
            foreach ($v as $i => $item) {
                $wi = "$w, № " . ($i + 1);
                if (($f['of'] ?? '') === 'video') {
                    $o[] = video_field($item, $wi);
                    continue;
                }
                if (!is_array($item)) throw new AppError("$wi повреждён.");
                $row = [];
                foreach ($f['fields'] as $sub) $row[$sub['k']] = by_schema($sub, $item[$sub['k']] ?? null, $wi);
                $o[] = $row;
            }
            return $o;
    }
    throw new AppError("$w: неизвестный тип поля.", 500);
}
