<?php
declare(strict_types=1);
require __DIR__ . '/_layout.php';

$admin = require_admin();
$id = (int) ($_GET['id'] ?? 0);

$load = static function (int $id): ?array {
    $st = db()->prepare('SELECT * FROM feedback WHERE id = ?');
    $st->execute([$id]);
    return $st->fetch() ?: null;
};
$row = $load($id);
if (!$row) {
    http_response_code(404);
    admin_header('ไม่พบเรื่อง', $admin, 'list');
    echo '<div class="empty card"><p>ไม่พบเรื่องนี้</p><a class="btn btn-outline btn-sm" href="index.php">กลับหน้ารายการ</a></div>';
    admin_footer();
    exit;
}

$addEvent = static function (string $event) use ($id, $admin): void {
    db()->prepare('INSERT INTO feedback_events (feedback_id, event, admin_id, created_at) VALUES (?, ?, ?, ?)')
        ->execute([$id, $event, $admin['id'], now()]);
};
$setStatus = static function (string $new) use ($row, $id, $addEvent): bool {
    if ($new === $row['status'] || !isset(STATUS_LABELS[$new])) {
        return false;
    }
    db()->prepare('UPDATE feedback SET status = ?, updated_at = ? WHERE id = ?')->execute([$new, now(), $id]);
    $addEvent($new === 'new' ? 'reopened' : $new);
    return true;
};

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $action = (string) ($_POST['action'] ?? '');

    if ($action === 'status') {
        if ($setStatus((string) ($_POST['status'] ?? ''))) {
            flash('อัปเดตสถานะเป็น “' . STATUS_LABELS[$_POST['status']] . '” แล้ว');
        }
    } elseif ($action === 'note') {
        $note = clean_text((string) ($_POST['note'] ?? ''));
        if (mb_strlen($note) > 3000) {
            flash('บันทึกยาวเกินไป (ไม่เกิน 3,000 ตัวอักษร)', 'err');
        } else {
            $markResolved = !empty($_POST['mark_resolved']);
            // บันทึกครั้งแรกขณะสถานะยัง "ใหม่" → เปลี่ยนเป็น "กำลังดำเนินการ" ให้อัตโนมัติ
            if (!$markResolved && $row['status'] === 'new' && $note !== '') {
                $setStatus('in_progress');
            }
            if ($note !== (string) $row['note']) {
                if ($note === '') {
                    db()->prepare('UPDATE feedback SET note = NULL, noted_at = NULL, updated_at = ? WHERE id = ?')->execute([now(), $id]);
                    flash('ลบบันทึกแล้ว');
                } else {
                    db()->prepare('UPDATE feedback SET note = ?, noted_at = ?, updated_at = ? WHERE id = ?')->execute([$note, now(), now(), $id]);
                    $addEvent('noted');
                    flash('บันทึกการดำเนินการแล้ว');
                }
            }
            if ($markResolved && $setStatus('resolved')) {
                flash('ปิดเรื่องเป็น “ดำเนินการเรียบร้อย” แล้ว');
            }
        }
    }
    redirect('view.php?id=' . $id);
}

// เปิดอ่านครั้งแรก → ไม่เปลี่ยนสถานะอัตโนมัติ (ให้ผู้บังคับบัญชาเป็นคนตัดสินใจ)
$ev = db()->prepare(
    'SELECT e.event, e.created_at, a.display_name FROM feedback_events e
     LEFT JOIN admins a ON a.id = e.admin_id WHERE e.feedback_id = ? ORDER BY e.created_at, e.id'
);
$ev->execute([$id]);
$events = $ev->fetchAll();

admin_header('เรื่อง #' . $id, $admin, 'list');
?>
<a class="back" href="index.php"><?= icon('back') ?> กลับหน้ารายการ</a>

<article class="card detail">
  <div class="item-top">
    <?= type_badge($row['type']) ?>
    <?= status_pill($row['status']) ?>
  </div>
  <h1 class="d-title">เรื่อง #<?= $id ?></h1>
  <p class="muted d-meta">ส่งเมื่อ <?= e(thai_hour_range($row['created_hour'])) ?></p>
  <div class="d-msg"><?= e($row['message']) ?></div>
  <div class="anon-note"><?= icon('lock') ?><span><b>ผู้ส่ง: ไม่ระบุตัวตน</b> ระบบไม่มีข้อมูลนี้ จึงไม่สามารถตรวจสอบย้อนกลับได้ — โปรดพิจารณาที่ “เนื้อหา” ไม่ใช่การหาตัวผู้ส่ง</span></div>
</article>

<section class="card panel">
  <h2>สถานะ</h2>
  <form method="post" class="seg" role="group" aria-label="เปลี่ยนสถานะ">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="status">
    <?php foreach (STATUS_LABELS as $k => $label): ?>
      <button type="submit" name="status" value="<?= e($k) ?>" class="seg-btn st-<?= e($k) ?> <?= $row['status'] === $k ? 'on' : '' ?>" <?= $row['status'] === $k ? 'aria-pressed="true"' : '' ?>><?= e($label) ?></button>
    <?php endforeach; ?>
  </form>
</section>

<section class="card panel">
  <h2><?= icon('note') ?> บันทึกการดำเนินการ</h2>
  <p class="help">เห็นเฉพาะผู้บังคับบัญชา ใช้จดว่าดำเนินการอะไรไปแล้ว (ระบบส่งข้อความถึงผู้ส่งไม่ได้ เพราะไม่รู้ว่าเป็นใคร)</p>
  <form method="post" class="form">
    <?= csrf_field() ?>
    <input type="hidden" name="action" value="note">
    <textarea name="note" rows="5" maxlength="3000" placeholder="เช่น แจ้งฝ่ายซ่อมบำรุงติดแผ่นกันลื่นแล้ว กำหนดเสร็จภายในสัปดาห์นี้"><?= e((string) $row['note']) ?></textarea>
    <?php if ($row['status'] !== 'resolved'): ?>
      <label class="chk"><input type="checkbox" name="mark_resolved" value="1"> ทำเครื่องหมายว่า “ดำเนินการเรียบร้อย” ด้วย</label>
    <?php endif; ?>
    <button class="btn btn-primary" type="submit"><?= $row['note'] ? 'บันทึกการแก้ไข' : 'บันทึก' ?></button>
  </form>
</section>

<section class="card panel">
  <h2>ประวัติการดำเนินการ</h2>
  <ol class="a-timeline">
    <?php foreach ($events as $e): ?>
      <li class="ev-<?= e($e['event']) ?>">
        <b><?= e(EVENT_LABELS[$e['event']] ?? $e['event']) ?></b>
        <span class="muted">
          <?= $e['event'] === 'received' ? e(thai_hour_range($e['created_at'])) : e(thai_date($e['created_at'])) ?>
          <?= $e['display_name'] ? ' · โดย ' . e($e['display_name']) : '' ?>
        </span>
      </li>
    <?php endforeach; ?>
  </ol>
</section>
<?php admin_footer();
