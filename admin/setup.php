<?php
/** สร้างบัญชีผู้บังคับบัญชาคนแรก (ใช้ได้ครั้งเดียว ตอนยังไม่มีบัญชีใดเลย) */
declare(strict_types=1);
require __DIR__ . '/_layout.php';

admin_session_start();
if (admin_count() > 0) {
    redirect('login.php');
}

$error = '';
$username = '';
$display = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $username = trim((string) ($_POST['username'] ?? ''));
    $display  = trim((string) ($_POST['display_name'] ?? ''));
    $pass     = (string) ($_POST['password'] ?? '');
    $pass2    = (string) ($_POST['password2'] ?? '');

    if (!valid_username($username)) {
        $error = 'ชื่อผู้ใช้ใช้ได้เฉพาะ a-z, 0-9, จุด, ขีด (3–40 ตัว)';
    } elseif ($display === '') {
        $error = 'กรุณาใส่ชื่อที่แสดง';
    } elseif (mb_strlen($pass) < 8) {
        $error = 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร';
    } elseif ($pass !== $pass2) {
        $error = 'ยืนยันรหัสผ่านไม่ตรงกัน';
    } elseif (admin_count() === 0) {
        db()->prepare('INSERT INTO admins (username, display_name, password_hash, created_at) VALUES (?, ?, ?, ?)')
            ->execute([$username, mb_substr($display, 0, 100), password_hash($pass, PASSWORD_DEFAULT), now()]);
        session_regenerate_id(true);
        $_SESSION['admin_id'] = (int) db()->lastInsertId();
        flash('สร้างบัญชีเรียบร้อย ยินดีต้อนรับ!');
        redirect('settings.php');
    }
}

admin_header('ตั้งค่าครั้งแรก');
?>
<div class="auth-wrap">
  <div class="card auth-card">
    <div class="auth-ic"><?= icon('shield') ?></div>
    <h1>ตั้งค่าครั้งแรก</h1>
    <p class="muted">สร้างบัญชีผู้บังคับบัญชาคนแรก (หน้านี้จะใช้ไม่ได้อีกหลังสร้างแล้ว)</p>
    <?php if ($error): ?><div class="flash flash-err"><?= icon('alert') ?><span><?= e($error) ?></span></div><?php endif; ?>
    <form method="post" class="form">
      <?= csrf_field() ?>
      <label>ชื่อผู้ใช้ (ภาษาอังกฤษ)<input name="username" value="<?= e($username) ?>" autocomplete="username" autocapitalize="off" required></label>
      <label>ชื่อที่แสดง<input name="display_name" value="<?= e($display) ?>" placeholder="เช่น ผู้จัดการฝ่ายผลิต" required></label>
      <label>รหัสผ่าน (อย่างน้อย 8 ตัว)<input type="password" name="password" autocomplete="new-password" required></label>
      <label>ยืนยันรหัสผ่าน<input type="password" name="password2" autocomplete="new-password" required></label>
      <button class="btn btn-primary" type="submit">สร้างบัญชี</button>
    </form>
  </div>
</div>
<?php admin_footer();
