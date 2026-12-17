<?php
/**
 * POST /api/submit.php  { type, message, elapsed, website }
 * บันทึกเรื่องแบบไม่ระบุตัวตน
 *
 * ไฟล์นี้ตั้งใจ "ไม่" อ่าน IP, User-Agent, คุกกี้ หรือ session ใดๆ
 * และไม่สร้างรหัส/token ใดๆ ที่โยงเรื่องกลับไปหาผู้ส่ง
 */
declare(strict_types=1);

require __DIR__ . '/../inc/bootstrap.php';
require __DIR__ . '/../inc/line.php';
api_bootstrap();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    json_out(['ok' => false, 'error' => 'Method not allowed'], 405);
}

$in = read_json_body();

// กับดักบอท: ช่องซ่อน (honeypot) หรือกรอกเร็วผิดปกติ → ตอบเหมือนสำเร็จ แต่ไม่บันทึก
if (!empty($in['website']) || (int) ($in['elapsed'] ?? 0) < 3) {
    json_out(['ok' => true]);
}

$type     = (string) ($in['type'] ?? '');
$message  = clean_text((string) ($in['message'] ?? ''));

if (!find_option('types', $type)) {
    json_out(['ok' => false, 'error' => 'กรุณาเลือกประเภทเรื่อง'], 422);
}
$min = (int) cfg('limits.message_min', 10);
$max = (int) cfg('limits.message_max', 3000);
$len = mb_strlen($message);
if ($len < $min) {
    json_out(['ok' => false, 'error' => "ข้อความสั้นเกินไป (อย่างน้อย {$min} ตัวอักษร)"], 422);
}
if ($len > $max) {
    json_out(['ok' => false, 'error' => "ข้อความยาวเกินไป (ไม่เกิน {$max} ตัวอักษร)"], 422);
}
if (!rate_limit_ok('submit', (int) cfg('limits.submit_per_hour', 120))) {
    json_out(['ok' => false, 'error' => 'ขณะนี้มีการส่งเรื่องจำนวนมาก กรุณาลองใหม่ในอีกสักครู่'], 429);
}

$pdo  = db();
$hour = current_hour();   // ปัดเป็นต้นชั่วโมง

$pdo->beginTransaction();
$pdo->prepare('INSERT INTO feedback (type, message, status, created_hour) VALUES (?, ?, \'new\', ?)')
    ->execute([$type, $message, $hour]);
$id = (int) $pdo->lastInsertId();
$pdo->prepare('INSERT INTO feedback_events (feedback_id, event, created_at) VALUES (?, \'received\', ?)')
    ->execute([$id, $hour]);
$pdo->commit();

$notify = static function () use ($pdo, $id, $type, $message): void {
    if (cfg('notify.mode', 'instant') !== 'instant') {
        return;   // โหมด batch: ให้ cli/notify_batch.php เป็นผู้ส่ง
    }
    try {
        if (notify_feedback_rows([compact('id', 'type', 'message')])) {
            $pdo->prepare('UPDATE feedback SET notified = 1 WHERE id = ?')->execute([$id]);
        }
    } catch (Throwable $e) {
        error_log('[anon-feedback] notify failed: ' . $e->getMessage());
    }
};

// ตอบผู้ใช้ก่อน แล้วค่อยส่ง LINE (ถ้าเซิร์ฟเวอร์รองรับ) — ผู้ใช้จะไม่ต้องรอ
$payload = ['ok' => true];
if (function_exists('fastcgi_finish_request')) {
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    fastcgi_finish_request();
    $notify();
    exit;
}
$notify();
json_out($payload);
