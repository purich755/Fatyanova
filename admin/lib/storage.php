<?php
/**
 * Хранилище: content/site.json, атомарная запись, блокировка, резервные копии.
 */
declare(strict_types=1);

/** Ошибка, текст которой можно показать Анне. */
final class AppError extends RuntimeException
{
    public int $http;
    public function __construct(string $message, int $http = 400)
    {
        parent::__construct($message);
        $this->http = $http;
    }
}

const CONTENT_FILE = 'content/site.json';
const MEDIA_FILE = 'content/media.json';
const BACKUPS_KEEP = 40;
const BACKUP_RE = '/^site-(\d{8})-(\d{6})-[0-9a-f]{4}\.json$/';

function content_path(): string
{
    return SITE_ROOT . '/' . CONTENT_FILE;
}

function read_json(string $path): array
{
    if (!is_file($path)) throw new AppError('Не найден файл ' . basename($path) . '. Сообщите разработчику.', 500);
    $raw = file_get_contents($path);
    if ($raw === false) throw new AppError('Не получилось прочитать ' . basename($path) . '.', 500);
    $data = json_decode($raw, true);
    if (!is_array($data)) throw new AppError('Файл ' . basename($path) . ' повреждён. Верните прошлую версию во вкладке «История».', 500);
    return $data;
}

function json_text(array $data): string
{
    return json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT) . "\n";
}

/** Встроенные фото сайта (собраны при сборке): id → размеры. */
function builtin_media(): array
{
    static $m = null;
    if ($m === null) {
        $p = SITE_ROOT . '/' . MEDIA_FILE;
        $m = is_file($p) ? (json_decode((string) file_get_contents($p), true) ?: []) : [];
    }
    return $m;
}

/** Версия файла — чтобы не затереть свежие данные из старой вкладки. */
function file_rev(string $path): string
{
    return is_file($path) ? sha1_file($path) : '';
}

/** Запись через временный файл и rename: файл никогда не бывает «наполовину записан». */
function atomic_write(string $path, string $content): void
{
    $dir = dirname($path);
    if (!is_dir($dir) || !is_writable($dir)) {
        throw new AppError('Нет прав на запись в папку ' . basename($dir) . '/. Сообщите разработчику — нужно выставить права на запись.', 500);
    }
    $tmp = $dir . '/.' . basename($path) . '.' . bin2hex(random_bytes(4)) . '.tmp';
    $fh = @fopen($tmp, 'wb');
    if (!$fh) throw new AppError('Не получилось создать временный файл в ' . basename($dir) . '/.', 500);
    $ok = fwrite($fh, $content) === strlen($content);
    $ok = fflush($fh) && $ok;
    fclose($fh);
    if (!$ok) {
        @unlink($tmp);
        throw new AppError('Не хватило места или прав, файл не записан. На сайте ничего не изменилось.', 500);
    }
    @chmod($tmp, 0664);
    if (!@rename($tmp, $path)) {
        // Windows не заменяет файл через rename — пробуем по-другому
        if (!@copy($tmp, $path)) {
            @unlink($tmp);
            throw new AppError('Не получилось заменить ' . basename($path) . '. На сайте ничего не изменилось.', 500);
        }
        @unlink($tmp);
    }
}

/** Всё, что меняет файлы, идёт по одному. */
function with_lock(callable $fn)
{
    $fh = @fopen(store_dir() . '/.write.lock', 'c');
    if (!$fh) throw new AppError('Нет прав на запись в папку admin/data. Сообщите разработчику.', 500);
    try {
        if (!flock($fh, LOCK_EX)) throw new AppError('Файлы сейчас заняты, попробуйте ещё раз через минуту.', 503);
        return $fn();
    } finally {
        flock($fh, LOCK_UN);
        fclose($fh);
    }
}

/** Копия текущего site.json в папку резервных копий. */
function backup_content(): ?string
{
    $src = content_path();
    if (!is_file($src)) return null;
    $name = sprintf('site-%s-%s.json', date('Ymd-His'), bin2hex(random_bytes(2)));
    if (!@copy($src, store_dir() . '/' . $name)) {
        throw new AppError('Не получилось сделать резервную копию — сохранение отменено, на сайте ничего не изменилось.', 500);
    }
    foreach (array_slice(list_backups(), BACKUPS_KEEP) as $b) @unlink(store_dir() . '/' . $b['file']);
    return $name;
}

/** Список копий, новые сверху. */
function list_backups(): array
{
    $out = [];
    foreach ((array) @scandir(store_dir()) as $f) {
        if (!is_string($f) || !preg_match(BACKUP_RE, $f, $m)) continue;
        $ts = DateTime::createFromFormat('Ymd His', $m[1] . ' ' . $m[2]);
        $out[] = ['file' => $f, 'time' => $ts ? $ts->getTimestamp() : 0];
    }
    usort($out, fn($a, $b) => $b['time'] <=> $a['time'] ?: strcmp($b['file'], $a['file']));
    return $out;
}

/** Короткая сводка копии для «Истории»: сколько афиш, фото и звёзд. */
function backup_summary(string $file): array
{
    $d = json_decode((string) @file_get_contents(store_dir() . '/' . $file), true) ?: [];
    return [
        'events' => count($d['events'] ?? []),
        'gallery' => count($d['gallery'] ?? []),
        'stars' => count($d['stars'] ?? []),
    ];
}

/** Сохранение: копия → запись → отметка времени. Возвращает новую версию. */
function save_content(array $clean): array
{
    $clean = ['updated' => (new DateTime())->format('Y-m-d\TH:i:s.vP')] + $clean;
    $backup = backup_content();
    try {
        atomic_write(content_path(), json_text($clean));
    } catch (Throwable $e) {
        if ($backup) @copy(store_dir() . '/' . $backup, content_path());
        throw $e;
    }
    gc_uploads();
    return $clean;
}
