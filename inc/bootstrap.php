<?php
declare(strict_types=1);

/*
 * ─────────────────────────────────────────────────────────────
 *  กฎความเป็นส่วนตัวของโค้ดชุดนี้ (สำคัญ)
 *  - ฝั่งผู้ส่ง ห้ามอ่านหรือบันทึก REMOTE_ADDR, X-Forwarded-For,
 *    User-Agent, Referer หรือข้อมูลใดๆ ที่ใช้ระบุตัวบุคคลได้
 *  - หน้าเว็บ/API ฝั่งผู้ส่ง ห้ามเปิด session และห้ามตั้งคุกกี้
 *  - เวลาส่งเก็บแบบปัดเป็นต้นชั่วโมงเท่านั้น
 *  - ไม่มีรหัสติดตามหรือข้อมูลใดๆ ที่โยงเรื่องกลับไปหาผู้ส่ง
 * ─────────────────────────────────────────────────────────────
 */

if (!is_file(__DIR__ . '/config.php')) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    exit("ยังไม่ได้ตั้งค่าระบบ: คัดลอก inc/config.sample.php เป็น inc/config.php แล้วแก้ไขค่า\n");
}

$GLOBALS['APP_CONFIG'] = require __DIR__ . '/config.php';

date_default_timezone_set((string) cfg('timezone', 'Asia/Bangkok'));
mb_internal_encoding('UTF-8');
ini_set('display_errors', '0');
ini_set('log_errors', '1');

const STATUS_LABELS = [
    'new'         => 'ใหม่',
    'in_progress' => 'กำลังดำเนินการ',
    'resolved'    => 'ดำเนินการเรียบร้อย',
];

const EVENT_LABELS = [
    'received'    => 'ได้รับเรื่องแล้ว',
    'in_progress' => 'เริ่มดำเนินการ',
    'resolved'    => 'ดำเนินการเรียบร้อย',
    'noted'       => 'บันทึกการดำเนินการ',
    'reopened'    => 'เปิดเรื่องอีกครั้ง',
];

/** อ่านค่า config แบบ dot path เช่น cfg('line.channel_secret') */
function cfg(string $path, $default = null)
{
    $node = $GLOBALS['APP_CONFIG'];
    foreach (explode('.', $path) as $key) {
        if (!is_array($node) || !array_key_exists($key, $node)) {
            return $default;
        }
        $node = $node[$key];
    }
    return $node;
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $d = cfg('db');
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
            $d['host'],
            (int) ($d['port'] ?? 3306),
            $d['name']
        );
        $pdo = new PDO($dsn, $d['user'], $d['pass'], [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]);
        $pdo->exec("SET time_zone = '" . date('P') . "'");
    }
    return $pdo;
}

function now(): string
{
    return date('Y-m-d H:i:s');
}

function current_hour(): string
{
    return date('Y-m-d H:00:00');
}

function base_url(string $path = ''): string
{
    return rtrim((string) cfg('base_url', ''), '/') . $path;
}

function e($value): string
{
    return htmlspecialchars((string) $value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function security_headers(): void
{
    header('X-Content-Type-Options: nosniff');
    header('Referrer-Policy: no-referrer');
    header('X-Frame-Options: DENY');
    header('Permissions-Policy: geolocation=(), camera=(), microphone=(), interest-cohort=()');
}

function json_out(array $data, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** ใช้ใน API: ถ้าเกิด error ให้ตอบ JSON สุภาพ และ log เฉพาะข้อความ error (ไม่ log ข้อมูลคำขอ) */
function api_bootstrap(): void
{
    security_headers();
    set_exception_handler(static function (Throwable $e): void {
        error_log('[anon-feedback] ' . get_class($e) . ': ' . $e->getMessage());
        json_out(['ok' => false, 'error' => 'ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง'], 500);
    });
}

function read_json_body(int $maxBytes = 65536): array
{
    $raw = file_get_contents('php://input', false, null, 0, $maxBytes + 1);
    if ($raw === false || strlen($raw) > $maxBytes) {
        json_out(['ok' => false, 'error' => 'ข้อมูลมีขนาดใหญ่เกินไป'], 413);
    }
    $data = json_decode($raw, true);
    if (!is_array($data)) {
        json_out(['ok' => false, 'error' => 'รูปแบบข้อมูลไม่ถูกต้อง'], 400);
    }
    return $data;
}

/* ───────────── ข้อความ / ตัวเลือก ───────────── */

function clean_text(string $s): string
{
    if (!mb_check_encoding($s, 'UTF-8')) {
        return '';
    }
    $s = str_replace(["\r\n", "\r"], "\n", $s);
    $s = (string) preg_replace('/[^\P{Cc}\n\t]/u', '', $s);   // ตัด control chars ยกเว้น \n \t
    $s = (string) preg_replace("/\n{4,}/", "\n\n\n", $s);
    return trim($s);
}

function preview_text(string $s, ?int $chars = null): string
{
    $chars = $chars ?? (int) cfg('notify.preview_chars', 120);
    $s = trim((string) preg_replace('/\s+/u', ' ', $s));
    return mb_strlen($s) > $chars ? rtrim(mb_substr($s, 0, $chars)) . '…' : $s;
}

function find_option(string $list, string $key): ?array
{
    foreach ((array) cfg($list, []) as $opt) {
        if (($opt['key'] ?? null) === $key) {
            return $opt;
        }
    }
    return null;
}

function type_label(string $key): string
{
    return find_option('types', $key)['label'] ?? $key;
}

function type_tone(string $key): string
{
    return find_option('types', $key)['tone'] ?? 'olive';
}

function type_icon(string $key): string
{
    return find_option('types', $key)['icon'] ?? 'chat';
}

/* ───────────── วันที่ภาษาไทย ───────────── */

function thai_date(?string $dt, bool $withTime = true): string
{
    if (!$dt) {
        return '-';
    }
    static $m = ['', 'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
    $t = strtotime($dt);
    $s = date('j', $t) . ' ' . $m[(int) date('n', $t)] . ' ' . ((int) date('Y', $t) + 543);
    return $withTime ? $s . ' ' . date('H:i', $t) . ' น.' : $s;
}

function thai_hour_range(string $dt): string
{
    $t = strtotime($dt);
    return thai_date($dt, false) . ' · ช่วง ' . date('H:00', $t) . '–' . date('H:00', $t + 3600) . ' น.';
}

/* ───────────── จำกัดอัตรา (ไม่ใช้ IP) ───────────── */

/** นับรวมทั้งระบบเป็นรายชั่วโมง — ไม่ผูกกับผู้ใช้คนใด และละเอียดไม่เกินเวลาที่เก็บในตาราง feedback */
function rate_limit_ok(string $bucket, int $limitPerHour): bool
{
    $pdo = db();
    $hour = current_hour();
    $pdo->prepare(
        'INSERT INTO rate_buckets (bucket, hour_at, hits) VALUES (?, ?, 1)
         ON DUPLICATE KEY UPDATE hits = hits + 1'
    )->execute([$bucket, $hour]);
    $st = $pdo->prepare('SELECT hits FROM rate_buckets WHERE bucket = ? AND hour_at = ?');
    $st->execute([$bucket, $hour]);
    $hits = (int) $st->fetchColumn();

    if (random_int(1, 50) === 1) {
        $pdo->prepare('DELETE FROM rate_buckets WHERE hour_at < ?')
            ->execute([date('Y-m-d H:00:00', time() - 86400)]);
    }
    return $hits <= $limitPerHour;
}
