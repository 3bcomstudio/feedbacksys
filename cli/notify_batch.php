<?php
/**
 * ส่งแจ้งเตือนเรื่องที่ยังไม่ได้แจ้ง (รันจาก cron / Task Scheduler เท่านั้น)
 *
 *  - โหมด batch  : ตัวส่งหลัก แนะนำทุก 30–60 นาที
 *  - โหมด instant: ใช้ส่งซ้ำเรื่องที่แจ้งไม่สำเร็จ (เฉพาะเรื่องก่อนชั่วโมงปัจจุบัน)
 *
 *  Linux  : 0,30 * * * * php /path/to/anon-feedback/cli/notify_batch.php
 *  Windows: C:\xampp\php\php.exe C:\xampp\htdocs\anon-feedback\cli\notify_batch.php
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require __DIR__ . '/../inc/bootstrap.php';
require __DIR__ . '/../inc/line.php';

$sql = 'SELECT id, type, message FROM feedback WHERE notified = 0';
$args = [];
if (cfg('notify.mode', 'instant') === 'instant') {
    $sql .= ' AND created_hour < ?';
    $args[] = current_hour();
}
$st = db()->prepare($sql . ' ORDER BY id LIMIT 50');
$st->execute($args);
$rows = $st->fetchAll();

if (!$rows) {
    echo "ไม่มีเรื่องค้างแจ้งเตือน\n";
    exit(0);
}

if (notify_feedback_rows($rows)) {
    $ids = implode(',', array_map('intval', array_column($rows, 'id')));
    db()->exec("UPDATE feedback SET notified = 1 WHERE id IN ({$ids})");
    echo 'แจ้งเตือนแล้ว ' . count($rows) . " รายการ\n";
    exit(0);
}

fwrite(STDERR, "ส่งแจ้งเตือนไม่สำเร็จ — ตรวจสอบ token / ผู้รับ ใน error log\n");
exit(1);
