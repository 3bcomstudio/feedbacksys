# ติดตั้งแบบ GitHub Pages + Google Sheet + LINE

```
Rich menu ใน LINE → ฟอร์มบน GitHub Pages → Apps Script → Google Sheet
                                                      └→ แจ้งเตือนผู้บังคับบัญชาใน LINE
```

แบบนี้ไม่ใช้ PHP, MySQL หรือหน้า `/admin` ผู้บังคับบัญชาอ่านเรื่อง เปลี่ยนสถานะ และจดบันทึกใน Google Sheet โดยตรง

## 1) Google Sheet

1. สร้าง Google Sheet ใหม่ → **ส่วนขยาย → Apps Script**
2. ลบโค้ดเดิม วางเนื้อหาทั้งหมดของ [Code.gs](Code.gs) → บันทึก
3. กลับไปที่ Sheet แล้วรีเฟรชหน้า จะมีเมนู **กล่องรับฟัง**
4. เมนู **กล่องรับฟัง → 1. ติดตั้งครั้งแรก** แล้วอนุญาตสิทธิ์ ถ้าเมนูไม่ทำงานต่อหลังอนุญาต ให้กดอีกครั้ง
5. ใน Apps Script: **การทำให้ใช้งานได้ → การทำให้ใช้งานได้รายการใหม่ → เว็บแอป**
   - เรียกใช้ในฐานะ: **ฉัน**
   - ผู้ที่มีสิทธิ์เข้าถึง: **ทุกคน** (ไม่ใช่ “ทุกคนที่มีบัญชี Google”)
6. คัดลอก **Web app URL** ที่ลงท้าย `/exec`

ถ้าไม่มีตัวเลือก “ทุกคน” แสดงว่าผู้ดูแล Google Workspace ขององค์กรปิดไว้ ให้ใช้บัญชีอื่นหรือขอเปิดสิทธิ์

## 2) ฟอร์มบน GitHub Pages

1. ใส่ Web app URL ใน [assets/config.js](../assets/config.js) แล้ว push
   ```js
   window.APP_API_URL = 'https://script.google.com/macros/s/xxxx/exec';
   ```
2. GitHub repo → **Settings → Pages → Deploy from a branch → `main` / `(root)`**
3. ลิงก์ฟอร์มคือ `https://<ชื่อบัญชี>.github.io/<ชื่อ repo>/`

## 3) LINE

1. [LINE Developers](https://developers.line.biz/console/) → Messaging API channel → ออก **Channel access token (long-lived)**
2. ใน Sheet: **กล่องรับฟัง → 2. ใส่ LINE Channel access token**
3. ใน Sheet: **กล่องรับฟัง → 3. ดู Webhook และรหัสลงทะเบียน** แล้วตั้ง Webhook URL ใน LINE Developers เป็น
   `https://script.google.com/macros/s/xxxx/exec?k=<กุญแจ>` และเปิด **Use webhook**
4. ผู้บังคับบัญชาเพิ่มเพื่อน OA แล้วพิมพ์ `ลงทะเบียน <รหัส>` (หรือพิมพ์ในกลุ่มที่เชิญ OA เข้าไป)
5. ทดสอบด้วย **กล่องรับฟัง → 4. ส่งข้อความทดสอบเข้า LINE**

## 4) Rich menu

[LINE Official Account Manager](https://manager.line.biz/) → **ริชเมนู** → สร้าง → แอ็กชัน **ลิงก์** → วางลิงก์ฟอร์มจากข้อ 2

ห้ามใช้ LIFF URL เพราะ LIFF เข้าถึงบัญชี LINE ของผู้ส่งได้

## ข้อควรรู้

- แชร์ Sheet เฉพาะผู้บังคับบัญชาที่ต้องอ่าน ห้ามเปิดเป็น “ทุกคนที่มีลิงก์”
- ห้ามเปลี่ยนชื่อแท็บ หรือสลับและลบคอลัมน์ ส่วนการเรียงและลบแถวทำได้
- แก้ `Code.gs` แล้วต้องไปที่ **จัดการการทำให้ใช้งานได้ → แก้ไข → เวอร์ชันใหม่** URL จึงจะคงเดิม
- token และรหัสทั้งหมดอยู่ใน Script Properties ห้ามใส่ใน repo
- ปรับข้อความหรือประเภทเรื่อง ต้องแก้ให้ตรงกันทั้งใน `assets/app.js` และ `Code.gs`

## ความเป็นส่วนตัวที่ต่างจากแบบ PHP

- GitHub และ Google อาจบันทึก IP ของผู้เปิดหน้าเว็บในระบบของเขาเอง เราปิดไม่ได้ แต่เจ้าของ repo และเจ้าของ Sheet มองไม่เห็น
- ตารางเก็บเวลาเป็นรายชั่วโมง แต่ **ประวัติเวอร์ชันของ Google Sheet** และบันทึกการทำงานของ Apps Script แสดงเวลาที่เรื่องเข้ามาจริงเป็นนาที
- แจ้งเตือนทันทีก็เผยเวลาที่ส่งเช่นกัน ถ้าต้องการลด ให้ตั้ง `NOTIFY_MODE = 'batch'` ใน `Code.gs` และเปลี่ยน `notifyMode: 'instant'` เป็น `'batch'` ใน `assets/app.js`
