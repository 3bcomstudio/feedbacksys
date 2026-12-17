/**
 * กล่องรับฟัง — หลังบ้านบน Google Apps Script (ผูกกับ Google Sheet)
 *
 *   ฟอร์ม (GitHub Pages) → doPost → บันทึกลง Sheet → แจ้งเตือนผู้บังคับบัญชาทาง LINE
 *
 * ความลับทั้งหมดอยู่ใน Script Properties ไม่อยู่ในไฟล์นี้ (ตั้งผ่านเมนู "กล่องรับฟัง" ใน Sheet)
 * ไม่เก็บชื่อ, LINE ID, IP หรือเวลาแบบละเอียดของผู้ส่ง
 */

const APP_NAME = 'กล่องรับฟัง';
const TIMEZONE = 'Asia/Bangkok';

// 'instant' = แจ้งทันที | 'batch' = รวบแจ้งทุกชั่วโมง (ปกปิดเวลาที่ส่งได้ดีกว่า)
const NOTIFY_MODE = 'instant';
const INCLUDE_PREVIEW = true;
const PREVIEW_CHARS = 120;

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 3000;
const SUBMIT_PER_HOUR = 120;   // จำกัดรวมทั้งระบบ ไม่ได้แยกรายคน

const TYPES = {
  complaint:  { label: 'ร้องเรียน', noun: 'ข้อร้องเรียน', color: '#7E2A1E' },
  suggestion: { label: 'เสนอแนะ',  noun: 'ข้อเสนอแนะ',  color: '#85661A' },
  praise:     { label: 'ชมเชย',   noun: 'คำชมเชย',    color: '#4B5320' },
};
const STATUSES = ['ใหม่', 'กำลังดำเนินการ', 'ดำเนินการเรียบร้อย'];

const SHEET_FEEDBACK = 'เรื่องที่ได้รับ';
const SHEET_RECIPIENTS = 'ผู้รับแจ้งเตือน';
const FEEDBACK_HEADERS = ['เลขที่', 'ช่วงเวลา (รายชั่วโมง)', 'ประเภท', 'ข้อความ', 'สถานะ', 'บันทึกการดำเนินการ', 'แจ้ง LINE แล้ว'];
const RECIPIENT_HEADERS = ['LINE ID', 'ชนิด', 'ชื่อ', 'วันที่ลงทะเบียน'];
const COL_NOTIFIED = 7;

/* ───────────── เมนูใน Google Sheet ───────────── */

function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP_NAME)
    .addItem('1. ติดตั้งครั้งแรก', 'setup')
    .addItem('2. ใส่ LINE Channel access token', 'askLineToken')
    .addItem('3. ดู Webhook และรหัสลงทะเบียน', 'showConnectionInfo')
    .addItem('4. ส่งข้อความทดสอบเข้า LINE', 'sendTest')
    .addSeparator()
    .addItem('เปลี่ยนรหัสลงทะเบียน', 'rotateRegisterCode')
    .addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  ss.setSpreadsheetTimeZone(TIMEZONE);

  const sh = ensureSheet_(ss, SHEET_FEEDBACK, FEEDBACK_HEADERS);
  sh.setColumnWidth(2, 160);
  sh.setColumnWidth(4, 480);
  sh.setColumnWidth(5, 150);
  sh.setColumnWidth(6, 320);
  sh.getRange('B2:B').setNumberFormat('yyyy-mm-dd hh:mm');
  sh.getRange('D2:D').setWrap(true);
  sh.getRange('F2:F').setWrap(true);
  sh.getRange('E2:E').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build()
  );
  ensureSheet_(ss, SHEET_RECIPIENTS, RECIPIENT_HEADERS);

  const p = props_();
  p.setProperty('SHEET_ID', ss.getId());
  if (!p.getProperty('WEBHOOK_KEY')) p.setProperty('WEBHOOK_KEY', randomKey_(32));
  if (!p.getProperty('REGISTER_CODE')) p.setProperty('REGISTER_CODE', randomKey_(8).toUpperCase());

  // แจ้งเรื่องที่ค้าง (โหมด batch) และส่งซ้ำเรื่องที่แจ้งไม่สำเร็จ ทุกชั่วโมง
  const exists = ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'notifyPending');
  if (!exists) ScriptApp.newTrigger('notifyPending').timeBased().everyHours(1).create();

  ss.toast('ติดตั้งเรียบร้อย', APP_NAME);
}

