<?php
/**
 * Фото: проверка по содержимому, поворот по EXIF, пережатие через GD в два размера
 * (WebP, если GD умеет, иначе JPEG). Имя файла даём сами. Пережатие заодно выбрасывает
 * EXIF с геометкой телефона и всё постороннее из файла.
 */
declare(strict_types=1);

const UPLOAD_DIR = 'content/uploads';
const UPLOAD_MAX = 20 * 1024 * 1024;
const UPLOAD_WIDTHS = [800, 1600];
const UPLOAD_QUALITY = 82;

function upload_error_text(int $code): string
{
    return match ($code) {
        UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Фото слишком большое для хостинга. Попробуйте другое или уменьшите его.',
        UPLOAD_ERR_PARTIAL => 'Фото загрузилось не до конца. Попробуйте ещё раз.',
        UPLOAD_ERR_NO_FILE => 'Выберите фото.',
        default => 'Не получилось загрузить фото. Попробуйте ещё раз.',
    };
}

/** Принимает файл из формы, возвращает описание для site.json: {src, w, h, alt, set}. */
function process_upload(array $file): array
{
    if (!extension_loaded('gd')) throw new AppError('На хостинге не включена обработка изображений (GD). Сообщите разработчику.', 500);
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) throw new AppError(upload_error_text((int) ($file['error'] ?? 4)));
    $tmp = $file['tmp_name'] ?? '';
    if (!is_uploaded_file($tmp)) throw new AppError('Не получилось загрузить фото.');
    if (filesize($tmp) > UPLOAD_MAX) throw new AppError('Фото слишком большое — до 20 МБ.');

    // тип — по содержимому файла, на имя и расширение не смотрим
    $info = @getimagesize($tmp);
    $type = $info[2] ?? 0;
    if (!in_array($type, [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) {
        throw new AppError('Этот файл не открывается как фото. Подойдут JPG, PNG или WebP — например, сохраните снимок заново или сделайте скриншот.');
    }
    [$w, $h] = $info;
    if ($w < 200 || $h < 200) throw new AppError('Фото слишком маленькое — нужно хотя бы 200 точек по каждой стороне.');
    if ($w * $h > 60_000_000) throw new AppError('Фото слишком большого размера в пикселях.');
    @ini_set('memory_limit', '512M');

    $img = match ($type) {
        IMAGETYPE_JPEG => @imagecreatefromjpeg($tmp),
        IMAGETYPE_PNG => @imagecreatefrompng($tmp),
        IMAGETYPE_WEBP => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($tmp) : false,
    };
    if (!$img) throw new AppError('Не получилось открыть фото — возможно, файл повреждён.');

    // фото с телефона часто «лежат на боку»: поворачиваем по EXIF
    if ($type === IMAGETYPE_JPEG && function_exists('exif_read_data')) {
        $o = (int) ((@exif_read_data($tmp) ?: [])['Orientation'] ?? 1);
        $rot = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0;
        if ($rot && ($r = imagerotate($img, $rot, 0))) {
            imagedestroy($img);
            $img = $r;
        }
    }
    $w = imagesx($img);
    $h = imagesy($img);

    $dir = SITE_ROOT . '/' . UPLOAD_DIR;
    if (!is_dir($dir) && !@mkdir($dir, 0775, true)) throw new AppError('Нет папки для фото ' . UPLOAD_DIR . '/. Сообщите разработчику.', 500);
    if (!is_writable($dir)) throw new AppError('Нет прав на запись в папку ' . UPLOAD_DIR . '/. Сообщите разработчику.', 500);

    $webp = function_exists('imagewebp');
    $base = sprintf('ph-%s-%s', date('YmdHis'), bin2hex(random_bytes(3)));
    $long = max($w, $h);
    // размеры по длинной стороне; если фото меньше — один размер, как есть
    $targets = array_values(array_unique(array_map(fn($t) => min($t, $long), UPLOAD_WIDTHS)));
    $set = [];
    $written = [];
    try {
        foreach ($targets as $t) {
            $k = $t / $long;
            $nw = (int) max(1, round($w * $k));
            $nh = (int) max(1, round($h * $k));
            $out = imagecreatetruecolor($nw, $nh);
            // прозрачные PNG (логотипы) кладём на белый — сайт светлый
            imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
            imagecopyresampled($out, $img, 0, 0, 0, 0, $nw, $nh, $w, $h);
            $name = $base . '-' . $nw . ($webp ? '.webp' : '.jpg');
            $path = "$dir/$name";
            $ok = $webp ? imagewebp($out, $path, UPLOAD_QUALITY) : imagejpeg($out, $path, UPLOAD_QUALITY);
            imagedestroy($out);
            if (!$ok) throw new AppError('Не получилось сохранить фото.', 500);
            @chmod($path, 0664);
            $written[] = $path;
            $set[] = [$nw, UPLOAD_DIR . '/' . $name];
            $last = [$nw, $nh];
        }
    } catch (Throwable $e) {
        foreach ($written as $p) @unlink($p);
        throw $e;
    } finally {
        imagedestroy($img);
    }
    return ['src' => end($set)[1], 'w' => $last[0], 'h' => $last[1], 'alt' => '', 'set' => $set];
}

/**
 * Удаляем загруженные фото, на которые больше никто не ссылается — ни сайт, ни резервные копии
 * (иначе «Вернуть версию» покажет пустые картинки). Свежие файлы (меньше суток) не трогаем:
 * их могли загрузить, но ещё не сохранить.
 */
function gc_uploads(): int
{
    $dir = SITE_ROOT . '/' . UPLOAD_DIR;
    if (!is_dir($dir)) return 0;
    $refs = (string) @file_get_contents(content_path());
    foreach (list_backups() as $b) $refs .= (string) @file_get_contents(store_dir() . '/' . $b['file']);
    $n = 0;
    foreach ((array) @scandir($dir) as $f) {
        if (!is_string($f) || !preg_match('/^ph-\d{14}-[0-9a-f]{6}-\d+\.(webp|jpg)$/', $f)) continue;
        if (str_contains($refs, UPLOAD_DIR . '/' . $f)) continue;
        if (time() - (int) @filemtime("$dir/$f") < 86400) continue;
        if (@unlink("$dir/$f")) $n++;
    }
    return $n;
}
