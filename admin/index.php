<?php
/** Оболочка админки. Само содержимое строит assets/admin.js. */
declare(strict_types=1);
require __DIR__ . '/lib/bootstrap.php';

send_security_headers();
start_session();
if (!is_logged_in()) {
    header('Location: login.php');
    exit;
}
$v = (string) @filemtime(__DIR__ . '/assets/admin.js') . (string) @filemtime(__DIR__ . '/assets/admin.css');
?><!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow">
<meta name="csrf" content="<?= h(csrf_token()) ?>">
<title>Админка — сайт Анны Фатьяновой</title>
<link rel="icon" href="../icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="assets/admin.css?v=<?= h($v) ?>">
</head>
<body>
<header class="top">
  <a class="top__logo" href="./" aria-label="Админка — в начало"><span class="top__dot" aria-hidden="true"></span>Админка</a>
  <nav class="tabs" id="tabs" aria-label="Разделы">
    <button class="tab" type="button" data-tab="events">Афиши</button>
    <button class="tab" type="button" data-tab="gallery">Галерея</button>
    <button class="tab" type="button" data-tab="stars">Со звёздами</button>
    <button class="tab" type="button" data-tab="history">История</button>
  </nav>
  <div class="top__right">
    <a class="btn btn--ghost btn--sm" href="../" target="_blank" rel="noopener">Открыть сайт ↗</a>
    <button class="btn btn--ghost btn--sm" type="button" data-tab="password">Пароль</button>
    <form method="post" action="login.php" class="top__out">
      <input type="hidden" name="csrf" value="<?= h(csrf_token()) ?>">
      <input type="hidden" name="action" value="logout">
      <button class="btn btn--ghost btn--sm" type="submit" id="logoutBtn">Выйти</button>
    </form>
  </div>
</header>

<main class="page" id="page" aria-live="polite">
  <p class="loading">Загружаем данные…</p>
</main>

<div class="savebar" id="savebar" hidden>
  <p class="savebar__text" id="savebarText">Есть несохранённые изменения</p>
  <button class="btn btn--ghost" type="button" id="discardBtn">Отменить</button>
  <button class="btn btn--main" type="button" id="saveBtn">Сохранить и опубликовать</button>
</div>

<div class="toast" id="toast" role="status" hidden></div>

<div class="modal" id="modal" hidden>
  <div class="modal__box" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <h2 class="modal__title" id="modalTitle"></h2>
    <div class="modal__text" id="modalText"></div>
    <div class="modal__btns">
      <button class="btn btn--ghost" type="button" id="modalNo">Отмена</button>
      <button class="btn btn--main" type="button" id="modalYes">Да</button>
    </div>
  </div>
</div>

<input type="file" id="filePick" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/*" hidden>
<script src="assets/admin.js?v=<?= h($v) ?>"></script>
</body>
</html>
