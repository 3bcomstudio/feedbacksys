/*!
 * กล่องรับฟัง — ฟอร์มส่งเรื่องแบบไม่ระบุตัวตน
 *
 * หลักการด้านความเป็นส่วนตัวของหน้านี้
 *  - ไม่ใช้ LIFF / LINE Login → ไม่มีทางได้ LINE userId หรือโปรไฟล์
 *  - ไม่ใช้คุกกี้ ไม่ใช้ localStorage/sessionStorage (กันคนยืมมือถือเห็น)
 *  - ไม่มี analytics / tracker ใดๆ
 *  - ส่งไปเซิร์ฟเวอร์เฉพาะ: ประเภทเรื่อง และข้อความ
 */
(() => {
  'use strict';

  const params = new URLSearchParams(location.search);
  const DEMO = window.APP_DEMO === true || params.has('demo');
  const REMOTE = String(window.APP_API_URL || '').trim();   // Apps Script (assets/config.js) — ว่าง = ใช้ PHP ในเครื่อง
  const API = { meta: 'api/meta.php', submit: REMOTE || 'api/submit.php' };

  /* ───────────────── ค่าเริ่มต้น (ตรงกับ inc/config.sample.php) ───────────────── */
  let M = {
    appName: 'กล่องรับฟัง',
    orgName: '',
    minLength: 10,
    maxLength: 3000,
    previewChars: 120,
    includePreview: true,
    notifyMode: 'instant',
    types: [
      { key: 'complaint', label: 'ร้องเรียน', noun: 'ข้อร้องเรียน', tone: 'oxblood', icon: 'megaphone',
        desc: 'แจ้งปัญหาหรือสิ่งที่ไม่ถูกต้อง เพื่อให้ได้รับการแก้ไข',
        placeholder: 'ระบุว่าเกิดเหตุการณ์ใด ที่ใด และต้องการให้แก้ไขอย่างไร',
        hints: ['เหตุการณ์ที่เกิดขึ้น: ', 'สถานที่ / ความถี่: ', 'แนวทางแก้ไขที่ต้องการ: '],
        thanks: 'ขอบคุณที่แจ้งเรื่อง เรื่องของท่านถูกส่งถึงผู้บังคับบัญชาแล้ว' },
      { key: 'suggestion', label: 'เสนอแนะ', noun: 'ข้อเสนอแนะ', tone: 'brass', icon: 'bulb',
        desc: 'เสนอแนวทางปรับปรุงการปฏิบัติงานหรือสภาพการทำงาน',
        placeholder: 'ระบุสภาพปัจจุบัน และแนวทางที่เสนอให้ปรับปรุง',
        hints: ['สภาพปัจจุบัน: ', 'ข้อเสนอ: ', 'ประโยชน์ที่คาดว่าจะได้รับ: '],
        thanks: 'ขอบคุณสำหรับข้อเสนอแนะที่เป็นประโยชน์ต่อหน่วยงาน' },
      { key: 'praise', label: 'ชมเชย', noun: 'คำชมเชย', tone: 'olive', icon: 'heart',
        desc: 'ชมเชยบุคคลหรือการปฏิบัติงานที่เป็นแบบอย่างที่ดี',
        placeholder: 'ระบุบุคคลหรือการปฏิบัติงานที่ต้องการชมเชย และเหตุผล',
        hints: ['ผู้ที่ต้องการชมเชย: ', 'เหตุผล: '],
        thanks: 'ขอบคุณที่ร่วมส่งคำชมเชย เรื่องของท่านถูกส่งถึงผู้บังคับบัญชาแล้ว' },
    ],
  };

  /* ───────────────── ไอคอน ───────────────── */
  const P = {
    back: '<path d="m15 18-6-6 6-6"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2.5"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.1 8.4 7.5 9.5 4.4-1.1 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
    userX: '<circle cx="9" cy="8" r="4"/><path d="M2.5 20.5a6.5 6.5 0 0 1 13 0"/><path d="m17 8.5 4.5 4.5M21.5 8.5 17 13"/>',
    phoneOff: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18h2"/><path d="M3 3l18 18"/>',
    message: '<path d="M20 15.5a2 2 0 0 1-2 2H8.5L4 21V5.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 12.5h5"/>',
    megaphone: '<path d="M3 10.5v3a1 1 0 0 0 1 1h2.5L12 19V5L6.5 9.5H4a1 1 0 0 0-1 1z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6"/><path d="M18.5 6a8.5 8.5 0 0 1 0 12"/>',
    bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-3.8 11.8c.5.4.8 1 .8 1.7V16h6v-.1c0-.6.3-1.2.8-1.6A6.5 6.5 0 0 0 12 2.5z"/>',
    heart: '<path d="M20.4 5.1a5.2 5.2 0 0 0-7.4 0L12 6.2l-1-1.1a5.2 5.2 0 1 0-7.4 7.4L12 21l8.4-8.5a5.2 5.2 0 0 0 0-7.4z"/>',
    chat: '<path d="M21 12a8.5 8.5 0 0 1-12.3 7.6L3 21l1.5-5.4A8.5 8.5 0 1 1 21 12z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
    alert: '<path d="M10.3 3.9 1.9 18a2 2 0 0 0 1.7 3h16.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17.2v.1"/>',
    info: '<circle cx="12" cy="12" r="9.5"/><path d="M12 16.5v-5M12 8v.1"/>',
    clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.2 2"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 1 1 3 3L7 19l-4 1 1-4z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20h14V9.5"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    eraser: '<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L11 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  const svg = (name, extra = '') =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${P[name] || P.chat}</svg>`;

  const HERO = `
  <svg class="hero-art" viewBox="0 0 260 176" aria-hidden="true">
    <circle class="ha-seal" cx="130" cy="90" r="80"/>
    <circle class="ha-ring" cx="130" cy="90" r="70"/>
    <g class="float">
      <g transform="translate(70 54)">
        <rect class="ha-paper" width="120" height="80" rx="12"/>
        <path class="ha-flap" d="M10 12 60 44 110 12"/>
        <rect class="ha-blur" x="16" y="58" width="38" height="8" rx="4"/>
        <rect class="ha-blur" x="60" y="58" width="20" height="8" rx="4"/>
      </g>
    </g>
    <g transform="translate(164 100)"><g class="float f2">
      <path class="ha-shield" d="M25 2 46 9.5V25c0 13.2-9 22.6-21 25.6C13 47.6 4 38.2 4 25V9.5z"/>
      <path class="ha-check" d="m15.5 26 6.5 6.5 12.5-13"/>
    </g></g>
  </svg>`;

  const DONE_ART = `
  <svg viewBox="0 0 100 100" aria-hidden="true">
    <circle class="ring2" cx="50" cy="50" r="49"/>
    <circle class="ring" cx="50" cy="50" r="45"/>
    <circle class="circle" cx="50" cy="50" r="44"/>
    <path class="tick" d="M31 51.5 44 64l25-27"/>
  </svg>`;

  /* ───────────────── state ───────────────── */
  const ORDER = { welcome: 0, type: 1, write: 2, review: 3, done: 4 };
  const STEP_NO = { type: 1, write: 2, review: 3 };
  const STEP_TOTAL = 3;
  const S = {
    step: 'welcome',
    dir: 'fade',
    depth: 0,
    type: null,
    message: '',
    startedAt: 0,
    editingFromReview: false,
    submitting: false,
    sent: false,
    lastType: null,
    navLock: false,
  };

  /* ───────────────── helpers ───────────────── */
  const $ = (sel, root = document) => root.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const len = (s) => Array.from(String(s || '').trim()).length;
  const typeOf = (k) => M.types.find((t) => t.key === k);
  const iconOf = (o) => (o && P[o.icon] ? o.icon : 'chat');
  const TONE_ALIAS = { coral: 'oxblood', amber: 'brass', violet: 'slate', teal: 'olive', blue: 'slate' };
  const toneOf = (t) => { const k = (t && t.tone) || 'olive'; return TONE_ALIAS[k] || k; };
  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  const preview = (s, n) => {
    const t = String(s || '').replace(/\s+/g, ' ').trim();
    const a = Array.from(t);
    return a.length > n ? a.slice(0, n).join('').trimEnd() + '…' : t;
  };

  let toastTimer;
  function toast(msg, kind = '') {
    const el = $('#toast');
    el.textContent = msg;
    el.className = 'toast show ' + kind;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (el.className = 'toast ' + kind), kind === 'error' ? 4200 : 2400);
  }

  async function postJSON(url, body) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), REMOTE ? 45000 : 15000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        // Apps Script ไม่รองรับ CORS preflight จึงต้องส่งเป็น text/plain
        headers: { 'Content-Type': REMOTE ? 'text/plain;charset=utf-8' : 'application/json' },
        body: JSON.stringify(body),
        credentials: 'omit',       // ไม่ส่งคุกกี้ใดๆ
        referrerPolicy: 'no-referrer',
        cache: 'no-store',
        signal: ctrl.signal,
      });
      let data = null;
      try { data = await res.json(); } catch (_) { /* ignore */ }
      if (!data) throw new Error('เซิร์ฟเวอร์ไม่ตอบสนอง กรุณาลองใหม่');
      return data;
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('การเชื่อมต่อช้าเกินไป กรุณาลองใหม่');
      if (e instanceof TypeError) throw new Error('เชื่อมต่ออินเทอร์เน็ตไม่ได้ กรุณาตรวจสอบสัญญาณ');
      throw e;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ───────────────── privacy guard ───────────────── */
  const GUARDS = [
    { re: /(?:\+66|0)\d{1,2}[-\s.]?\d{3}[-\s.]?\d{3,4}/, label: 'เบอร์โทรศัพท์' },
    { re: /[\w.+-]+@[\w-]+\.[\w.-]+/, label: 'อีเมล' },
    { re: /(ผม|ดิฉัน|ฉัน|หนู|กระผม|ข้าพเจ้า)\s*ชื่อ|ชื่อ\s*(ของ)?\s*(ผม|ดิฉัน|ฉัน|หนู|กระผม|ข้าพเจ้า)/, label: 'การระบุชื่อตนเอง' },
    { re: /รหัสพนักงาน|เลขประจำตัว|employee\s*(id|no)|emp\.?\s*(id|no)/i, label: 'รหัสพนักงาน' },
    { re: /ไลน์\s*ไอดี|ไอดี\s*ไลน์|line\s*id|ไอดี\s*line/i, label: 'LINE ID' },
  ];
  const scanIdentity = (text) => GUARDS.filter((g) => g.re.test(text)).map((g) => g.label);

  /* ───────────────── views ───────────────── */
  const V = {};
  const A = {};
  const B = {};

  V.welcome = () => `
    <section class="welcome">
      ${HERO}
      <span class="kicker">${svg('shield')} ไม่ระบุตัวตนผู้ส่ง${M.orgName ? ' · ' + esc(M.orgName) : ''}</span>
      <h1 class="h1" tabindex="-1"><span class="nw">ร้องเรียน</span> <span class="nw">และเสนอแนะ</span><br><span class="hl nw">ถึงผู้บังคับบัญชาโดยตรง</span></h1>
      <span class="rule"></span>
      <p class="lead">เรื่องของท่านจะส่งถึงผู้บังคับบัญชาทันที <b>โดยไม่มีชื่อหรือข้อมูลของผู้ส่งแนบไปด้วย</b></p>
      <ul class="promises card">
        <li><span class="p-ic">${svg('userX')}</span><div><b>ไม่เก็บชื่อ ไม่เชื่อมบัญชี LINE</b><span>ระบบไม่ขอสิทธิ์เข้าถึงโปรไฟล์ LINE ของท่าน</span></div></li>
        <li><span class="p-ic">${svg('phoneOff')}</span><div><b>ไม่เก็บ IP เบอร์โทรศัพท์ หรือข้อมูลเครื่อง</b><span>ไม่ใช้คุกกี้ และไม่มีระบบติดตามใดๆ</span></div></li>
        <li><span class="p-ic">${svg('message')}</span><div><b>ผู้บังคับบัญชาเห็นเฉพาะเนื้อหา</b><span>แจ้งเตือนระบุเพียงว่ามีเรื่องใหม่ ไม่ระบุผู้ส่ง</span></div></li>
      </ul>
      <button type="button" class="linkish" data-action="privacy">${svg('info')} ระบบคุ้มครองตัวตนของท่านอย่างไร</button>
    </section>`;
  A.welcome = () => `
    <button type="button" class="btn btn-primary btn-lg" data-action="start">เริ่มส่งเรื่อง ${svg('arrow')}</button>
    <span class="time-hint">${svg('clock')} ใช้เวลาประมาณ 1–2 นาที</span>`;

  V.type = () => `
    <h1 class="h2" tabindex="-1">ประเภทของเรื่อง</h1>
    <p class="sub">เลือก 1 ประเภท</p>
    <div class="choices" role="radiogroup" aria-label="ประเภทเรื่อง">
      ${M.types.map((t) => `
        <button type="button" class="choice" role="radio" aria-checked="${S.type === t.key}" data-action="pickType" data-key="${esc(t.key)}">
          <span class="choice-ic">${svg(iconOf(t))}</span>
          <span class="choice-tx"><b>${esc(t.label)}</b><span>${esc(t.desc)}</span></span>
          <span class="choice-check">${svg('check')}</span>
        </button>`).join('')}
    </div>`;
  A.type = () => S.type
    ? `<button type="button" class="btn btn-primary" data-action="next">ถัดไป ${svg('arrow')}</button>`
    : `<p class="action-hint">เมื่อเลือกแล้ว ระบบจะไปขั้นตอนถัดไปโดยอัตโนมัติ</p>`;

  V.write = () => {
    const t = typeOf(S.type);
    const used = (h) => S.message.includes(h.trim());
    return `
      <div class="ctx-row">
        <span class="tag">${svg(iconOf(t))} ${esc(t.label)}</span>
      </div>
      <h1 class="h2" tabindex="-1">รายละเอียดของเรื่อง</h1>
      <p class="sub">ระบุข้อเท็จจริงให้ชัดเจน ใช้ภาษาที่สะดวกได้</p>
      <div class="field">
        <label class="sr-only" for="msg">รายละเอียดเรื่องที่ต้องการแจ้ง</label>
        <textarea id="msg" rows="7" maxlength="${M.maxLength}" placeholder="${esc(t.placeholder)}" aria-describedby="minHint counter">${esc(S.message)}</textarea>
        <div class="field-foot">
          <span class="min-hint" id="minHint" aria-live="polite"></span>
          <span class="counter" id="counter"></span>
        </div>
      </div>
      ${t.hints && t.hints.length ? `
      <div class="hints">
        <span class="hints-label">${svg('pen')} หัวข้อช่วยเรียบเรียง (แตะเพื่อเพิ่ม)</span>
        ${t.hints.map((h) => `<button type="button" class="hint-chip" data-action="hint" data-text="${esc(h)}" ${used(h) ? 'disabled' : ''}>+ ${esc(h.replace(/[:：\s]+$/, ''))}</button>`).join('')}
      </div>` : ''}
      <div class="guard" id="guard" role="status" aria-live="polite" hidden></div>
      <p class="tip">${svg('shield')}<span><b>ข้อแนะนำ:</b> หลีกเลี่ยงการระบุชื่อตนเอง หรือรายละเอียดที่มีเพียงท่านที่ทราบ เพื่อคุ้มครองตัวตนของท่าน</span></p>`;
  };
  A.write = () => `<button type="button" class="btn btn-primary" id="nextBtn" data-action="next" disabled>ตรวจสอบก่อนส่ง ${svg('arrow')}</button>`;
  B.write = () => {
    const ta = $('#msg');
    let guardTimer;
    const sync = () => {
      autoGrow(ta);
      updateWriteMeta();
      clearTimeout(guardTimer);
      guardTimer = setTimeout(updateGuard, 300);
    };
    ta.addEventListener('input', () => { S.message = ta.value; sync(); });
    autoGrow(ta);
    updateWriteMeta();
    updateGuard();
    if (!S.message && window.matchMedia('(pointer: fine)').matches) ta.focus();
  };

  function autoGrow(ta) {
    ta.style.height = 'auto';
    ta.style.height = Math.min(Math.max(ta.scrollHeight + 4, 190), Math.round(window.innerHeight * 0.55)) + 'px';
  }

  function updateWriteMeta() {
    const n = len(S.message);
    const min = M.minLength;
    const counter = $('#counter');
    const hint = $('#minHint');
    const btn = $('#nextBtn');
    if (!counter) return;
    counter.textContent = `${n.toLocaleString('th-TH')} / ${M.maxLength.toLocaleString('th-TH')}`;
    counter.classList.toggle('near', n > M.maxLength * 0.9);
    if (n === 0) {
      hint.className = 'min-hint';
      hint.textContent = `ระบุอย่างน้อย ${min} ตัวอักษร`;
    } else if (n < min) {
      hint.className = 'min-hint';
      hint.textContent = `ระบุเพิ่มอีก ${min - n} ตัวอักษร`;
    } else {
      hint.className = 'min-hint ok';
      hint.innerHTML = `${svg('check')} พร้อมดำเนินการต่อ`;
    }
    if (btn) btn.disabled = n < min || n > M.maxLength;
    document.querySelectorAll('.hint-chip').forEach((b) => { b.disabled = S.message.includes(b.dataset.text.trim()); });
  }

  function updateGuard() {
    const g = $('#guard');
    if (!g) return;
    const found = scanIdentity(S.message);
    if (!found.length) { g.hidden = true; return; }
    g.innerHTML = `${svg('alert')}<div><b>ข้อความนี้อาจระบุตัวตนของท่านได้</b>
      <span>พบ <b style="display:inline">${esc(found.join(', '))}</b> — หากต้องการคุ้มครองตัวตน แนะนำให้ลบออก (ยังส่งได้ตามปกติ)</span></div>`;
    g.hidden = false;
  }

  V.review = () => {
    const t = typeOf(S.type);
    const pv = preview(S.message, M.previewChars);
    return `
      <h1 class="h2" tabindex="-1">ตรวจสอบก่อนส่ง</h1>
      <p class="sub">เมื่อส่งแล้วจะแก้ไขหรือยกเลิกไม่ได้ เนื่องจากระบบไม่ทราบว่าผู้ใดเป็นผู้ส่ง</p>
      <div class="card summary">
        <div class="sum-row"><span class="sum-k">ประเภท</span><span class="sum-v">${svg(iconOf(t))} ${esc(t.label)}</span><button type="button" class="edit-btn" data-action="edit" data-step="type">แก้ไข</button></div>
        <div class="sum-msg">
          <div class="sum-msg-head"><span class="sum-k">ข้อความ</span><button type="button" class="edit-btn" data-action="edit" data-step="write">แก้ไข</button></div>
          <p>${esc(S.message.trim())}</p>
        </div>
      </div>

      <h2 class="h3 preview-title">${svg('eye')} ผู้บังคับบัญชาจะได้รับแจ้งเตือนทาง LINE ดังนี้</h2>
      <div class="line-mock" aria-label="ตัวอย่างแจ้งเตือนที่ผู้บังคับบัญชาจะได้รับ">
        <div class="lm-row">
          <div class="lm-avatar">${svg('shield')}</div>
          <div style="flex:1;min-width:0">
            <div class="lm-name">${esc(M.appName)}</div>
            <div class="lm-bubble tone-${esc(toneOf(t))}">
              <div class="lm-head"><small>${esc(M.appName)}</small><b>มี${esc(t.noun || t.label)}ใหม่</b></div>
              <div class="lm-body">
                ${M.includePreview ? `<div class="lm-preview">${esc(pv)}</div>` : '<p class="lm-plain">แตะปุ่มด้านล่างเพื่อเปิดอ่านรายละเอียด</p>'}
                <div class="lm-sender"><small>ผู้ส่ง</small><span class="anon">${svg('lock')} ไม่ระบุตัวตน</span></div>
              </div>
              <div class="lm-foot"><span class="lm-btn">เปิดอ่านรายละเอียด</span></div>
            </div>
          </div>
        </div>
        <p class="lm-note">${svg('check')} ไม่มีชื่อ รูปโปรไฟล์ หรือ LINE ID ของผู้ส่ง</p>
      </div>
      <input class="hp" type="text" id="website" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">`;
  };
  A.review = () => `
    <p class="fineprint">โปรดระบุตามข้อเท็จจริงและใช้ถ้อยคำสุภาพ เพื่อประโยชน์ในการพิจารณาดำเนินการ</p>
    <button type="button" class="btn btn-primary btn-lg" data-action="submit" ${S.submitting ? 'disabled aria-busy="true"' : ''}>
      ${S.submitting ? '<span class="spinner"></span> กำลังส่งเรื่อง…' : `${svg('lock')} ส่งแบบไม่ระบุตัวตน`}
    </button>`;

  V.done = () => {
    const t = typeOf(S.lastType) || {};
    const notified = M.notifyMode === 'batch'
      ? ['ผู้บังคับบัญชาจะได้รับแจ้งเตือนในรอบถัดไป', 'ระบบรวบรวมแจ้งเตือนเป็นรอบ เวลาที่แจ้งจึงไม่ตรงกับเวลาที่ท่านส่ง']
      : ['ผู้บังคับบัญชาได้รับแจ้งเตือนแล้ว', 'แจ้งเตือนระบุเพียงว่ามีเรื่องใหม่ ไม่ระบุผู้ส่ง'];
    return `
      <section class="done">
        <div class="done-art">${DONE_ART}</div>
        <h1 class="h1" tabindex="-1">ส่งเรื่องเรียบร้อยแล้ว</h1>
        <span class="rule"></span>
        <p class="lead">${esc(t.thanks || 'ขอบคุณที่ร่วมพัฒนาหน่วยงาน')}</p>
        <ul class="promises card done-list">
          <li><span class="p-ic">${svg('bell')}</span><div><b>${esc(notified[0])}</b><span>${esc(notified[1])}</span></div></li>
          <li><span class="p-ic">${svg('userX')}</span><div><b>ไม่มีชื่อหรือข้อมูลของท่านแนบไปด้วย</b><span>ระบบไม่เก็บข้อมูลใดที่เชื่อมโยงถึงตัวท่าน</span></div></li>
          <li><span class="p-ic">${svg('eraser')}</span><div><b>ล้างข้อความออกจากหน้านี้แล้ว</b><span>ปิดหน้านี้ได้ทันที ไม่มีข้อมูลค้างอยู่ในเครื่อง</span></div></li>
        </ul>
      </section>`;
  };
  A.done = () => `
    <button type="button" class="btn btn-primary" data-action="home">${svg('home')} กลับหน้าแรก</button>
    <button type="button" class="btn btn-ghost" data-action="start">${svg('plus')} ส่งเรื่องเพิ่มเติม</button>`;

  /* ───────────────── privacy sheet ───────────────── */
  function sheetHTML() {
    const faq = [
      ['ผู้บังคับบัญชาทราบหรือไม่ว่าใครเป็นผู้ส่ง?',
        'ไม่ทราบ ระบบไม่มีข้อมูลผู้ส่งตั้งแต่ต้น แม้แต่ผู้ดูแลระบบก็ตรวจสอบไม่ได้ เนื่องจากข้อมูลดังกล่าวไม่เคยถูกบันทึก'],
      ['การเปิดผ่าน LINE จะส่งชื่อของท่านไปด้วยหรือไม่?',
        'ไม่ส่ง LINE ทำหน้าที่เป็นเพียงช่องทางเปิดหน้าเว็บนี้ ระบบไม่ใช้ LINE Login และไม่ขอสิทธิ์เข้าถึงโปรไฟล์ จึงไม่ได้รับข้อมูลบัญชี LINE ของท่าน'],
      ['เวลาที่ส่งจะใช้ระบุตัวผู้ส่งได้หรือไม่?',
        M.notifyMode === 'batch'
          ? 'ระบบบันทึกเวลาแบบปัดเป็นรายชั่วโมง (เช่น 09:00–10:00) และส่งแจ้งเตือนเป็นรอบ เวลาที่แจ้งจึงไม่ตรงกับเวลาที่ท่านกดส่ง'
          : REMOTE
            ? 'ตารางข้อมูลบันทึกเวลาเป็นรายชั่วโมง (เช่น 09:00–10:00) แต่แจ้งเตือนส่งทันที ผู้บังคับบัญชาจึงอาจทราบเวลาที่มีเรื่องเข้ามา หากกังวล ควรเลือกส่งในเวลาที่ไม่มีใครสังเกตว่าท่านใช้โทรศัพท์'
            : 'ระบบบันทึกเวลาแบบปัดเป็นรายชั่วโมงเท่านั้น (เช่น 09:00–10:00) ไม่บันทึกนาทีหรือวินาที'],
      ...(REMOTE ? [['ผู้ให้บริการภายนอกเห็นข้อมูลใดบ้าง?',
        'หน้าเว็บนี้อยู่บน GitHub และข้อมูลเก็บใน Google Sheet ผู้ให้บริการทั้งสองอาจบันทึก IP ตามปกติของระบบอินเทอร์เน็ต แต่ระบบนี้และผู้บังคับบัญชาไม่ได้รับและไม่เห็นข้อมูลดังกล่าว']] : []),
      ['ส่งแล้วแก้ไขหรือติดตามได้หรือไม่?',
        'ไม่ได้ เนื่องจากระบบไม่เก็บข้อมูลใดที่เชื่อมโยงถึงตัวท่าน หากมีข้อมูลเพิ่มเติม สามารถส่งเป็นเรื่องใหม่ได้ทุกเมื่อ'],
      ['ส่งเรื่องทางแชท LINE ได้หรือไม่?',
        'ไม่แนะนำ การพิมพ์ในแชทของบัญชี LINE ทางการ ผู้ดูแลจะเห็นชื่อของท่าน กรุณาส่งผ่านแบบฟอร์มนี้เท่านั้น', 'warn'],
      ['ข้อควรระวังของผู้ส่ง',
        'ระบบปกปิดตัวตนให้แล้ว แต่ “เนื้อหา” ที่เขียนอาจบ่งชี้ตัวผู้ส่งได้ เช่น การระบุชื่อตนเอง เบอร์โทรศัพท์ หรือเหตุการณ์ที่มีเพียงท่านที่ทราบ และหากต้องการความปลอดภัยสูงสุด ควรใช้อินเทอร์เน็ตมือถือแทน Wi-Fi ของหน่วยงาน', 'warn'],
    ];
    return `
      <div class="sheet-handle"></div>
      <div class="sheet-head">
        <div class="sheet-ic">${svg('shield')}</div>
        <h2 id="sheetTitle">การคุ้มครองตัวตนผู้ส่ง</h2>
        <button type="button" class="icon-btn" data-action="closeSheet" aria-label="ปิด">${svg('x')}</button>
      </div>
      <p class="sheet-lead">ระบบออกแบบให้ <b>ไม่สามารถระบุตัวผู้ส่งได้ตั้งแต่ต้น</b> ไม่ใช่เพียงการซ่อนชื่อ</p>
      <div class="compare">
        <div class="cmp cmp-yes">
          <h3>ข้อมูลที่บันทึก</h3>
          <ul>${['ประเภทเรื่อง', 'ข้อความที่พิมพ์', 'ช่วงเวลา (รายชั่วโมง)'].map((x) => `<li>${svg('check')}${x}</li>`).join('')}</ul>
        </div>
        <div class="cmp cmp-no">
          <h3>ไม่บันทึกเด็ดขาด</h3>
          <ul>${['ชื่อ / LINE ID', 'รูปโปรไฟล์', 'เบอร์โทร / IP', 'รุ่นมือถือ / คุกกี้'].map((x) => `<li>${svg('x')}${x}</li>`).join('')}</ul>
        </div>
      </div>
      <div class="faq">
        ${faq.map(([q, a, cls], i) => `<details class="${cls || ''}" ${i === 0 ? 'open' : ''}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}
      </div>
      <button type="button" class="btn btn-primary" data-action="closeSheet">รับทราบ</button>`;
  }

  let lastFocus = null;
  function openSheet() {
    const sheet = $('#sheet');
    const bd = $('#sheetBackdrop');
    lastFocus = document.activeElement;
    sheet.innerHTML = sheetHTML();
    sheet.hidden = false; bd.hidden = false;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      sheet.classList.add('open'); bd.classList.add('open'); sheet.focus();
    }));
  }
  function closeSheet() {
    const sheet = $('#sheet');
    const bd = $('#sheetBackdrop');
    if (sheet.hidden) return;
    sheet.classList.remove('open'); bd.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(() => { sheet.hidden = true; bd.hidden = true; }, 340);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  /* ───────────────── navigation ───────────────── */
  function canEnter(step) {
    switch (step) {
      case 'write': return !!S.type;
      case 'review': return !!(S.type && len(S.message) >= M.minLength);
      case 'done': return S.sent;
      default: return true;
    }
  }

  function go(step, opts = {}) {
    const from = S.step;
    S.dir = opts.dir || (ORDER[step] >= ORDER[from] ? 'fwd' : 'back');
    S.step = step;
    const url = step === 'welcome' ? location.pathname + location.search : '#' + step;
    try {
      if (opts.replace) history.replaceState({ step }, '', url);
      else if (!opts.fromPop) { history.pushState({ step }, '', url); S.depth++; }
    } catch (_) { /* บาง webview ไม่อนุญาต history API — ใช้งานต่อได้ตามปกติ */ }
    render();
  }

  function back() {
    if (S.step === 'review' && S.editingFromReview) S.editingFromReview = false;
    if (S.depth > 0) {
      try { history.back(); return; } catch (_) { S.depth = 0; }
    }
    const prev = { type: 'welcome', write: 'type', review: 'write' }[S.step] || 'welcome';
    go(prev, { replace: true, dir: 'back' });
  }

  window.addEventListener('popstate', (e) => {
    S.depth = Math.max(0, S.depth - 1);
    closeSheet();
    const step = (e.state && e.state.step) || 'welcome';
    if (S.sent && step !== 'done') {
      resetForm();
      go('welcome', { replace: true, dir: 'back' });
      return;
    }
    if (!canEnter(step)) { go('welcome', { replace: true, dir: 'back' }); return; }
    go(step, { fromPop: true, dir: ORDER[step] < ORDER[S.step] ? 'back' : 'fwd' });
  });

  function resetForm() {
    S.type = null; S.message = '';
    S.sent = false; S.editingFromReview = false;
  }

  function startFlow() {
    resetForm();
    S.startedAt = Date.now();
    go('type');
  }

  function pickType(key, el) {
    if (S.navLock) return;
    S.navLock = true;
    S.type = key;
    el.parentElement.querySelectorAll('[role="radio"]').forEach((b) => b.setAttribute('aria-checked', String(b === el)));
    if (navigator.vibrate) { try { navigator.vibrate(8); } catch (_) { /* ignore */ } }
    setTimeout(() => {
      S.navLock = false;
      if (S.editingFromReview && canEnter('review')) { S.editingFromReview = false; go('review'); return; }
      go('write');
    }, 230);
  }

  function next() {
    const map = { type: 'write', write: 'review' };
    const to = map[S.step];
    if (to && canEnter(to)) go(to);
  }

  async function submit() {
    if (S.submitting) return;
    S.submitting = true;
    renderActions();
    const body = {
      type: S.type,
      message: S.message.trim(),
      elapsed: Math.round((Date.now() - S.startedAt) / 1000),
      website: ($('#website') || {}).value || '',
    };
    try {
      const res = DEMO ? await demoSubmit() : await postJSON(API.submit, body);
      if (!res.ok) throw new Error(res.error || 'ส่งไม่สำเร็จ กรุณาลองใหม่');
      S.lastType = S.type;
      S.type = null; S.message = '';   // ล้างข้อความออกจากหน่วยความจำ
      S.sent = true;
      S.submitting = false;
      go('done', { replace: true, dir: 'fade' });
    } catch (e) {
      S.submitting = false;
      renderActions();
      toast(e.message || 'ส่งไม่สำเร็จ กรุณาลองใหม่', 'error');
    }
  }

  /* ───────────────── render ───────────────── */
  function renderActions() {
    $('#actionbar').innerHTML = (A[S.step] || (() => ''))();
  }

  function render(opts = {}) {
    const screen = $('#screen');
    screen.innerHTML = V[S.step]();
    renderActions();

    const n = STEP_NO[S.step];
    $('#progress').hidden = !n;
    if (n) {
      $('#progressTrack').innerHTML = Array.from({ length: STEP_TOTAL }, (_, k) => k + 1)
        .map((i) => `<i class="${i < n ? 'done' : i === n ? 'now' : ''}"></i>`).join('');
      $('#progressText').textContent = `ขั้นตอน ${n}/${STEP_TOTAL}`;
    }
    $('#backBtn').hidden = S.step === 'welcome' || S.step === 'done';

    if (!opts.keepAnim) {
      screen.classList.remove('enter-fwd', 'enter-back', 'enter-fade');
      void screen.offsetWidth;
      screen.classList.add('enter-' + S.dir);
      window.scrollTo({ top: 0 });
      const h = screen.querySelector('h1');
      if (h) h.focus({ preventScroll: true });
    }
    if (B[S.step]) B[S.step]();
  }

  /* ───────────────── events ───────────────── */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const k = el.dataset.action;
    switch (k) {
      case 'start': startFlow(); break;
      case 'privacy': openSheet(); break;
      case 'closeSheet': closeSheet(); break;
      case 'pickType': pickType(el.dataset.key, el); break;
      case 'next': next(); break;
      case 'edit': S.editingFromReview = el.dataset.step === 'type'; go(el.dataset.step, { dir: 'back' }); break;
      case 'hint': insertHint(el.dataset.text); break;
      case 'submit': submit(); break;
      case 'home': resetForm(); go('welcome', { dir: 'back' }); break;
      default: break;
    }
  });

  function insertHint(text) {
    const ta = $('#msg');
    if (!ta) return;
    let v = ta.value.replace(/\s+$/, '');
    v = v ? `${v}\n${text}` : text;
    ta.value = v;
    S.message = v;
    ta.focus();
    ta.setSelectionRange(v.length, v.length);
    autoGrow(ta);
    updateWriteMeta();
  }

  $('#backBtn').addEventListener('click', back);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('beforeunload', (e) => {
    if (!S.sent && len(S.message) > 0) { e.preventDefault(); e.returnValue = ''; }
  });

  /* ───────────────── demo mode ───────────────── */
  async function demoSubmit() {
    await delay(1100);
    return { ok: true };
  }

  /* ───────────────── boot ───────────────── */
  function applyBrand() {
    $('#appName').textContent = M.appName;
    $('#appSub').textContent = M.orgName || 'ช่องทางรับเรื่องแบบไม่ระบุตัวตน';
    document.title = `${M.appName} · ส่งเรื่องแบบไม่ระบุตัวตน`;
  }

  async function loadMeta() {
    if (DEMO || REMOTE) return;
    try {
      const res = await fetch(API.meta, { credentials: 'omit', cache: 'no-store' });
      const data = await res.json();
      if (data && data.ok && Array.isArray(data.types) && data.types.length) {
        M = { ...M, ...data };
        applyBrand();
        if (['welcome', 'type'].includes(S.step)) render({ keepAnim: true });
      }
    } catch (_) { /* ใช้ค่าเริ่มต้น */ }
  }

  $('#backBtn').innerHTML = svg('back');
  $('#brandMark').innerHTML = svg('shield');
  $('#lockPill').innerHTML = `${svg('lock')} ไม่ระบุตัวตน`;
  $('#demoRibbon').hidden = !DEMO;
  applyBrand();

  S.step = 'welcome';
  try { history.replaceState({ step: 'welcome' }, '', location.pathname + location.search); } catch (_) { /* ignore */ }
  render();
  loadMeta();
})();
