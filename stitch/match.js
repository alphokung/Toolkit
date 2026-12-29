// หาส่วนที่ซ้ำกันระหว่างภาพแคปจอ 2 ภาพที่เลื่อนต่อกัน
// ย่อแต่ละแถวพิกเซลเป็นค่าเฉลี่ย COLS ช่อง แล้วหาระยะเลื่อน d ที่ทำให้แถว y ของภาพล่าง ตรงกับแถว y+d ของภาพบน
// หาเป็น "ช่วงที่ตรงกันต่อเนื่อง" จึงไม่ต้องรู้ว่าแถบหัว/แถบล่างของแอปสูงเท่าไร
const COLS = 32;

// data: RGBA ของแถบภาพกว้าง w สูง h, เขียนผลลงแถวที่ y0 เป็นต้นไป
function addRows(sig, data, w, h, y0) {
  const x0 = Math.floor(w * .03), span = w - x0 * 2;   // ตัดขอบซ้ายขวาออก กันแถบเลื่อน (scrollbar)
  const edge = Array.from({ length: COLS + 1 }, (_, c) => x0 + Math.floor(span * c / COLS));
  for (let y = 0; y < h; y++) {
    const at = (y0 + y) * COLS;
    let mean = 0;
    for (let c = 0; c < COLS; c++) {
      let s = 0;
      for (let x = edge[c], p = (y * w + x) * 4; x < edge[c + 1]; x++, p += 4) s += data[p] * .3 + data[p + 1] * .59 + data[p + 2] * .11;
      mean += sig.v[at + c] = s / Math.max(1, edge[c + 1] - edge[c]);
    }
    mean /= COLS;
    let info = 0;
    for (let c = 0; c < COLS; c++) info += Math.abs(sig.v[at + c] - mean);
    sig.mean[y0 + y] = mean; sig.info[y0 + y] = info;
  }
}
const newSig = h => ({ h, v: new Float32Array(h * COLS), mean: new Float32Array(h), info: new Float32Array(h) });

const BLANK = COLS * 1.5;   // แถวที่แทบไม่มีรายละเอียด (พื้นหลังล้วน)

// คะแนนแถว: >0 ตรงกัน, 0 แถวว่างทั้งคู่, <0 ไม่ตรง
function rowScore(a, b, ya, yb) {
  const ia = a.info[ya], ib = b.info[yb], dm = Math.abs(a.mean[ya] - b.mean[yb]);
  if (ia < BLANK && ib < BLANK) return dm < 6 ? 0 : -3;
  const limit = COLS * 2 + .25 * Math.max(ia, ib);
  if (dm * COLS > limit) return -3;
  let sad = 0;
  for (let c = 0, p = ya * COLS, q = yb * COLS; c < COLS; c++) {
    sad += Math.abs(a.v[p + c] - b.v[q + c]);
    if (sad > limit) return -3;
  }
  return 1.05 - sad / limit;
}

// คืน { d, y0, y1, score } (y0..y1 คือช่วงแถวของภาพล่างที่ตรงกัน) หรือ null ถ้าไม่พบ
function findOverlap(a, b, width) {
  const need = Math.max(24, width * .08);
  let best = null;
  const run = d => {
    const n = Math.min(b.h, a.h - d);
    // แถบหัว/แถบล่างของแอปกินที่ได้ไม่เกิน 20% ของจอ แถวระหว่างนั้นต้องตรงกันเป็นส่วนใหญ่
    // ไม่อย่างนั้นข้อความสั้นๆ ที่ซ้ำกัน (เช่น "โอเค") จะถูกนับว่าเป็นรอยต่อ
    const from = b.h * .2, to = n - a.h * .2;
    let cur = 0, start = 0, top = null, good = 0, bad = 0;
    for (let y = 0; y < n; y++) {
      const s = rowScore(a, b, y + d, y);
      if (y >= from && y < to) { if (s > 0) good++; else if (s < 0) bad++; }
      cur += s;
      if (cur <= 0) { cur = 0; start = y + 1; }
      else if (!top || cur > top.score) top = { d, y0: start, y1: y + 1, score: cur };
    }
    if (top && bad <= good * .5 && (!best || top.score > best.score)) best = top;
  };
  // d = 0 แถบหัวกับแถบล่างของแอปตรงกันเสมอ จึงนับเฉพาะเมื่อภาพซ้ำกันแทบทั้งภาพ
  const m = Math.min(a.h, b.h);
  let info = 0, bad = 0;
  for (let y = Math.floor(m * .06); y < m; y++) { const s = rowScore(a, b, y, y); if (s) info++; if (s < 0) bad++; }
  if (info > need && bad < info * .02) return { d: 0, y0: Math.floor(m * .06), y1: m, score: info };
  for (let d = 4; d < a.h - need; d++) run(d);
  return best && best.score >= need ? best : null;
}

// เลือกแนวตัด (แถวของภาพล่าง) ใกล้กลางช่วงที่ซ้ำ และเลือกแถวว่างก่อน เพื่อไม่ตัดกลางตัวหนังสือ
function pickSeam(b, m) {
  const mid = (m.y0 + m.y1) / 2, reach = (m.y1 - m.y0) * .3;
  let seam = Math.round(mid), low = Infinity;
  for (let y = Math.ceil(mid - reach); y <= mid + reach; y++) {
    const cost = Math.max(b.info[y] || 0, BLANK / 4) + Math.abs(y - mid) / (reach + 1) * 8;
    if (cost < low) { low = cost; seam = y; }
  }
  return seam;
}

if (typeof module !== 'undefined') module.exports = { newSig, addRows, findOverlap, pickSeam };