function askLineToken() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('LINE Channel access token (long-lived)', 'วาง token จาก LINE Developers → Messaging API', ui.ButtonSet.OK_CANCEL);
  const token = r.getResponseText().trim();
  if (r.getSelectedButton() !== ui.Button.OK || !token) return;
  props_().setProperty('LINE_TOKEN', token);
  ui.alert('บันทึก token แล้ว');
}

function showConnectionInfo() {
  const p = props_();
  SpreadsheetApp.getUi().alert(
    'ข้อมูลเชื่อมต่อ LINE (อย่าเผยแพร่)',
    'Webhook URL = Web app URL ที่ลงท้าย /exec แล้วต่อท้ายด้วย\n?k=' + (p.getProperty('WEBHOOK_KEY') || '(ยังไม่ได้ติดตั้ง)') +
    '\n\nผู้บังคับบัญชาพิมพ์ในแชท LINE OA หรือในกลุ่ม:\nลงทะเบียน ' + (p.getProperty('REGISTER_CODE') || '(ยังไม่ได้ติดตั้ง)'),
    SpreadsheetApp.getUi().ButtonSet.OK
  );
}

function rotateRegisterCode() {
  props_().setProperty('REGISTER_CODE', randomKey_(8).toUpperCase());
  showConnectionInfo();
}

function sendTest() {
  const ok = lineSendToAll_([lineText_('✅ ทดสอบการแจ้งเตือนจาก ' + APP_NAME)]);
  SpreadsheetApp.getUi().alert(ok ? 'ส่งแล้ว ลองเปิด LINE ดู' : 'ส่งไม่สำเร็จ ตรวจสอบ token และผู้รับแจ้งเตือน');
}

/* ───────────── Web app ───────────── */

function doGet() {
  return json_({ ok: true, app: APP_NAME });
}

/** มี ?k= → LINE webhook, ไม่มี → ฟอร์มส่งเรื่อง */
function doPost(e) {
  if (e && e.parameter && e.parameter.k !== undefined) return handleWebhook_(e);
  try {
    return json_(handleSubmit_(e));
  } catch (err) {
    console.error('submit: ' + err.message);   // ไม่ log เนื้อหาเรื่อง
    return json_({ ok: false, error: 'ระบบขัดข้องชั่วคราว กรุณาลองใหม่อีกครั้ง' });
  }
}

