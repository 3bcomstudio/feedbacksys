<?php
declare(strict_types=1);

require_once __DIR__ . '/../inc/bootstrap.php';
require_once __DIR__ . '/../inc/auth.php';

const ADMIN_ICONS = [
    'shield' => '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    'inbox'  => '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.5 5.1 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.5-6.9A2 2 0 0 0 16.8 4H7.2a2 2 0 0 0-1.7 1.1z"/>',
    'gear'   => '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    'logout' => '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    'lock'   => '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    'back'   => '<path d="m15 18-6-6 6-6"/>',
    'search' => '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.2-4.2"/>',
    'note'   => '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    'bell'   => '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    'user'   => '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    'trash'  => '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
    'check'  => '<path d="M20 6 9 17l-5-5"/>',
    'alert'  => '<path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17.2v.1"/>',
    // ประเภทเรื่อง (ตรงกับ assets/app.js)
    'megaphone' => '<path d="M3 10.5v3a1 1 0 0 0 1 1h2.5L12 19V5L6.5 9.5H4a1 1 0 0 0-1 1z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>',
    'bulb'      => '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7V16h6v-.1c0-.6.3-1.2.8-1.6A6.5 6.5 0 0 0 12 2.5z"/>',
    'heart'     => '<path d="M20.4 5.1a5.2 5.2 0 0 0-7.4 0L12 6.2l-1-1.1a5.2 5.2 0 1 0-7.4 7.4L12 21l8.4-8.5a5.2 5.2 0 0 0 0-7.4z"/>',
    'chat'      => '<path d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.5-5.4A8.5 8.5 0 1 1 21 12z"/>',
];

function icon(string $name): string
{
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        . (ADMIN_ICONS[$name] ?? ADMIN_ICONS['chat']) . '</svg>';
}

function admin_header(string $title, ?array $admin = null, string $active = ''): void
{
    security_headers();
    header('Cache-Control: no-store, private');
    $app = e(cfg('app_name', 'กล่องรับฟัง'));
    $flash = take_flash();
    ?>
<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="#2B3018">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%232B3018'/%3E%3Cpath d='M16 6.5 9 9.3v5.2c0 4.3 2.9 7.9 7 9 4.1-1.1 7-4.7 7-9V9.3z' fill='none' stroke='%23fff' stroke-width='2.2' stroke-linejoin='round'/%3E%3Cpath d='m12.8 15.2 2.2 2.2 4.2-4.2' fill='none' stroke='%23fff' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
  <title><?= e($title) ?> · <?= $app ?></title>
  <link rel="stylesheet" href="../assets/fonts.css">
  <link rel="stylesheet" href="../assets/tokens.css">
  <link rel="stylesheet" href="../assets/admin.css">
</head>
<body class="admin">
  <header class="a-top">
    <a class="a-brand" href="index.php">
      <span class="a-mark"><?= icon('shield') ?></span>
      <span class="a-brand-tx"><b><?= $app ?></b><small>สำหรับผู้บังคับบัญชา</small></span>
    </a>
    <?php if ($admin): ?>
      <nav class="a-nav" aria-label="เมนู">
        <a href="index.php" class="<?= $active === 'list' ? 'on' : '' ?>"><?= icon('inbox') ?><span>เรื่องทั้งหมด</span></a>
        <a href="settings.php" class="<?= $active === 'settings' ? 'on' : '' ?>"><?= icon('gear') ?><span>ตั้งค่า</span></a>
        <a href="logout.php" title="ออกจากระบบ"><?= icon('logout') ?><span class="sr-only">ออกจากระบบ</span></a>
      </nav>
    <?php endif; ?>
  </header>
  <main class="a-main">
    <?php foreach ($flash as [$type, $msg]): ?>
      <div class="flash flash-<?= e($type) ?>" role="status"><?= icon($type === 'ok' ? 'check' : 'alert') ?><span><?= e($msg) ?></span></div>
    <?php endforeach; ?>
<?php
}

function admin_footer(): void
{
    ?>
  </main>
  <footer class="a-foot"><?= icon('lock') ?> ระบบนี้ไม่เก็บข้อมูลตัวตนของผู้ส่ง — ไม่มีใครตรวจสอบย้อนกลับได้ รวมถึงผู้ดูแลระบบ</footer>
</body>
</html>
<?php
}

function status_pill(string $status): string
{
    return '<span class="status st-' . e($status) . '">' . e(STATUS_LABELS[$status] ?? $status) . '</span>';
}

function type_badge(string $type): string
{
    return '<span class="badge">' . icon(type_icon($type)) . e(type_label($type)) . '</span>';
}

