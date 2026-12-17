<?php
/** GET /api/meta.php — ค่าตั้งค่าสาธารณะสำหรับหน้าฟอร์ม (ประเภทเรื่อง ข้อจำกัด) */
declare(strict_types=1);

require __DIR__ . '/../inc/bootstrap.php';
api_bootstrap();

$types = array_map(static fn (array $t) => [
    'key'         => $t['key'],
    'label'       => $t['label'],
    'noun'        => $t['noun'] ?? $t['label'],
    'desc'        => $t['desc'] ?? '',
    'placeholder' => $t['placeholder'] ?? '',
    'tone'        => $t['tone'] ?? 'olive',
    'icon'        => $t['icon'] ?? 'chat',
    'hints'       => array_values($t['hints'] ?? []),
    'thanks'      => $t['thanks'] ?? '',
], (array) cfg('types', []));

json_out([
    'ok'             => true,
    'appName'        => cfg('app_name'),
    'orgName'        => cfg('org_name', ''),
    'minLength'      => (int) cfg('limits.message_min', 10),
    'maxLength'      => (int) cfg('limits.message_max', 3000),
    'previewChars'   => (int) cfg('notify.preview_chars', 120),
    'includePreview' => (bool) cfg('notify.include_preview', true),
    'notifyMode'     => cfg('notify.mode', 'instant'),
    'types'          => $types,
]);