function handleSubmit_(e) {
  let input;
  try { input = JSON.parse(e.postData.contents); } catch (_) { input = null; }
  if (!input || typeof input !== 'object') return { ok: false, error: 'รูปแบบข้อมูลไม่ถูกต้อง' };

  // กับดักบอท: ตอบเหมือนสำเร็จ แต่ไม่บันทึก
  if (input.website || !(Number(input.elapsed) >= 3)) return { ok: true };

  const type = String(input.type || '');
  const message = cleanText_(input.message);
  const length = Array.from(message).length;
  if (!Object.prototype.hasOwnProperty.call(TYPES, type)) return { ok: false, error: 'กรุณาเลือกประเภทเรื่อง' };
  if (length < MESSAGE_MIN) return { ok: false, error: 'ข้อความสั้นเกินไป (อย่างน้อย ' + MESSAGE_MIN + ' ตัวอักษร)' };
  if (length > MESSAGE_MAX) return { ok: false, error: 'ข้อความยาวเกินไป (ไม่เกิน ' + MESSAGE_MAX + ' ตัวอักษร)' };

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let item;
  try {
    const p = props_();
    const hour = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:00');
    const hits = p.getProperty('RATE_HOUR') === hour ? Number(p.getProperty('RATE_HITS')) + 1 : 1;
    if (hits > SUBMIT_PER_HOUR) return { ok: false, error: 'ขณะนี้มีการส่งเรื่องจำนวนมาก กรุณาลองใหม่ในอีกสักครู่' };
    const id = Number(p.getProperty('LAST_ID') || 0) + 1;

    // ' นำหน้า = บังคับเป็นข้อความ กันการฝังสูตร (=IMPORTXML ฯลฯ) ผ่านฟอร์ม
    const sh = sheet_(SHEET_FEEDBACK);
    sh.appendRow([id, hour, TYPES[type].label, "'" + message, STATUSES[0], '', 'ยัง']);
    SpreadsheetApp.flush();
    p.setProperties({ RATE_HOUR: hour, RATE_HITS: String(hits), LAST_ID: String(id) });
    item = { id: id, type: TYPES[type], message: message };
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_MODE === 'instant') {
    try {
      if (lineSendToAll_([flexOne_(item)])) markNotified_([item.id]);
    } catch (err) {
      console.error('notify: ' + err.message);   // notifyPending จะส่งซ้ำให้
    }
  }
  return { ok: true };
}

/** เรียกจาก trigger ทุกชั่วโมง */
function notifyPending() {
  const sh = sheet_(SHEET_FEEDBACK);
  if (sh.getLastRow() < 2) return;
  const thisHour = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:00');
  const byLabel = {};
  Object.keys(TYPES).forEach((k) => { byLabel[TYPES[k].label] = TYPES[k]; });

  const items = sh.getRange(2, 1, sh.getLastRow() - 1, COL_NOTIFIED).getValues()
    .filter((r) => r[6] === 'ยัง')
    // โหมดทันที: เว้นเรื่องของชั่วโมงนี้ไว้ เพราะอาจกำลังแจ้งอยู่ (กันแจ้งซ้ำ)
    .filter((r) => NOTIFY_MODE !== 'instant' || hourText_(r[1]) !== thisHour)
    .map((r) => ({ id: r[0], type: byLabel[r[2]] || { label: r[2], noun: r[2], color: '#4B5320' }, message: String(r[3]) }));
  if (!items.length) return;
  const message = items.length === 1 ? flexOne_(items[0]) : flexDigest_(items);
  if (lineSendToAll_([message])) markNotified_(items.map((i) => i.id));
}

/** หาแถวจากเลขที่ทุกครั้ง เพราะผู้บังคับบัญชาอาจเรียงหรือลบแถวระหว่างนั้น */
function markNotified_(ids) {
  const sh = sheet_(SHEET_FEEDBACK);
  const all = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues();
  all.forEach((r, i) => {
    if (ids.indexOf(r[0]) !== -1) sh.getRange(i + 2, COL_NOTIFIED).setValue('แล้ว');
  });
}

/* ───────────── LINE webhook: ลงทะเบียนผู้รับแจ้งเตือนเท่านั้น ───────────── */

/**
 * Apps Script อ่าน header X-Line-Signature ไม่ได้ จึงยืนยันด้วยกุญแจลับใน URL (?k=) แทน
 * ตอบด้วย HtmlService เพราะ ContentService ตอบ 302 ซึ่ง LINE ถือว่าไม่สำเร็จ
 */
function handleWebhook_(e) {
  const key = props_().getProperty('WEBHOOK_KEY');
  if (key && e.parameter.k === key) {
    let events = [];
    try { events = JSON.parse(e.postData.contents).events || []; } catch (_) { /* ไม่ใช่ข้อมูลจาก LINE */ }
    events.forEach((ev) => {
      try { handleEvent_(ev); } catch (err) { console.error('webhook: ' + err.message); }
    });
  }
  return HtmlService.createHtmlOutput('OK');
}

