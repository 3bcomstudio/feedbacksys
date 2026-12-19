/* หน้าต้อนรับ: เหรียญตรา: ธงชาติไหลออกจากโทรโข่ง ใต้ตาชั่งแห่งความยุติธรรม (assets/welcome.gif) + เสียง "ยินดีต้อนรับสู่ระบบร้องเรียน และข้อเสนอแนะครับ"
 * - แสดงทุกครั้งที่เปิดหน้า ไม่บันทึกอะไรในเครื่อง
 * - เบราว์เซอร์ส่วนใหญ่ห้ามเล่นเสียงก่อนผู้ใช้แตะหน้าจอ จึงลองเล่นทันที
 *   ถ้าถูกบล็อกจะเล่นเมื่อแตะครั้งแรก (ลำโพง หรือ "เข้าใช้งาน")
 * - ปิดหน้านี้ได้ด้วย ?nosplash=1
 */
(() => {
  'use strict';
  const el = document.getElementById('splash');
  if (!el || /[?&]nosplash=1/.test(location.search)) return;

  const enter = document.getElementById('splashEnter');
  const sound = document.getElementById('splashSound');
  const hint = document.getElementById('splashHint');
  const behind = document.querySelectorAll('body > header, body > .app');
  const audio = new Audio('assets/welcome.wav');
  audio.preload = 'auto';
  let played = false;

  const ICON_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  const ICO = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  sound.innerHTML = ICON_ON + '<span>เสียง</span>';
  enter.innerHTML = `เข้าใช้งาน <svg ${ICO}><path d="M5 12h14M13 6l6 6-6 6"/></svg>`;
  document.getElementById('splashNote').innerHTML =
    `<svg ${ICO}><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg> ไม่ต้องระบุตัวตน · ไม่ต้องเข้าสู่ระบบ`;

  function play() {
    try { audio.currentTime = 0; } catch (_) { /* ignore */ }
    const p = audio.play();
    if (p && p.then) {
      p.then(() => { played = true; hint.hidden = true; sound.classList.remove('nudge'); sound.classList.add('on'); })
       .catch(() => { hint.hidden = false; sound.classList.add('nudge'); });
    }
  }
  audio.addEventListener('ended', () => sound.classList.remove('on'));

  function close() {
    if (!played) play(); // แตะ "เข้าใช้งาน" ถือเป็นการแตะของผู้ใช้ เสียงจึงเล่นได้
    el.classList.add('out');
    behind.forEach(n => { n.inert = false; n.removeAttribute('aria-hidden'); });
    document.removeEventListener('keydown', onKey);
    setTimeout(() => {
      el.hidden = true;
      // เล่นแอนิเมชันตราโล่หน้าแรกใหม่ให้ผู้ใช้เห็น
      document.querySelectorAll('.emblem *').forEach(n => n.getAnimations().forEach(a => { a.currentTime = 0; }));
      const s = document.getElementById('screen'); if (s) s.focus({ preventScroll: true });
    }, 420);
  }
  function onKey(e) { if (e.key === 'Escape') close(); }

  sound.addEventListener('click', play);
  enter.addEventListener('click', close);
  document.addEventListener('keydown', onKey);

  behind.forEach(n => { n.inert = true; n.setAttribute('aria-hidden', 'true'); });
  el.hidden = false;
  enter.focus({ preventScroll: true });
  play();
})();
