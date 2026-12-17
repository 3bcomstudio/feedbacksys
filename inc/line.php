<?php
declare(strict_types=1);

/*
 * LINE Messaging API helpers
 * ใช้ "แจ้งเตือนผู้บังคับบัญชา" เท่านั้น — ผู้ส่งเรื่องไม่เคยถูกเชื่อมกับ LINE
 * (LINE Notify ปิดบริการแล้ว จึงใช้ Messaging API push/multicast แทน)
 */

// สีหัวแจ้งเตือน (ธีมทหารม้า) — รองรับชื่อโทนเดิมด้วย
const TONE_COLORS = [
    'oxblood' => '#7E2A1E',
    'brass'   => '#85661A',
    'olive'   => '#4B5320',
    'slate'   => '#3E5A6B',
    'hq'      => '#2B3018',
    'coral'   => '#7E2A1E',
    'amber'   => '#85661A',
    'violet'  => '#3E5A6B',
    'teal'    => '#4B5320',
    'blue'    => '#3E5A6B',
];

function line_request(string $method, string $path, ?array $body = null): array
{
    $token = (string) cfg('line.channel_access_token', '');
    if ($token === '') {
        error_log('[anon-feedback] LINE channel_access_token ยังไม่ได้ตั้งค่า');
        return ['status' => 0, 'body' => null];
    }
    $ch = curl_init(rtrim((string) cfg('line.api_base', 'https://api.line.me'), '/') . $path);
    $headers = ['Authorization: Bearer ' . $token];
    if ($body !== null) {
        $headers[] = 'Content-Type: application/json';
        curl_setopt($ch, CURLOPT_POSTFIELDS, json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $method,
        CURLOPT_HTTPHEADER     => $headers,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT        => 10,
    ]);
    $resp = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    if ($resp === false || $status >= 400) {
        error_log("[anon-feedback] LINE API {$path} -> HTTP {$status} " . curl_error($ch) . ' ' . (is_string($resp) ? $resp : ''));
    }
    return ['status' => $status, 'body' => is_string($resp) ? json_decode($resp, true) : null];
}

function line_text(string $text): array
{
    return ['type' => 'text', 'text' => $text];
}

function line_reply(string $replyToken, array $messages): void
{
    if ($replyToken !== '') {
        line_request('POST', '/v2/bot/message/reply', ['replyToken' => $replyToken, 'messages' => $messages]);
    }
}

function line_profile_name(string $userId): ?string
{
    $r = line_request('GET', '/v2/bot/profile/' . rawurlencode($userId));
    return $r['status'] === 200 ? ($r['body']['displayName'] ?? null) : null;
}

function line_group_name(string $groupId): ?string
{
    $r = line_request('GET', '/v2/bot/group/' . rawurlencode($groupId) . '/summary');
    return $r['status'] === 200 ? ($r['body']['groupName'] ?? null) : null;
}

/** รายชื่อผู้รับแจ้งเตือนทั้งหมด (จาก config + ที่ลงทะเบียนผ่าน LINE) */
function line_recipients(): array
{
    $ids = [];
    foreach ((array) cfg('line.static_recipients', []) as $id) {
        if (is_string($id) && $id !== '') {
            $ids[] = $id;
        }
    }
    foreach (db()->query('SELECT line_id FROM line_recipients') as $r) {
        $ids[] = $r['line_id'];
    }
    return array_values(array_unique($ids));
}

/** ส่งถึงผู้รับทุกคน — คืน true ถ้าส่งสำเร็จอย่างน้อย 1 ปลายทาง (กันแจ้งซ้ำตอน retry) */
function line_send_to_all(array $messages): bool
{
    $ids = line_recipients();
    if (!$ids) {
        error_log('[anon-feedback] ยังไม่มีผู้รับแจ้งเตือน LINE');
        return false;
    }
    $users  = array_values(array_filter($ids, static fn ($i) => $i[0] === 'U'));
    $others = array_values(array_filter($ids, static fn ($i) => $i[0] !== 'U'));
    $anyOk = false;

    foreach (array_chunk($users, 500) as $chunk) {
        $r = count($chunk) === 1
            ? line_request('POST', '/v2/bot/message/push', ['to' => $chunk[0], 'messages' => $messages])
            : line_request('POST', '/v2/bot/message/multicast', ['to' => $chunk, 'messages' => $messages]);
        $anyOk = $anyOk || $r['status'] === 200;
    }
    foreach ($others as $groupId) {
        $r = line_request('POST', '/v2/bot/message/push', ['to' => $groupId, 'messages' => $messages]);
        $anyOk = $anyOk || $r['status'] === 200;
    }
    return $anyOk;
}

/* ───────────── Flex Messages ───────────── */

function flex_header(string $title, string $color): array
{
    return [
        'type' => 'box', 'layout' => 'vertical', 'backgroundColor' => $color, 'paddingAll' => '16px',
        'contents' => [
            ['type' => 'text', 'text' => (string) cfg('app_name'), 'size' => 'xs', 'color' => '#EDEAD9CC'],
            ['type' => 'text', 'text' => $title, 'size' => 'lg', 'weight' => 'bold', 'color' => '#FFFFFF', 'wrap' => true],
        ],
    ];
}

