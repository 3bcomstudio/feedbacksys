<?php
declare(strict_types=1);
require __DIR__ . '/_layout.php';

$admin = require_admin();

$status = (string) ($_GET['status'] ?? 'all');
if ($status !== 'all' && !isset(STATUS_LABELS[$status])) {
    $status = 'all';
}
$type = (string) ($_GET['type'] ?? '');
if ($type !== '' && !find_option('types', $type)) {
    $type = '';
}
$q = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 100);
$page = max(1, (int) ($_GET['page'] ?? 1));
$per = 20;

$where = [];
$args = [];
if ($status !== 'all') { $where[] = 'status = ?'; $args[] = $status; }
if ($type !== '')      { $where[] = 'type = ?';   $args[] = $type; }
if ($q !== '')         { $where[] = 'message LIKE ?'; $args[] = '%' . addcslashes($q, '%_\\') . '%'; }
$sqlWhere = $where ? 'WHERE ' . implode(' AND ', $where) : '';

$st = db()->prepare("SELECT COUNT(*) FROM feedback {$sqlWhere}");
$st->execute($args);
$total = (int) $st->fetchColumn();
$pages = max(1, (int) ceil($total / $per));
$page = min($page, $pages);
$offset = ($page - 1) * $per;

$st = db()->prepare(
    "SELECT id, type, LEFT(message, 400) AS message, status, note IS NOT NULL AS has_note, created_hour
     FROM feedback {$sqlWhere} ORDER BY id DESC LIMIT {$per} OFFSET {$offset}"
);
$st->execute($args);
$rows = $st->fetchAll();

$counts = ['new' => 0, 'in_progress' => 0, 'resolved' => 0];
foreach (db()->query('SELECT status, COUNT(*) AS c FROM feedback GROUP BY status') as $r) {
    $counts[$r['status']] = (int) $r['c'];
}
$all = array_sum($counts);

$qs = static function (array $over) use ($status, $type, $q): string {
    $p = array_filter(array_merge(['status' => $status, 'type' => $type, 'q' => $q], $over), static fn ($v) => $v !== '' && $v !== 'all' && $v !== null);
    return $p ? '?' . http_build_query($p) : '?';
};

$configWarn = (string) cfg('line.channel_access_token') === '';

admin_header('เรื่องทั้งหมด', $admin, 'list');
?>
<?php if ($configWarn): ?>
  <a class="flash flash-warn" href="settings.php"><?= icon('alert') ?><span>ระบบยังตั้งค่าไม่ครบ — แตะเพื่อดูรายการที่ต้องตั้งค่า</span></a>
<?php endif; ?>

<div class="hello">
  <h1>สวัสดี, <?= e($admin['display_name']) ?></h1>
  <p class="muted"><?= $counts['new'] > 0 ? 'มีเรื่องใหม่รออ่าน ' . number_format($counts['new']) . ' เรื่อง' : 'อ่านครบทุกเรื่องแล้ว 🎉' ?></p>
</div>

<div class="stats">
  <a class="stat <?= $status === 'new' ? 'on' : '' ?>" href="<?= e($qs(['status' => 'new', 'page' => null])) ?>"><b><?= number_format($counts['new']) ?></b><span>ใหม่</span></a>
  <a class="stat <?= $status === 'in_progress' ? 'on' : '' ?>" href="<?= e($qs(['status' => 'in_progress', 'page' => null])) ?>"><b><?= number_format($counts['in_progress']) ?></b><span>กำลังดำเนินการ</span></a>
  <a class="stat <?= $status === 'resolved' ? 'on' : '' ?>" href="<?= e($qs(['status' => 'resolved', 'page' => null])) ?>"><b><?= number_format($counts['resolved']) ?></b><span>เรียบร้อย</span></a>
</div>

<form class="filters" method="get">
  <?php if ($status !== 'all'): ?><input type="hidden" name="status" value="<?= e($status) ?>"><?php endif; ?>
  <div class="search"><?= icon('search') ?><input type="search" name="q" value="<?= e($q) ?>" placeholder="ค้นหาในข้อความ" aria-label="ค้นหา"></div>
  <select name="type" aria-label="ประเภท" onchange="this.form.submit()">
    <option value="">ทุกประเภท</option>
    <?php foreach ((array) cfg('types') as $t): ?>
      <option value="<?= e($t['key']) ?>" <?= $type === $t['key'] ? 'selected' : '' ?>><?= e($t['label']) ?></option>
    <?php endforeach; ?>
  </select>
</form>

<nav class="tabs" aria-label="กรองตามสถานะ">
  <a href="<?= e($qs(['status' => 'all', 'page' => null])) ?>" class="<?= $status === 'all' ? 'on' : '' ?>">ทั้งหมด <span><?= number_format($all) ?></span></a>
  <?php foreach (STATUS_LABELS as $k => $label): ?>
    <a href="<?= e($qs(['status' => $k, 'page' => null])) ?>" class="<?= $status === $k ? 'on' : '' ?>"><?= e($label) ?> <span><?= number_format($counts[$k]) ?></span></a>
  <?php endforeach; ?>
</nav>

<?php if (!$rows): ?>
  <div class="empty card">
    <div class="empty-ic"><?= icon('inbox') ?></div>
    <p><?= $q !== '' || $type !== '' || $status !== 'all' ? 'ไม่พบเรื่องตามเงื่อนไขที่เลือก' : 'ยังไม่มีเรื่องส่งเข้ามา' ?></p>
  </div>
<?php else: ?>
  <div class="list">
    <?php foreach ($rows as $r): ?>
      <a class="item card <?= $r['status'] === 'new' ? 'unread' : '' ?>" href="view.php?id=<?= (int) $r['id'] ?>">
        <div class="item-top">
          <?= type_badge($r['type']) ?>
          <?= status_pill($r['status']) ?>
        </div>
        <p class="item-msg"><?= e(preview_text($r['message'], 160)) ?></p>
        <div class="item-meta">
          <span>#<?= (int) $r['id'] ?></span>
          <span><?= e(thai_hour_range($r['created_hour'])) ?></span>
          <?php if ($r['has_note']): ?><span class="noted"><?= icon('note') ?> มีบันทึก</span><?php endif; ?>
        </div>
      </a>
    <?php endforeach; ?>
  </div>

  <?php if ($pages > 1): ?>
    <nav class="pager">
      <?php if ($page > 1): ?><a class="btn btn-outline btn-sm" href="<?= e($qs(['page' => $page - 1])) ?>">← ก่อนหน้า</a><?php else: ?><span></span><?php endif; ?>
      <span class="muted">หน้า <?= $page ?> / <?= $pages ?></span>
      <?php if ($page < $pages): ?><a class="btn btn-outline btn-sm" href="<?= e($qs(['page' => $page + 1])) ?>">ถัดไป →</a><?php else: ?><span></span><?php endif; ?>
    </nav>
  <?php endif; ?>
<?php endif; ?>
<?php admin_footer();
