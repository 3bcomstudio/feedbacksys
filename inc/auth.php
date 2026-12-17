<?php
declare(strict_types=1);

/* ระบบล็อกอินของผู้บังคับบัญชา (session ใช้เฉพาะโฟลเดอร์ /admin) */

function admin_session_start(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    // ผูกคุกกี้กับโฟลเดอร์ /admin/ ที่ใช้งานจริง (รองรับการติดตั้งในโฟลเดอร์ย่อย)
    $adminPath = rtrim(str_replace('\\', '/', dirname((string) ($_SERVER['SCRIPT_NAME'] ?? '/admin/index.php'))), '/') . '/';
    $secure = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || str_starts_with((string) cfg('base_url', ''), 'https://');
    session_name('AFB_ADMIN');
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => $adminPath,
        'secure'   => $secure,
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function current_admin(): ?array
{
    static $cache = false;
    if ($cache !== false) {
        return $cache;
    }
    admin_session_start();
    $cache = null;
    if (!empty($_SESSION['admin_id'])) {
        $st = db()->prepare('SELECT id, username, display_name FROM admins WHERE id = ?');
        $st->execute([(int) $_SESSION['admin_id']]);
        $cache = $st->fetch() ?: null;
    }
    return $cache;
}

function require_admin(): array
{
    $admin = current_admin();
    if (!$admin) {
        header('Location: login.php?next=' . rawurlencode((string) ($_SERVER['REQUEST_URI'] ?? '')));
        exit;
    }
    return $admin;
}

function admin_count(): int
{
    return (int) db()->query('SELECT COUNT(*) FROM admins')->fetchColumn();
}

function csrf_token(): string
{
    admin_session_start();
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf" value="' . e(csrf_token()) . '">';
}

function csrf_check(): void
{
    admin_session_start();
    if (!hash_equals((string) ($_SESSION['csrf'] ?? ''), (string) ($_POST['csrf'] ?? ''))) {
        http_response_code(400);
        header('Content-Type: text/plain; charset=utf-8');
        exit('แบบฟอร์มหมดอายุ กรุณากลับไปรีเฟรชหน้าแล้วลองใหม่');
    }
}

function flash(string $message, string $type = 'ok'): void
{
    admin_session_start();
    $_SESSION['flash'][] = [$type, $message];
}

function take_flash(): array
{
    admin_session_start();
    $f = $_SESSION['flash'] ?? [];
    unset($_SESSION['flash']);
    return $f;
}

function redirect(string $to): void
{
    header('Location: ' . $to);
    exit;
}

/** อนุญาตเฉพาะ path ภายในโฟลเดอร์ admin ของระบบนี้ */
function safe_next(string $next): string
{
    if ($next === '' || !preg_match('#^/[^/\\\\]#', $next) || !str_contains($next, '/admin/')) {
        return 'index.php';
    }
    return $next;
}

function valid_username(string $u): bool
{
    return (bool) preg_match('/^[a-zA-Z0-9._-]{3,40}$/', $u);
}
