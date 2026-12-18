/*!
 * กล่องรับฟัง — หน้ารายละเอียดเรื่องสำหรับผู้บังคับบัญชา
 * ลิงก์จากแจ้งเตือน LINE: view.html#i=<เลขที่>&e=<หมดอายุ>&s=<ลายเซ็น>
 * ค่าหลัง # ไม่ถูกส่งไปกับคำขอใดๆ จึงไม่ปรากฏใน log ของเว็บเซิร์ฟเวอร์
 */
(() => {
  'use strict';

  const API = String(window.APP_API_URL || '').trim();
  const STATUSES = ['ใหม่', 'กำลังดำเนินการ', 'ดำเนินการเรียบร้อย'];
  const TYPES = {
    complaint:  { noun: 'ข้อร้องเรียน', tone: 'oxblood', icon: 'megaphone' },
    suggestion: { noun: 'ข้อเสนอแนะ',  tone: 'brass',   icon: 'bulb' },
    praise:     { noun: 'คำชมเชย',     tone: 'olive',   icon: 'heart' },
  };
  const NOTE_MAX = 3000;

  const P = {
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    megaphone: '<path d="M3 10.5v3a1 1 0 0 0 1 1h2.5L12 19V5L6.5 9.5H4a1 1 0 0 0-1 1z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>',
    bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7V16h6v-.1c0-.6.3-1.2.8-1.6A6.5 6.5 0 0 0 12 2.5z"/>',
    heart: '<path d="M20.4 5.1a5.2 5.2 0 0 0-7.4 0L12 6.2l-1-1.1a5.2 5.2 0 1 0-7.4 7.4L12 21l8.4-8.5a5.2 5.2 0 0 0 0-7.4z"/>',
    chat: '<path d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.5-5.4A8.5 8.5 0 1 1 21 12z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    back: '<path d="m15 18-6-6 6-6"/>',
    chev: '<path d="m9 18 6-6-6-6"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.2 2"/>',
    alert: '<path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17.2v.1"/>',
    link: '<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
    sheet: '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/><path d="M3.5 9h17M3.5 14.5h17M9.5 9v11.5"/>',
    note: '<path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h5"/>',
    flag: '<path d="M4 21V4.5S5.5 3 9 3s5 2 8.5 2S20 4 20 4v10s-1 1-3.5 1-5-2-8.5-2-4 1.5-4 1.5"/>',
    wifi: '<path d="M2 8.5a15 15 0 0 1 20 0M5 12a10.5 10.5 0 0 1 14 0M8.5 15.5a5.5 5.5 0 0 1 7 0"/><path d="M12 19.5v.1"/>',
  };
  const svg = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || P.chat}</svg>`;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s) => document.querySelector(s);
  const typeOf = (k) => TYPES[k] || { noun: 'เรื่อง', tone: 'slate', icon: 'chat' };
  const statusClass = (s) => ['st-new', 'st-in_progress', 'st-resolved'][Math.max(0, STATUSES.indexOf(s))];
  const pill = (s) => `<span class="status ${statusClass(s)}">${esc(s || STATUSES[0])}</span>`;

  const TH_MONTHS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  function thaiDate(y, m, d) { return `${+d} ${TH_MONTHS[+m - 1]} ${+y + 543}`; }
  function hourRange(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2})/.exec(String(s || ''));
    if (!m) return { date: String(s || '-'), time: '' };
    const h = +m[4];
    const pad = (n) => String(n % 24).padStart(2, '0');
    return { date: thaiDate(m[1], m[2], m[3]), time: `${pad(h)}:00–${pad(h + 1)}:00 น.` };
  }

  /* ───────── สถานะของหน้า ───────── */
  const q = new URLSearchParams(location.hash.slice(1));
  const AUTH = { i: q.get('i') || '', e: q.get('e') || '', s: q.get('s') || '' };
  const S = { items: [], sheetUrl: '', expires: 0, openId: null, busy: false };

  let toastTimer;
  function toast(msg, kind = 'ok') {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.className = 'toast ' + kind), kind === 'error' ? 4200 : 2400);
  }

  async function call(body) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 45000);
    try {
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // Apps Script ไม่รองรับ CORS preflight
        body: JSON.stringify({ ...AUTH, ...body }),
        credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ctrl.signal,
      });
      const data = await res.json().catch(() => null);
      if (!data) throw Object.assign(new Error('ระบบไม่ตอบสนอง โปรดลองใหม่อีกครั้ง'), { code: 'network' });
      return data;
    } catch (e) {
      if (e.code) throw e;
      throw Object.assign(new Error(e.name === 'AbortError' ? 'การเชื่อมต่อใช้เวลานานเกินไป' : 'ไม่สามารถเชื่อมต่ออินเทอร์เน็ตได้'), { code: 'network' });
    } finally {
      clearTimeout(timer);
    }
  }

  /* ───────── แสดงผล ───────── */
  function state(icon, title, text, retry) {
    $('#main').innerHTML = `
      <section class="v-state fade-in">
        <span class="empty-ic">${svg(icon)}</span>
        <h1>${esc(title)}</h1>
        <p>${esc(text)}</p>
        ${retry ? '<button type="button" class="btn btn-outline btn-sm" data-action="retry">ลองใหม่อีกครั้ง</button>' : ''}
      </section>`;
  }

  function skeleton() {
    $('#main').innerHTML = `
      <div class="card v-hero" style="--tone:var(--line)" aria-busy="true" aria-label="กำลังโหลด">
        <div class="v-head"><div class="sk" style="width:56px;height:56px;border-radius:18px"></div>
          <div style="flex:1;display:grid;gap:8px"><div class="sk" style="width:40%;height:14px"></div><div class="sk" style="width:65%;height:24px"></div></div></div>
        <div class="sk" style="height:58px;margin-top:18px"></div>
        <div class="sk" style="height:120px;margin-top:20px"></div>
      </div>
      <div class="card panel"><div class="sk" style="height:80px"></div></div>`;
  }

  function footer() {
    const exp = S.expires ? new Date(S.expires * 1000) : null;
    $('#foot').innerHTML = `
      <span>${svg('lock')} ผู้ส่งไม่ระบุตัวตน · ระบบไม่มีข้อมูลที่ใช้ตรวจสอบย้อนกลับได้</span>
      ${exp ? `<span>ลิงก์นี้ใช้ได้ถึง ${esc(thaiDate(exp.getFullYear(), exp.getMonth() + 1, exp.getDate()))} · ห้ามส่งต่อ</span>` : ''}
      ${S.sheetUrl ? `<a href="${esc(S.sheetUrl)}" target="_blank" rel="noopener noreferrer">${svg('sheet')} เปิดตารางทั้งหมดใน Google Sheet</a>` : ''}`;
  }

  function renderList() {
    S.openId = null;
    document.title = 'เรื่องใหม่ · กล่องรับฟัง';
    $('#main').innerHTML = `
      <section class="fade-in">
        <div class="v-list-head">
          <h1 tabindex="-1">เรื่องใหม่ ${S.items.length} รายการ</h1>
          <p>เลือกรายการเพื่ออ่านรายละเอียดและบันทึกการดำเนินการ</p>
        </div>
        <div class="v-list">
          ${S.items.map((it) => {
            const t = typeOf(it.type);
            const hr = hourRange(it.hour);
            return `
              <button type="button" class="v-item tone-${t.tone}" data-open="${it.id}">
                <span class="v-ic">${svg(t.icon)}</span>
                <span class="v-item-tx">
                  <span class="v-item-top"><b>${esc(t.noun)}</b>${pill(it.status)}</span>
                  <span class="v-item-msg">${esc(it.message)}</span>
                  <span class="v-item-meta">เลขที่ ${it.id} · ${esc(hr.date)} ${esc(hr.time)}</span>
                </span>
                <span class="v-chev">${svg('chev')}</span>
              </button>`;
          }).join('')}
        </div>
      </section>`;
    $('#main h1').focus({ preventScroll: true });
  }

  function renderDetail(it) {
    S.openId = it.id;
    const t = typeOf(it.type);
    const hr = hourRange(it.hour);
    const idx = Math.max(0, STATUSES.indexOf(it.status));
    document.title = `${t.noun} เลขที่ ${it.id} · กล่องรับฟัง`;
    $('#main').innerHTML = `
      ${S.items.length > 1 ? `<button type="button" class="back" data-action="list" style="border:0;background:none;cursor:pointer">${svg('back')} รายการทั้งหมด</button>` : ''}
      <article class="card v-hero tone-${t.tone} fade-in">
        <div class="v-head">
          <span class="v-ic">${svg(t.icon)}</span>
          <div>
            <div class="v-kicker">${esc(t.noun)}</div>
            <h1 class="v-title" tabindex="-1">เรื่องเลขที่ ${it.id}</h1>
          </div>
        </div>
        <dl class="v-meta">
          <div><dt>วันที่ได้รับ</dt><dd>${esc(hr.date)}</dd></div>
          <div><dt>ช่วงเวลา</dt><dd>${esc(hr.time || '-')}</dd></div>
        </dl>
        <span class="v-label">รายละเอียด</span>
        <div class="v-msg">${esc(it.message)}</div>
        <div class="anon-note">${svg('lock')}<span><b>ผู้ส่งไม่ระบุตัวตน</b>โปรดพิจารณาจากข้อเท็จจริงในเนื้อหา</span></div>
      </article>

      <section class="card panel fade-in">
        <h2>${svg('flag')} สถานะการดำเนินการ</h2>
        <ol class="steps" style="--progress:${idx / 2}">
          ${STATUSES.map((s, i) => `
            <li><button type="button" class="step s${i} ${i < idx ? 'done' : ''}" data-status="${esc(s)}" aria-pressed="${i === idx}" ${S.busy ? 'disabled' : ''}>
              <span class="step-dot">${i < idx ? svg('check') : i + 1}</span>${esc(s)}
            </button></li>`).join('')}
        </ol>
        <p class="step-hint">แตะเพื่อเปลี่ยนสถานะ ระบบบันทึกให้ทันที</p>
      </section>

      <section class="card panel fade-in">
        <h2>${svg('note')} บันทึกการดำเนินการ</h2>
        <textarea class="note-box" id="note" maxlength="${NOTE_MAX}" placeholder="ระบุการดำเนินการ ผลการพิจารณา หรือผู้รับผิดชอบ" aria-label="บันทึกการดำเนินการ">${esc(it.note)}</textarea>
        <div class="note-foot">
          <small id="noteCount">${Array.from(it.note || '').length.toLocaleString('th-TH')} / ${NOTE_MAX.toLocaleString('th-TH')}</small>
          <button type="button" class="btn btn-primary" data-action="save" id="saveBtn" disabled>บันทึก</button>
        </div>
      </section>`;
    $('#main .v-title').focus({ preventScroll: true });
  }

  function show(id, push) {
    const it = S.items.find((x) => x.id === id);
    if (!it) return renderList();
    if (push) history.pushState({ id }, '', location.href);
    renderDetail(it);
    scrollTo({ top: 0 });
  }

  function replaceItem(item) {
    const i = S.items.findIndex((x) => x.id === item.id);
    if (i !== -1) S.items[i] = item;
  }

  /* ───────── การทำงาน ───────── */
  async function setStatus(status) {
    const it = S.items.find((x) => x.id === S.openId);
    if (!it || S.busy || it.status === status) return;
    const prev = it.status;
    it.status = status;          // แสดงผลทันที แล้วค่อยยืนยันกับระบบ
    S.busy = true;
    renderDetailKeepNote(it);
    try {
      const r = await call({ action: 'update', id: it.id, status });
      if (!r.ok) throw new Error(r.error || 'บันทึกไม่สำเร็จ');
      replaceItem(r.item);
      toast(`เปลี่ยนสถานะเป็น “${status}” แล้ว`);
    } catch (e) {
      it.status = prev;
      toast(e.message, 'error');
    } finally {
      S.busy = false;
      renderDetailKeepNote(S.items.find((x) => x.id === it.id));
    }
  }

  /** วาดใหม่โดยไม่ทิ้งข้อความที่กำลังพิมพ์ */
  function renderDetailKeepNote(it) {
    const draft = $('#note') ? $('#note').value : null;
    const y = scrollY;
    renderDetail(it);
    if (draft !== null) { $('#note').value = draft; onNoteInput(); }
    scrollTo({ top: y });
  }

  async function saveNote() {
    const it = S.items.find((x) => x.id === S.openId);
    const btn = $('#saveBtn');
    if (!it || S.busy) return;
    const note = $('#note').value.trim();
    S.busy = true;
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner"></span> กำลังบันทึก';
    try {
      const r = await call({ action: 'update', id: it.id, note });
      if (!r.ok) throw new Error(r.error || 'บันทึกไม่สำเร็จ');
      replaceItem(r.item);
      S.busy = false;
      renderDetailKeepNote(r.item);
      $('#note').value = r.item.note;
      onNoteInput();
      toast(r.item.status !== it.status ? 'บันทึกแล้ว · ปรับสถานะเป็น “กำลังดำเนินการ”' : 'บันทึกเรียบร้อย');
    } catch (e) {
      S.busy = false;
      btn.innerHTML = 'บันทึก';
      onNoteInput();
      toast(e.message, 'error');
    }
  }

  function onNoteInput() {
    const it = S.items.find((x) => x.id === S.openId);
    const el = $('#note');
    if (!it || !el) return;
    $('#noteCount').textContent = `${Array.from(el.value).length.toLocaleString('th-TH')} / ${NOTE_MAX.toLocaleString('th-TH')}`;
    $('#saveBtn').disabled = S.busy || el.value.trim() === String(it.note || '').trim();
  }

  async function load() {
    if (!API) return state('alert', 'ระบบยังไม่พร้อมใช้งาน', 'ยังไม่ได้ตั้งค่าปลายทางข้อมูล โปรดติดต่อผู้ดูแลระบบ');
    if (!AUTH.i || !AUTH.s) return state('link', 'ลิงก์ไม่ถูกต้อง', 'โปรดเปิดหน้านี้จากปุ่ม “เปิดอ่านรายละเอียด” ในแจ้งเตือน LINE');
    skeleton();
    try {
      const r = await call({ action: 'view' });
      if (!r.ok) {
        if (r.code === 'expired') return state('clock', 'ลิงก์หมดอายุแล้ว', 'ลิงก์มีอายุ 30 วัน โปรดเปิดเรื่องนี้จาก Google Sheet');
        if (r.code === 'denied') return state('lock', 'ไม่มีสิทธิ์เข้าถึง', 'ลิงก์ไม่ถูกต้องหรือถูกแก้ไข โปรดเปิดจากแจ้งเตือน LINE อีกครั้ง');
        return state('alert', 'ไม่สามารถแสดงข้อมูลได้', r.error || 'โปรดลองใหม่อีกครั้ง', true);
      }
      Object.assign(S, { items: r.items || [], sheetUrl: r.sheetUrl || '', expires: r.expires || 0 });
      footer();
      if (!S.items.length) return state('note', 'ไม่พบเรื่องนี้', 'เรื่องอาจถูกลบออกจาก Google Sheet แล้ว');
      const want = Number(history.state && history.state.id);
      if (S.items.length === 1) renderDetail(S.items[0]);
      else if (want) show(want, false);
      else renderList();
    } catch (e) {
      state('wifi', 'เชื่อมต่อไม่สำเร็จ', e.message, true);
    }
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action],[data-open],[data-status]');
    if (!el) return;
    if (el.dataset.open) return show(Number(el.dataset.open), true);
    if (el.dataset.status) return setStatus(el.dataset.status);
    const a = el.dataset.action;
    if (a === 'save') saveNote();
    else if (a === 'retry') load();
    else if (a === 'list') history.back();
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'note') onNoteInput(); });
  addEventListener('popstate', (e) => {
    if (!S.items.length) return;
    const id = e.state && e.state.id;
    id ? show(id, false) : renderList();
  });
  addEventListener('beforeunload', (e) => {
    if ($('#saveBtn') && !$('#saveBtn').disabled) { e.preventDefault(); e.returnValue = ''; }
  });

  $('#mark').innerHTML = svg('shield');
  load();
})();
