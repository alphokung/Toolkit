# Toolkit

เว็บเครื่องมือเล็กๆ เป็น HTML/CSS/JavaScript ล้วน ไม่มี build step (รายละเอียดใน README.md)

## กฎ (ใช้กับทุกหน้า รวมถึงหน้าใหม่)

### ฟอนต์: Anuphan เท่านั้น
- ใส่ `assets/base.css` ในทุกหน้า (ปรับ path ตามความลึกของโฟลเดอร์)
- `font-family: Anuphan, -apple-system, "Noto Sans Thai", sans-serif;`
- มีน้ำหนัก 500, 600, 700
- ข้อความที่วาดลง `<canvas>` ก็ต้องใช้ Anuphan และโหลดฟอนต์ด้วย `document.fonts.load` ก่อนวาด
- รูป og image ต้องใช้ Anuphan ด้วย

### ไอคอน: Google Material Symbols (Rounded) ห้ามใช้ Emoji
- ห้ามใช้ Emoji ในหน้าเว็บ ปุ่ม meta tag favicon canvas และ og image
- สัญลักษณ์ที่ทำหน้าที่เป็นไอคอน เช่น `← ‹ ✓ × + −` ให้ใช้ไอคอนแทน
- ใช้ `<span class="material-symbols-rounded" aria-hidden="true">ชื่อไอคอน</span>`
  โหลดจาก Google Fonts และเติมชื่อไอคอนใน `icon_names=` (เรียงตามตัวอักษร)
- ปุ่มที่มีแต่ไอคอนต้องมี `aria-label`
- favicon เป็นไฟล์ PNG ใน `_media/`
- ใช้ inline SVG ที่เป็น path ของ Material Symbols ได้ (เช่น `promptpay/`)
- ข้อยกเว้น: ข้อความล้วนที่คัดลอกไป clipboard แสดงไอคอนไม่ได้ ให้ใช้ตัวอักษรธรรมดา เช่น `•` `→`

### รูปแชร์ (Open Graph): ทุกหน้าต้องมี ในสไตล์เดียวกับ `_media/og-image.png`
- ขนาด 1200×630 เก็บใน `_media/og-<ชื่อ>.png` พื้นหลังไล่สีตามธีมของเครื่องมือ มีวงกลมจางๆ
- ซ้าย: ไอคอนในกล่องขาวมุมมน ชื่อเครื่องมือตัวใหญ่ คำอธิบาย 2 บรรทัด และป้ายข้อความ
- ขวา: การ์ดขาวเอียงเล็กน้อย แสดงตัวอย่างข้อมูลสมมติของเครื่องมือ (ห้ามใช้ข้อมูลจริง)
- ใส่ `og:image` พร้อม width, height, alt และ `twitter:card` เป็น `summary_large_image`
- ถ้าเปลี่ยนรูปโดยใช้ชื่อเดิม ให้เติม `?v=N` ใน URL เพราะแอปแชตจำรูปเก่าไว้

## การ deploy
push ขึ้น `main` แล้ว Cloudflare Pages จะขึ้นเว็บจริงทันที ห้าม push จนกว่าจะได้รับคำสั่ง