function handleEvent_(ev) {
  const src = ev.source || {};
  const target = src.groupId || src.roomId || src.userId || '';

  if (ev.type === 'join') {
    lineReply_(ev.replyToken, 'ถ้ากลุ่มนี้เป็นกลุ่มผู้บังคับบัญชาที่ต้องการรับแจ้งเตือน ให้พิมพ์: ลงทะเบียน <รหัสลงทะเบียน>');
    return;
  }
  if (ev.type !== 'message' || !ev.message || ev.message.type !== 'text' || !target) return;
  const text = ev.message.text.trim();

  const m = text.match(/^(?:ลงทะเบียน|register)\s+(\S+)$/i);
  if (m) {
    const code = props_().getProperty('REGISTER_CODE');
    if (!code || m[1].toUpperCase() !== code) {
      lineReply_(ev.replyToken, '❌ รหัสลงทะเบียนไม่ถูกต้อง');
      return;
    }
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (recipientIds_().indexOf(target) === -1) {
        sheet_(SHEET_RECIPIENTS).appendRow([target, src.type, "'" + lineName_(src),
          Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd')]);
      }
    } finally {
      lock.releaseLock();
    }
    lineReply_(ev.replyToken, '✅ ลงทะเบียนรับแจ้งเตือนเรียบร้อย\n\nพิมพ์ "ยกเลิกแจ้งเตือน" เมื่อต้องการหยุดรับ');
    return;
  }

  if (/^(?:ยกเลิกแจ้งเตือน|ยกเลิกการแจ้งเตือน|unregister)$/i.test(text)) {
    const row = recipientIds_().indexOf(target);
    if (row !== -1) {
      sheet_(SHEET_RECIPIENTS).deleteRow(row + 2);
      lineReply_(ev.replyToken, '🔕 ยกเลิกการแจ้งเตือนแล้ว');
    }
  }
  // ข้อความอื่นๆ: ไม่บันทึก ไม่ตอบ
}

/* ───────────── LINE Messaging API ───────────── */

function lineRequest_(method, path, body) {
  const token = props_().getProperty('LINE_TOKEN');
  if (!token) {
    console.error('ยังไม่ได้ใส่ LINE token');
    return { status: 0, body: {} };
  }
  const opt = { method: method, headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true };
  if (body) {
    opt.contentType = 'application/json';
    opt.payload = JSON.stringify(body);
  }
  const res = UrlFetchApp.fetch('https://api.line.me' + path, opt);
  const status = res.getResponseCode();
  if (status >= 400) console.error('LINE ' + path.split('/').slice(0, 5).join('/') + ' → HTTP ' + status + ' ' + res.getContentText());
  let data = {};
  try { data = JSON.parse(res.getContentText()); } catch (_) { /* ไม่ใช่ JSON */ }
  return { status: status, body: data };
}

function lineText_(text) { return { type: 'text', text: text }; }

function lineReply_(replyToken, text) {
  if (replyToken) lineRequest_('post', '/v2/bot/message/reply', { replyToken: replyToken, messages: [lineText_(text)] });
}

function lineName_(src) {
  if (src.type === 'group') return lineRequest_('get', '/v2/bot/group/' + src.groupId + '/summary').body.groupName || '';
  if (src.type === 'user') return lineRequest_('get', '/v2/bot/profile/' + src.userId).body.displayName || '';
  return '';
}

/** คืน true ถ้าส่งสำเร็จอย่างน้อย 1 ปลายทาง */
function lineSendToAll_(messages) {
  let ok = false;
  recipientIds_().filter(String).forEach((id) => {
    if (lineRequest_('post', '/v2/bot/message/push', { to: id, messages: messages }).status === 200) ok = true;
  });
  return ok;
}

function flexBubble_(title, color, contents) {
  return {
    type: 'flex',
    altText: title + ' (ไม่ระบุตัวตน)',
    contents: {
      type: 'bubble',
      header: {
        type: 'box', layout: 'vertical', backgroundColor: color, paddingAll: '16px',
        contents: [
          { type: 'text', text: APP_NAME, size: 'xs', color: '#EDEAD9CC' },
          { type: 'text', text: title, size: 'lg', weight: 'bold', color: '#FFFFFF', wrap: true },
        ],
      },
      body: {
        type: 'box', layout: 'vertical', paddingAll: '16px', spacing: 'md',
        contents: contents.concat([{ type: 'text', text: 'ผู้ส่ง: ไม่ระบุตัวตน', size: 'xs', color: '#5B6461' }]),
      },
      footer: {
        type: 'box', layout: 'vertical', paddingAll: '12px',
        contents: [{
          type: 'button', style: 'primary', color: color, height: 'sm',
          // เปิดนอก LINE เพื่อใช้บัญชี Google ที่ล็อกอินไว้ในเครื่อง
          action: { type: 'uri', label: 'เปิดอ่านรายละเอียด', uri: 'https://docs.google.com/spreadsheets/d/' + props_().getProperty('SHEET_ID') + '/edit?openExternalBrowser=1' },
        }],
      },
    },
  };
}

function flexOne_(item) {
  const text = INCLUDE_PREVIEW ? preview_(item.message, PREVIEW_CHARS) : 'แตะปุ่มด้านล่างเพื่อเปิดอ่านรายละเอียด';
  return flexBubble_('มี' + item.type.noun + 'ใหม่', item.type.color, [
    { type: 'text', text: 'เรื่อง #' + item.id, size: 'xs', color: '#8A8F8D' },
    { type: 'text', text: text, size: 'sm', wrap: true, color: '#3C4744' },
  ]);
}

function flexDigest_(items) {
  const lines = items.slice(0, 6).map((i) => ({
    type: 'text', size: 'sm', wrap: true, color: '#18221F',
    text: '#' + i.id + ' ' + i.type.label + (INCLUDE_PREVIEW ? ' · ' + preview_(i.message, 40) : ''),
  }));
  if (items.length > 6) lines.push({ type: 'text', text: 'และอีก ' + (items.length - 6) + ' รายการ', size: 'sm', color: '#8A8F8D' });
  return flexBubble_('มีเรื่องใหม่ ' + items.length + ' รายการ', '#2B3018', lines);
}

/* ───────────── ตัวช่วย ───────────── */

function props_() { return PropertiesService.getScriptProperties(); }

function json_(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_(name) {
  const sh = SpreadsheetApp.openById(props_().getProperty('SHEET_ID')).getSheetByName(name);
  if (!sh) throw new Error('ไม่พบแท็บ ' + name);
  return sh;
}

function ensureSheet_(ss, name, headers) {
  const sh = ss.getSheetByName(name) || ss.insertSheet(name);
  sh.getRange(1, 1, 1, headers.length).setValues([headers])
    .setFontWeight('bold').setBackground('#2B3018').setFontColor('#FFFFFF');
  sh.setFrozenRows(1);
  return sh;
}

function recipientIds_() {
  const sh = sheet_(SHEET_RECIPIENTS);
  const n = sh.getLastRow() - 1;
  return n > 0 ? sh.getRange(2, 1, n, 1).getValues().map((r) => String(r[0]).trim()) : [];
}

function hourText_(v) {
  return v instanceof Date ? Utilities.formatDate(v, TIMEZONE, 'yyyy-MM-dd HH:00') : String(v);
}

function cleanText_(s) {
  return String(s === undefined || s === null ? '' : s)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim();
}

function preview_(s, n) {
  const a = Array.from(s.replace(/\s+/g, ' ').trim());
  return a.length > n ? a.slice(0, n).join('').trim() + '…' : a.join('');
}

function randomKey_(n) {
  let s = '';
  while (s.length < n) s += Utilities.getUuid().replace(/-/g, '');
  return s.slice(0, n);
}
