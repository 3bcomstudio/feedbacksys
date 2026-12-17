<?php
declare(strict_types=1);
require __DIR__ . '/_layout.php';
require __DIR__ . '/../inc/line.php';

$admin = require_admin();

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    switch ((string) ($_POST['action'] ?? '')) {
        case 'test_notify':
            $ok = line_send_to_all([line_text(
                '✅ ทดสอบการแจ้งเตือนจาก ' . cfg('app_name') . "\nถ้าเห็นข้อความนี้ แปลว่าตั้งค่าเรียบร้อยแล้ว"
            )]);
            $ok ? flash('ส่งข้อความทดสอบแล้ว ลองเปิด LINE ดูได้เลย')
                : flash('ส่งไม่สำเร็จ — ตรวจสอบ Channel access token และผู้รับแจ้งเตือน', 'err');
            break;

        case 'remove_recipient':
            db()->prepare('DELETE FROM line_recipients WHERE id = ?')->execute([(int) ($_POST['id'] ?? 0)]);
            flash('ลบผู้รับแจ้งเตือนแล้ว');
            break;

        case 'add_admin':
            $u = trim((string) ($_POST['username'] ?? ''));
            $d = trim((string) ($_POST['display_name'] ?? ''));
            $p = (string) ($_POST['password'] ?? '');
            if (!valid_username($u)) {
                flash('ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, 0-9, จุด, ขีด (3–40 ตัว)', 'err');
            } elseif ($d === '' || mb_strlen($p) < 8) {
                flash('กรุณาใส่ชื่อที่แสดง และรหัสผ่านอย่างน้อย 8 ตัว', 'err');
            } else {
                try {
                    db()->prepare('INSERT INTO admins (username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)')
                        ->execute([$u, mb_substr($d, 0, 100), password_hash($p, PASSWORD_DEFAULT), now()]);
                    flash("เพิ่มบัญชี {$u} แล้ว");
                } catch (PDOException $e) {
                    flash('ชื่อผู้ใช้นี้มีอยู่แล้ว', 'err');
                }
            }
            break;

        case 'delete_admin':
            $did = (int) ($_POST['id'] ?? 0);
            if ($did === (int) $admin['id']) {
                flash('ลบบัญชีของตัวเองไม่ได้', 'err');
            } else {
                db()->prepare('DELETE FROM admins WHERE id = ?')->execute([$did]);
                flash('ลบบัญชีแล้ว');
            }
            break;

        case 'change_password':
            $st = db()->prepare('SELECT password_hash FROM admins WHERE id = ?');
            $st->execute([$admin['id']]);
            $hash = (string) $st->fetchColumn();
            $new = (string) ($_POST['new_password'] ?? '');
            if (!password_verify((string) ($_POST['current_password'] ?? ''), $hash)) {
                flash('รหัสผ่านปัจจุบันไม่ถูกต้อง', 'err');
            } elseif (mb_strlen($new) < 8) {
                flash('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว', 'err');
            } else {
                db()->prepare('UPDATE admins SET password_hash = ? WHERE id = ?')->execute([password_hash($new, PASSWORD_DEFAULT), $admin['id']]);
                flash('เปลี่ยนรหัสผ่านแล้ว');
            }
            break;
    }
    redirect('settings.php');
}

$recipients = db()->query('SELECT * FROM line_recipients ORDER BY created_at')->fetchAll();
$static = array_values(array_filter((array) cfg('line.static_recipients', []), 'is_string'));
$admins = db()->query('SELECT id, username, display_name, last_login FROM admins ORDER BY id')->fetchAll();
$code = (string) cfg('line.register_code', '');
$baseUrl = (string) cfg('base_url', '');

$checks = [
    ['ใส่ LINE Channel access token แล้ว', (string) cfg('line.channel_access_token') !== ''],
    ['ใส่ LINE Channel secret แล้ว (สำหรับ webhook)', (string) cfg('line.channel_secret') !== ''],
    ['ตั้งรหัสลงทะเบียนแล้ว', $code !== '' && $code !== 'CHANGE_ME'],
    ['base_url เป็น https', str_starts_with($baseUrl, 'https://')],
    ['มีผู้รับแจ้งเตือนอย่างน้อย 1 ราย', count($recipients) + count($static) > 0],
];
$mask = static fn (string $id): string => strlen($id) > 12 ? substr($id, 0, 5) . '…' . substr($id, -4) : $id;

admin_header('ตั้งค่า', $admin, 'settings');
?>
<h1 class="page-title">ตั้งค่า</h1>

<section class="card panel">
  <h2>ความพร้อมของระบบ</h2>
  <ul class="checks">
    <?php foreach ($checks as [$label, $ok]): ?>
      <li class="<?= $ok ? 'ok' : 'todo' ?>"><?= icon($ok ? 'check' : 'alert') ?><span><?= e($label) ?></span></li>
    <?php endforeach; ?>
  </ul>
  <p class="help">ค่าเหล่านี้แก้ได้ที่ไฟล์ <code>inc/config.php</code> · โหมดแจ้งเตือนปัจจุบัน: <b><?= cfg('notify.mode') === 'batch' ? 'รวบรวมเป็นรอบ (batch)' : 'ทันที (instant)' ?></b></p>
</section>

