// สร้างข้อมูล EMVCo สำหรับ PromptPay (Thai QR Payment)
function crc16(str) {
  let crc = 0xFFFF;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

const tlv = (tag, value) => tag + String(value.length).padStart(2, '0') + value;

// ชนิดของเลขที่รับ: เบอร์มือถือ 10 หลัก, เลขบัตรประชาชน/ภาษี 13 หลัก, e-Wallet 15 หลัก
function promptPayTarget(input) {
  const id = String(input).replace(/\D/g, '');
  if (/^0\d{9}$/.test(id)) return { type: 'phone', sub: '01', value: '0066' + id.slice(1) };
  if (/^\d{13}$/.test(id)) return { type: 'national', sub: '02', value: id };
  if (/^\d{15}$/.test(id)) return { type: 'ewallet', sub: '03', value: id };
  return null;
}

// amount: ตัวเลข > 0 หรือว่าง/0 = ไม่ระบุยอด
function promptPayPayload(input, amount) {
  const t = promptPayTarget(input);
  if (!t) throw new Error('เลขพร้อมเพย์ไม่ถูกต้อง');
  const amt = amount === '' || amount == null ? 0 : Math.round(Number(amount) * 100) / 100;
  if (!Number.isFinite(amt) || amt < 0 || amt > 9999999999.99) throw new Error('ยอดเงินไม่ถูกต้อง');
  const body =
    tlv('00', '01') +
    tlv('01', amt > 0 ? '12' : '11') +
    tlv('29', tlv('00', 'A000000677010111') + tlv(t.sub, t.value)) +
    tlv('53', '764') +
    (amt > 0 ? tlv('54', amt.toFixed(2)) : '') +
    tlv('58', 'TH') +
    '6304';
  return body + crc16(body);
}

if (typeof module !== 'undefined') module.exports = { crc16, promptPayTarget, promptPayPayload };
