<?php
/**
 * Админка сайта Анны Фатьяновой — общий старт для всех страниц.
 * Папка admin/ лежит в корне сайта рядом с index.html; содержимое, которое меняет Анна, —
 * в content/site.json (его читает сам сайт), загруженные фото — в content/uploads/.
 */
declare(strict_types=1);

const ADMIN_DIR = __DIR__ . '/..';
define('SITE_ROOT', realpath(__DIR__ . '/../..') ?: dirname(__DIR__, 2));

mb_internal_encoding('UTF-8');
date_default_timezone_set('Asia/Novosibirsk');
ini_set('display_errors', '0');

require_once __DIR__ . '/storage.php';
require_once __DIR__ . '/validate.php';
require_once __DIR__ . '/images.php';
require_once __DIR__ . '/auth.php';

/** Настройки из admin/config.php (его нет в git — см. config.example.php). */
function cfg(?string $key = null, $default = null)
{
    static $cfg = null;
    if ($cfg === null) {
        $file = ADMIN_DIR . '/config.php';
        $cfg = is_file($file) ? (array) (require $file) : [];
    }
    if ($key === null) return $cfg;
    return $cfg[$key] ?? $default;
}

/** Папка для резервных копий и журнала входов. По умолчанию admin/data (закрыта через .htaccess). */
function store_dir(): string
{
    $dir = cfg('store_dir') ?: ADMIN_DIR . '/data';
    if (!is_dir($dir)) @mkdir($dir, 0775, true);
    return rtrim($dir, '/\\');
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');
}

function start_session(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) return;
    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');
    // сессия живёт 12 часов, даже если хостинг по умолчанию чистит их через 24 минуты
    ini_set('session.gc_maxlifetime', (string) SESSION_IDLE_SEC);
    $sess = store_dir() . '/sessions';
    if (is_dir($sess) || @mkdir($sess, 0700, true)) session_save_path($sess);
    session_name('fatyanova_admin');
    // кука — только для папки админки
    $path = rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/admin/index.php')), '/') . '/';
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => $path,
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(32));
    return $_SESSION['csrf'];
}

function csrf_ok(?string $token): bool
{
    return is_string($token) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}

function h(?string $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/** Заголовки, общие для всех ответов админки. */
function send_security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: same-origin');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex, nofollow');
    header("Content-Security-Policy: default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
}

/** Сколько байт можно загрузить одним запросом (ограничение хостинга). */
function upload_limit(int $cap = UPLOAD_MAX): int
{
    $parse = function (string $v): int {
        $v = trim($v);
        if ($v === '') return PHP_INT_MAX;
        $n = (int) $v;
        return match (strtolower(substr($v, -1))) { 'g' => $n << 30, 'm' => $n << 20, 'k' => $n << 10, default => $n };
    };
    return min($parse((string) ini_get('upload_max_filesize')), $parse((string) ini_get('post_max_size')), $cap);
}
