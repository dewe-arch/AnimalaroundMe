# ชุมนุมสิ่งมีชีวิตรอบตัว — Animal around Me

เว็บสำหรับนักเรียนส่งภาพคนละ 5 ภาพ, ดูแกลเลอรี่รวม และหน้าครูสำหรับเพิ่ม/ลบนักเรียนพร้อมตรวจสถานะการส่งงาน

## โครงสร้าง

- Frontend: HTML/CSS/JavaScript แบบ static ใช้กับ GitHub Pages ได้
- Database + Storage: Supabase
- Edge Functions:
  - `submit-image` คุมการอัปโหลดให้ไม่เกิน 5 ภาพ/คน
  - `teacher-admin` ตรวจรหัสครูและทำคำสั่งเพิ่ม/ลบนักเรียน

> สำคัญ: ห้ามนำ Supabase secret key ไปใส่ใน `config.js` หรือ GitHub

---

## 1) สร้าง Supabase Project

1. สร้าง Project ใหม่ใน Supabase
2. ไปที่ **SQL Editor > New query**
3. คัดลอกไฟล์ `supabase/schema.sql` แล้ว Run
4. SQL จะสร้าง
   - ตาราง `students`
   - ตาราง `submissions`
   - RLS แบบอ่านได้อย่างเดียวจากหน้าเว็บ
   - Storage bucket `animal-around-me` แบบ public สำหรับแสดงภาพ

## 2) ตั้งค่า Secret สำหรับ Edge Functions

สร้าง secret 2 ตัวใน Supabase Edge Function Secrets:

- `TEACHER_PIN` = `1234`
- `APP_SECRET_KEY` = Secret API key ของโปรเจกต์ Supabase

ห้ามใส่ `APP_SECRET_KEY` ลง GitHub เด็ดขาด

## 3) Deploy Edge Functions

ติดตั้ง Supabase CLI แล้ว login/link โปรเจกต์ จากนั้นในโฟลเดอร์โปรเจกต์รัน:

```bash
supabase functions deploy submit-image --no-verify-jwt
supabase functions deploy teacher-admin --no-verify-jwt
```

หรือใช้ `supabase/config.toml` ที่ให้มา ซึ่งกำหนด `verify_jwt = false` สำหรับ 2 function นี้ไว้แล้ว

## 4) ตั้งค่า Frontend

เปิด `config.js` แล้วแทนค่าดังนี้:

```js
window.APP_CONFIG = {
  SUPABASE_URL: "https://xxxxx.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_xxxxx",
  BUCKET_NAME: "animal-around-me"
};
```

ใช้ **Publishable key** เท่านั้น ไม่ใช้ Secret key

## 5) เปิด GitHub Pages

1. สร้าง GitHub repository
2. อัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้ขึ้น repo
3. GitHub > **Settings > Pages**
4. Source: `Deploy from a branch`
5. Branch: `main` / `(root)`
6. Save
7. รอสักครู่ GitHub จะให้ URL ของเว็บ

## การใช้งาน

### นักเรียน
1. เข้าหน้า `ส่งผลงาน`
2. เลือกชื่อตัวเอง
3. แนบภาพที่ 1–5
4. เมื่อครบ 5 ภาพ ระบบจะแสดง `ส่งครบแล้ว`

### แกลเลอรี่
หน้า `แกลเลอรี่` แสดงผลงานของทุกคนที่เริ่มส่งแล้ว สามารถกดดูภาพขนาดใหญ่ได้

### ครู
1. เข้า `หน้าครู`
2. กรอกรหัส `1234`
3. เพิ่มรายชื่อนักเรียนได้ทีละคนหรือหลายชื่อโดยขึ้นบรรทัดใหม่
4. ดูสถานะ `0/5` ถึง `5/5`
5. กรอง `ส่งครบแล้ว / ส่งบางส่วน / ยังไม่ส่ง`
6. ลบนักเรียนได้ โดยระบบลบรูปของนักเรียนคนนั้นด้วย

## หมายเหตุด้านความปลอดภัย

- Publishable key อยู่หน้าเว็บได้เมื่อกำหนด RLS ถูกต้อง
- Secret key ใช้เฉพาะ Edge Functions
- รหัสครู `1234` ถูกเก็บเป็น Secret ฝั่ง Supabase ไม่ได้เขียนค้างไว้ใน JavaScript หน้าเว็บ
- Edge Function `submit-image` เป็น public endpoint เพื่อให้นักเรียนไม่ต้องสมัครบัญชี แต่ตรวจ student id, slot, ชนิดไฟล์, ขนาดไฟล์ และจำนวนสูงสุด 5 ภาพก่อนบันทึก
- ถ้าจะเปิดใช้งานกับคนจำนวนมากนอกโรงเรียน แนะนำเปลี่ยนหน้าครูเป็น Supabase Auth แทน PIN อย่างเดียว