<section class="card panel">
  <h2><?= icon('bell') ?> ผู้รับแจ้งเตือนทาง LINE</h2>
  <div class="howto">
    <b>วิธีเพิ่มผู้รับแจ้งเตือน</b>
    <ol>
      <li>เพิ่มเพื่อนบัญชี LINE OA ของระบบ (หรือเชิญ OA เข้ากลุ่มผู้บังคับบัญชา)</li>
      <li>พิมพ์ในแชท: <code class="copyable">ลงทะเบียน <?= e($code ?: '…') ?></code></li>
      <li>ระบบจะตอบกลับว่า “ลงทะเบียนเรียบร้อย”</li>
    </ol>
    <p class="help">ลงทะเบียนครบแล้ว ควรเปลี่ยน <code>register_code</code> ใน config เพื่อไม่ให้คนอื่นลงทะเบียนเพิ่ม</p>
  </div>

  <?php if (!$recipients && !$static): ?>
    <p class="muted">ยังไม่มีผู้รับแจ้งเตือน</p>
  <?php else: ?>
    <ul class="rows">
      <?php foreach ($recipients as $r): ?>
        <li>
          <span class="row-ic"><?= icon($r['kind'] === 'user' ? 'user' : 'inbox') ?></span>
          <span class="row-tx"><b><?= e($r['label'] ?: ($r['kind'] === 'user' ? 'ผู้ใช้ LINE' : 'กลุ่ม LINE')) ?></b>
            <small><?= $r['kind'] === 'user' ? 'บุคคล' : 'กลุ่ม' ?> · <?= e($mask($r['line_id'])) ?> · <?= e(thai_date($r['created_at'], false)) ?></small></span>
          <form method="post" onsubmit="return confirm('ลบผู้รับแจ้งเตือนนี้?')">
            <?= csrf_field() ?><input type="hidden" name="action" value="remove_recipient"><input type="hidden" name="id" value="<?= (int) $r['id'] ?>">
            <button class="icon-del" type="submit" aria-label="ลบ"><?= icon('trash') ?></button>
          </form>
        </li>
      <?php endforeach; ?>
      <?php foreach ($static as $sid): ?>
        <li><span class="row-ic"><?= icon('gear') ?></span><span class="row-tx"><b>จากไฟล์ตั้งค่า</b><small><?= e($mask($sid)) ?></small></span></li>
      <?php endforeach; ?>
    </ul>
  <?php endif; ?>
  <form method="post">
    <?= csrf_field() ?><input type="hidden" name="action" value="test_notify">
    <button class="btn btn-outline" type="submit"><?= icon('bell') ?> ส่งข้อความทดสอบ</button>
  </form>
</section>

<section class="card panel">
  <h2><?= icon('user') ?> บัญชีผู้บังคับบัญชา (เข้าเว็บ)</h2>
  <ul class="rows">
    <?php foreach ($admins as $a): ?>
      <li>
        <span class="row-ic"><?= icon('user') ?></span>
        <span class="row-tx"><b><?= e($a['display_name']) ?><?= (int) $a['id'] === (int) $admin['id'] ? ' (คุณ)' : '' ?></b>
          <small><?= e($a['username']) ?> · เข้าล่าสุด <?= e($a['last_login'] ? thai_date($a['last_login']) : '-') ?></small></span>
        <?php if ((int) $a['id'] !== (int) $admin['id']): ?>
          <form method="post" onsubmit="return confirm('ลบบัญชี <?= e($a['username']) ?>?')">
            <?= csrf_field() ?><input type="hidden" name="action" value="delete_admin"><input type="hidden" name="id" value="<?= (int) $a['id'] ?>">
            <button class="icon-del" type="submit" aria-label="ลบ"><?= icon('trash') ?></button>
          </form>
        <?php endif; ?>
      </li>
    <?php endforeach; ?>
  </ul>
  <details class="disclose">
    <summary>+ เพิ่มบัญชี</summary>
    <form method="post" class="form">
      <?= csrf_field() ?><input type="hidden" name="action" value="add_admin">
      <label>ชื่อผู้ใช้ (ภาษาอังกฤษ)<input name="username" autocapitalize="off" required></label>
      <label>ชื่อที่แสดง<input name="display_name" required></label>
      <label>รหัสผ่านเริ่มต้น (อย่างน้อย 8 ตัว)<input type="password" name="password" autocomplete="new-password" required></label>
      <button class="btn btn-primary" type="submit">เพิ่มบัญชี</button>
    </form>
  </details>
  <details class="disclose">
    <summary>เปลี่ยนรหัสผ่านของฉัน</summary>
    <form method="post" class="form">
      <?= csrf_field() ?><input type="hidden" name="action" value="change_password">
      <label>รหัสผ่านปัจจุบัน<input type="password" name="current_password" autocomplete="current-password" required></label>
      <label>รหัสผ่านใหม่<input type="password" name="new_password" autocomplete="new-password" required></label>
      <button class="btn btn-primary" type="submit">เปลี่ยนรหัสผ่าน</button>
    </form>
  </details>
</section>

<section class="card panel">
  <h2>ลิงก์สำหรับพนักงาน</h2>
  <p class="help">นำลิงก์นี้ไปใส่ในปุ่ม Rich menu ของ LINE OA (ประเภท “ลิงก์”) หรือทำ QR code ติดบอร์ด</p>
  <code class="link-box"><?= e(base_url('/')) ?></code>
</section>
<?php admin_footer();
