<?php
declare(strict_types=1);
require __DIR__ . '/_layout.php';

admin_session_start();
if (admin_count() === 0) {
    redirect('setup.php');
}
$next = safe_next((string) ($_GET['next'] ?? $_POST['next'] ?? ''));
if (current_admin()) {
    redirect($next);
}

$error = '';
$username = '';
if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    csrf_check();
    $username = trim((string) ($_POST['username'] ?? ''));
    $pass = (string) ($_POST['password'] ?? '');

    $st = db()->prepare('SELECT * FROM admins WHERE username = ?');
    $st->execute([$username]);
    $a = $st->fetch();

    if ($a && $a['locked_until'] && strtotime($a['locked_until']) > time()) {
        $error = 'เข้าสู่ระบบผิดหลายครั้ง บัญชีถูกล็อกชั่วคราว กรุณาลองใหม่ในอีก 10 นาที';
    } elseif ($a && password_verify($pass, $a['password_hash'])) {
        if (password_needs_rehash($a['password_hash'], PASSWORD_DEFAULT)) {
            db()->prepare('UPDATE admins SET password_hash = ? WHERE id = ?')->execute([password_hash($pass, PASSWORD_DEFAULT), $a['id']]);
        }
        db()->prepare('UPDATE admins SET failed_attempts = 0, locked_until = NULL, last_login = ? WHERE id = ?')->execute([now(), $a['id']]);
        session_regenerate_id(true);
        $_SESSION['admin_id'] = (int) $a['id'];
        redirect($next);
    } else {
        if (!$a) {
            password_verify($pass, '$2y$10$U1cQND2oCK7j5v/Aul5RruswJCfPV4r5ZBz/HzgMYh5PM.W08W7EK');   // เวลาตอบสนองเท่ากัน
        } else {
            $fails = (int) $a['failed_attempts'] + 1;
            $lock = $fails >= 5 ? date('Y-m-d H:i:s', time() + 600) : null;
            db()->prepare('UPDATE admins SET failed_attempts = ?, locked_until = ? WHERE id = ?')
                ->execute([$lock ? 0 : $fails, $lock, $a['id']]);
        }
        $error = 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง';
    }
}

admin_header('เข้าสู่ระบบ');
?>
<div class="auth-wrap">
  <div class="card auth-card">
    <div class="auth-ic"><?= icon('lock') ?></div>
    <h1>เข้าสู่ระบบ</h1>
    <p class="muted">สำหรับผู้บังคับบัญชา เพื่ออ่านและดำเนินการเรื่องที่ส่งเข้ามา</p>
    <?php if ($error): ?><div class="flash flash-err"><?= icon('alert') ?><span><?= e($error) ?></span></div><?php endif; ?>
    <form method="post" class="form">
      <?= csrf_field() ?>
      <input type="hidden" name="next" value="<?= e($next) ?>">
      <label>ชื่อผู้ใช้<input name="username" value="<?= e($username) ?>" autocomplete="username" autocapitalize="off" required autofocus></label>
      <label>รหัสผ่าน<input type="password" name="password" autocomplete="current-password" required></label>
      <button class="btn btn-primary" type="submit">เข้าสู่ระบบ</button>
    </form>
  </div>
</div>
<?php admin_footer();