function flex_anon_line(): array
{
    return [
        'type' => 'box', 'layout' => 'baseline', 'spacing' => 'sm', 'margin' => 'lg',
        'contents' => [
            ['type' => 'text', 'text' => 'ผู้ส่ง', 'size' => 'xs', 'color' => '#8A8F8D', 'flex' => 0],
            ['type' => 'text', 'text' => 'ไม่ระบุตัวตน · ระบบไม่เก็บข้อมูลผู้ส่ง', 'size' => 'xs', 'color' => '#5B6461', 'wrap' => true],
        ],
    ];
}

/** แจ้งเตือน 1 เรื่อง */
function flex_new_feedback(array $row): array
{
    $type  = find_option('types', $row['type']) ?? ['label' => $row['type'], 'noun' => $row['type'], 'tone' => 'olive'];
    $color = TONE_COLORS[$type['tone'] ?? 'olive'] ?? TONE_COLORS['olive'];
    $title = 'มี' . ($type['noun'] ?? $type['label']) . 'ใหม่';

    $body = [];
    if (cfg('notify.include_preview', true)) {
        $body[] = [
            'type' => 'box', 'layout' => 'vertical', 'paddingAll' => '12px',
            'backgroundColor' => '#F1EEE2', 'cornerRadius' => '6px',
            'contents' => [
                ['type' => 'text', 'text' => preview_text($row['message']), 'size' => 'sm', 'wrap' => true, 'color' => '#3C4744', 'maxLines' => 6],
            ],
        ];
    } else {
        $body[] = ['type' => 'text', 'text' => 'แตะปุ่มด้านล่างเพื่อเปิดอ่านรายละเอียด', 'size' => 'sm', 'wrap' => true, 'color' => '#5B5F50'];
    }
    $body[] = flex_anon_line();

    return [
        'type' => 'flex',
        'altText' => $title . ' (ไม่ระบุตัวตน)',
        'contents' => [
            'type' => 'bubble',
            'header' => flex_header($title, $color),
            'body' => ['type' => 'box', 'layout' => 'vertical', 'paddingAll' => '16px', 'contents' => $body],
            'footer' => [
                'type' => 'box', 'layout' => 'vertical', 'paddingAll' => '12px',
                'contents' => [[
                    'type' => 'button', 'style' => 'primary', 'color' => $color, 'height' => 'sm',
                    'action' => ['type' => 'uri', 'label' => 'เปิดอ่านรายละเอียด', 'uri' => base_url('/admin/view.php?id=' . (int) $row['id'])],
                ]],
            ],
        ],
    ];
}

/** แจ้งเตือนแบบรวมหลายเรื่อง (โหมด batch) */
function flex_digest(array $rows): array
{
    $n = count($rows);
    $lines = [];
    foreach (array_slice($rows, 0, 6) as $r) {
        $type = find_option('types', $r['type']) ?? ['label' => $r['type']];
        $lines[] = [
            'type' => 'box', 'layout' => 'horizontal', 'spacing' => 'md', 'margin' => 'md',
            'contents' => [
                ['type' => 'box', 'layout' => 'vertical', 'width' => '8px', 'height' => '8px', 'cornerRadius' => '4px',
                 'offsetTop' => '8px', 'flex' => 0, 'backgroundColor' => '#3C4744', 'contents' => []],
                ['type' => 'text', 'text' => $type['label'] . (cfg('notify.include_preview', true) ? ' · ' . preview_text($r['message'], 40) : ''), 'size' => 'sm', 'wrap' => true, 'color' => '#18221F'],
            ],
        ];
    }
    if ($n > 6) {
        $lines[] = ['type' => 'text', 'text' => 'และอีก ' . ($n - 6) . ' รายการ', 'size' => 'sm', 'color' => '#8A8F8D', 'margin' => 'md'];
    }
    $lines[] = flex_anon_line();
    $title = "มีเรื่องใหม่ {$n} รายการ";

    return [
        'type' => 'flex',
        'altText' => $title . ' (ไม่ระบุตัวตน)',
        'contents' => [
            'type' => 'bubble',
            'header' => flex_header($title, TONE_COLORS['hq']),
            'body' => ['type' => 'box', 'layout' => 'vertical', 'paddingAll' => '16px', 'contents' => $lines],
            'footer' => [
                'type' => 'box', 'layout' => 'vertical', 'paddingAll' => '12px',
                'contents' => [[
                    'type' => 'button', 'style' => 'primary', 'color' => TONE_COLORS['olive'], 'height' => 'sm',
                    'action' => ['type' => 'uri', 'label' => 'เปิดดูทั้งหมด', 'uri' => base_url('/admin/index.php?status=new')],
                ]],
            ],
        ],
    ];
}

function notify_feedback_rows(array $rows): bool
{
    if (!$rows) {
        return true;
    }
    $message = count($rows) === 1 ? flex_new_feedback($rows[0]) : flex_digest($rows);
    return line_send_to_all([$message]);
}
