# ชุมนุม Flower on Land (FOL)

เว็บ GitHub Pages + Supabase สำหรับสมาชิกชุมนุม Flower On Land (FOL)

## สิ่งที่เปลี่ยนในเวอร์ชันนี้
- เปลี่ยนชื่อเว็บเป็น **ชุมนุม Flower on Land**
- ใช้รายชื่อนักเรียนใหม่ 25 คน ภาคเรียนที่ 2 ปีการศึกษา 2569
- แสดงเลขประจำตัว ชั้น และเลขที่ในหน้าครู
- นักเรียนเลือกชื่อพร้อมชั้น/เลขที่ก่อนส่งภาพ
- ล้างข้อมูลการส่งงานเดิมในฐานข้อมูลเมื่อรัน `supabase/setup.sql`
- ใช้ Storage bucket ใหม่ชื่อ `flower-on-land` แยกจากงานเดิม

## ติดตั้ง
1. Supabase > SQL Editor > New query
2. เปิด `supabase/setup.sql` คัดลอกทั้งหมด แล้วกด Run
3. ผลลัพธ์ควรเป็น `students_count=25`, `submissions_count=0`, `bucket_ok=1`, `roster_loaded=25`
4. อัปโหลด `index.html`, `styles.css`, `app.js`, `config.js` ขึ้น GitHub ทับไฟล์เดิม
5. รอ GitHub Pages deploy แล้วรีเฟรชหน้าเว็บ

รหัสหน้าครู: `1234`

> หมายเหตุ: เว็บใหม่ไม่ใช้ bucket `animal-around-me` เดิมแล้ว ดังนั้นภาพเก่าจะไม่แสดงใน Flower on Land หากต้องการลบไฟล์เก่าจาก Storage แบบถาวร ให้ลบ bucket `animal-around-me` จาก Supabase Storage ภายหลังเมื่อแน่ใจว่าไม่ใช้แล้ว


## เวอร์ชัน 15 ภาพ
- นักเรียนส่งได้สูงสุด 15 ภาพต่อคน
- สถานะหน้าส่งงาน/หน้าครู/แกลเลอรี่ใช้ 0/15 ถึง 15/15
- เมื่อครบ 15 ภาพจะแสดง “ส่งครบแล้ว”
- ก่อนใช้กับฐานข้อมูลเดิม ให้รัน `supabase/migrate-to-15.sql` หนึ่งครั้ง

### ถ้าอัปเกรดจากเว็บ Flower on Land รุ่น 5 ภาพ
1. Supabase > SQL Editor > New query
2. รัน `supabase/migrate-to-15.sql`
3. อัปโหลด `index.html`, `app.js`, `styles.css`, `config.js` ชุดนี้ทับ GitHub เดิม
4. Hard refresh หน้าเว็บ
