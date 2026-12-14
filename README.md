# Flower on Land V3 — Admin จัดการภาพนักเรียน

เวอร์ชันนี้ต่อจาก V2 (15 ภาพ/คน) และเพิ่มในหน้าครู:
- ปุ่ม **🖼️ จัดการภาพ** ของนักเรียนแต่ละคน
- ดูภาพทั้ง 15 ช่อง
- กดขยายภาพ
- ลบภาพทีละภาพ
- หลังลบ สถานะจะลดทันที เช่น 15/15 → 14/15
- ลบทั้งไฟล์จริงใน Supabase Storage และแถวในตาราง submissions

## สำคัญ: ต้อง Deploy Edge Function 1 ตัว
การลบไฟล์ Supabase Storage ควรทำผ่าน Storage API ไม่ใช่ DELETE ตรงจาก storage.objects ดังนั้น V3 ใช้ Edge Function ชื่อ `teacher-delete-image` เพื่อเก็บสิทธิ์ Service Role ไว้ฝั่ง Supabase เท่านั้น

### วิธีง่ายผ่าน Supabase Dashboard
1. เข้า Supabase Project
2. ไป Edge Functions
3. Create a new function ชื่อ `teacher-delete-image`
4. คัดลอกโค้ดจาก `supabase/functions/teacher-delete-image/index.ts` ไปวางทั้งหมด
5. Deploy
6. ใน Function settings ให้ปิด **Verify JWT** สำหรับฟังก์ชันนี้ (ตัวฟังก์ชันตรวจรหัสครู 1234 เอง)

> ไม่ต้องนำ Service Role Key มาใส่ใน GitHub หรือส่งในแชต Supabase Edge Functions มี `SUPABASE_SERVICE_ROLE_KEY` เป็น environment secret ฝั่ง server อยู่แล้ว

### หรือใช้ Supabase CLI
```bash
supabase functions deploy teacher-delete-image --no-verify-jwt
```

## GitHub Pages
อัปโหลดไฟล์ต่อไปนี้ทับเว็บเดิม:
- index.html
- app.js
- styles.css
- config.js

จากนั้น Hard Refresh เว็บ

## การใช้งาน
หน้าครู → รหัส 1234 → ที่ตารางนักเรียนกด **จัดการภาพ** → กด **ลบภาพ** ใต้ภาพที่ต้องการ
