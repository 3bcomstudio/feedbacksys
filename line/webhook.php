<?php
/**
 * LINE Webhook — ใช้สำหรับ "ลงทะเบียนผู้บังคับบัญชา" เพื่อรับแจ้งเตือนเท่านั้น
 *
 *   พิมพ์ในแชท OA หรือในกลุ่ม:  ลงทะเบียน <register_code>
 *   ยกเลิก:                    ยกเลิกแจ้งเตือน
 *
 * ข้อความอื่นๆ ทั้งหมด: ไม่บันทึก ไม่ตอบ ไม่ log
 * (ห้ามใช้แชท OA เป็นช่องทางร้องเรียน เพราะแชทผูกกับบัญชี LINE ของผู้ส่ง)
 */
declare(strict_types=1);

require __DIR__ . '/../inc/bootstrap.php';
require __DIR__ . '/../inc/line.php';

$body   = file_get_contents('php://input') ?: '';
$secret = (string) cfg('line.channel_secret', '');
$sig    = $_SERVER['HTTP_X_LINE_SIGNATURE'] ?? '';

if ($secret === '' || !hash_equals(base64_encode(hash_hmac('sha256', $body, $secret, true)), $sig)) {
    http_response_code(400);
    exit('bad signature');
}

$data = json_decode($body, true);
foreach ((array) ($data['events'] ?? []) as $event) {
    try {
        handle_event((array) $event);
    } catch (Throwable $e) {
        error_log('[anon-feedback] webhook: ' . $e->getMessage());
    }
}
http_response_code(200);
echo 'OK';

function handle_event(array $ev): void
{
    $src   = (array) ($ev['source'] ?? []);
    $kind  = (string) ($src['type'] ?? '');
    $reply = (string) ($ev['replyToken'] ?? '');
    $target = match ($kind) {
        'group' => (string) ($src['groupId'] ?? ''),
        'room'  => (string) ($src['roomId'] ?? ''),
        default => (string) ($src['userId'] ?? ''),
    };

    if (($ev['type'] ?? '') === 'join') {
        line_reply($reply, [line_text(
            "สวัสดีครับ 👋 ถ้ากลุ่มนี้เป็นกลุ่มผู้บังคับบัญชาที่ต้องการรับแจ้งเตือน\n" .
            "ให้พิมพ์: ลงทะเบียน <รหัสลงทะเบียน>"
        )]);
        return;
    }

    if (($ev['type'] ?? '') !== 'message' || ($ev['message']['type'] ?? '') !== 'text' || $target === '') {
        return;
    }
    $text = trim((string) $ev['message']['text']);

    // ── ลงทะเบียน ──
    if (preg_match('/^(?:ลงทะเบียน|register)\s+(\S+)$/iu', $text, $m)) {
        $code = (string) cfg('line.register_code', '');
        if ($code === '' || $code === 'CHANGE_ME' || !hash_equals($code, $m[1])) {
            line_reply($reply, [line_text('❌ รหัสลงทะเบียนไม่ถูกต้อง')]);
            return;
        }
        $label = $kind === 'group' ? line_group_name($target) : ($kind === 'user' ? line_profile_name($target) : null);
        db()->prepare(
            'INSERT INTO line_recipients (line_id, kind, label, created_at) VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE label = VALUES(label)'
        )->execute([$target, $kind === '' ? 'user' : $kind, $label, now()]);

        $where = $kind === 'user' ? 'ที่แชทนี้' : 'ในกลุ่มนี้';
        line_reply($reply, [line_text(
            "✅ ลงทะเบียนรับแจ้งเตือนเรียบร้อย\n\n" .
            "เมื่อมีข้อร้องเรียนหรือข้อเสนอแนะใหม่ ระบบจะแจ้ง{$where} โดยไม่ระบุตัวผู้ส่ง\n\n" .
            'พิมพ์ "ยกเลิกแจ้งเตือน" เมื่อต้องการหยุดรับ'
        )]);
        return;
    }

    // ── ยกเลิก ── (ตอบเฉพาะคนที่ลงทะเบียนไว้ เพื่อไม่รบกวนพนักงานทั่วไป)
    if (preg_match('/^(?:ยกเลิกแจ้งเตือน|ยกเลิกการแจ้งเตือน|unregister)$/iu', $text)) {
        $st = db()->prepare('DELETE FROM line_recipients WHERE line_id = ?');
        $st->execute([$target]);
        if ($st->rowCount() > 0) {
            line_reply($reply, [line_text('🔕 ยกเลิกการแจ้งเตือนแล้ว')]);
        }
    }
    // ข้อความอื่นๆ: ไม่ทำอะไรเลย
}
