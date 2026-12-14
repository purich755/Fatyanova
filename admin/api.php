<?php
/**
 * API админки. Все запросы — только после входа.
 * Всё, что меняет данные, — только POST с CSRF-токеном в заголовке X-CSRF-Token.
 *
 *   GET  ?action=load       — содержимое сайта, его версия, список встроенных фото
 *   POST ?action=save       — {content, rev}
 *   POST ?action=upload     — multipart: photo
 *   POST ?action=video      — multipart: video
 *   GET  ?action=backups    — резервные копии
 *   POST ?action=restore    — {file, rev}
 *   POST ?action=password   — {current, next}
 */
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

send_security_headers();
header('Content-Type: application/json; charset=utf-8');
start_session();

function out(array $data, int $code = 200): never
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function body_json(): array
{
    $raw = file_get_contents('php://input', false, null, 0, 4 * 1024 * 1024 + 1);
    if ($raw === false || strlen($raw) > 4 * 1024 * 1024) throw new AppError('Слишком большой запрос.', 413);
    $d = json_decode($raw, true);
    if (!is_array($d)) throw new AppError('Данные не получены. Обновите страницу.');
    return $d;
}

function check_rev($rev): void
{
    if ((string) $rev !== file_rev(content_path())) {
        throw new AppError('Сайт уже изменили в другой вкладке или с другого устройства. Обновите страницу, чтобы не затереть те правки.', 409);
    }
}

try {
    // большой файл, превысивший post_max_size, приходит пустым — скажем об этом прямо
    if (($_SERVER['REQUEST_METHOD'] ?? '') === 'POST' && empty($_POST) && empty($_FILES) && (int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > upload_limit(VIDEO_MAX)) {
        throw new AppError('Файл слишком большой для хостинга.', 413);
    }
    if (!is_logged_in()) throw new AppError('Время входа истекло — войдите заново.', 401);
    $action = (string) ($_GET['action'] ?? '');
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if ($method === 'POST' && !csrf_ok($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)) {
        throw new AppError('Страница устарела — обновите её и повторите действие.', 403);
    }

    switch ("$method $action") {
        case 'GET load':
            $p = content_path();
            out(['ok' => true, 'content' => read_json($p), 'rev' => file_rev($p), 'media' => builtin_media(), 'schema' => schema(), 'uploadLimit' => upload_limit(), 'videoLimit' => upload_limit(VIDEO_MAX)]);

        case 'POST save':
            $in = body_json();
            $res = with_lock(function () use ($in) {
                check_rev($in['rev'] ?? '');
                $clean = validate_content($in['content'] ?? null, read_json(content_path()));
                $saved = save_content($clean);
                return ['content' => $saved, 'rev' => file_rev(content_path())];
            });
            out(['ok' => true] + $res);

        case 'POST upload':
            $f = $_FILES['photo'] ?? null;
            if (!is_array($f) || is_array($f['name'] ?? null)) throw new AppError('Выберите фото.');
            out(['ok' => true, 'img' => with_lock(fn() => process_upload($f))]);

        case 'POST video':
            $f = $_FILES['video'] ?? null;
            if (!is_array($f) || is_array($f['name'] ?? null)) throw new AppError('Выберите видео.');
            @set_time_limit(300);
            out(['ok' => true] + with_lock(fn() => process_video_upload($f)));

        case 'GET backups':
            $list = array_map(fn($b) => $b + backup_summary($b['file']), list_backups());
            out(['ok' => true, 'backups' => $list]);

        case 'POST restore':
            $in = body_json();
            $file = (string) ($in['file'] ?? '');
            if (!preg_match(BACKUP_RE, $file) || !is_file(store_dir() . '/' . $file)) throw new AppError('Такой копии нет.', 404);
            $res = with_lock(function () use ($in, $file) {
                check_rev($in['rev'] ?? '');
                $old = read_json(store_dir() . '/' . $file);
                // копию прогоняем через ту же проверку: фото из неё могли уже удалить
                $clean = validate_content($old, read_json(content_path()));
                $saved = save_content($clean);
                return ['content' => $saved, 'rev' => file_rev(content_path())];
            });
            out(['ok' => true] + $res);

        case 'POST password':
            $in = body_json();
            change_password((string) ($in['current'] ?? ''), (string) ($in['next'] ?? ''));
            out(['ok' => true]);

        default:
            throw new AppError('Неизвестное действие.', 404);
    }
} catch (AppError $e) {
    out(['ok' => false, 'error' => $e->getMessage()], $e->http);
} catch (Throwable $e) {
    error_log('[fatyanova-admin] ' . $e);
    out(['ok' => false, 'error' => 'Что-то пошло не так на сервере. На сайте ничего не изменилось. Попробуйте ещё раз или сообщите разработчику.'], 500);
}
