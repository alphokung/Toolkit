const $ = id => document.getElementById(id);
const icon = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const MODES = {
  scroll: 'สำหรับแชตหรือหน้าเว็บที่แคปไล่ลงมา ระบบจะตัดส่วนที่ซ้ำกันให้',
  stack: 'ต่อภาพจากบนลงล่างโดยไม่ตัดอะไรออก',
  row: 'วางภาพข้างกันจากซ้ายไปขวา'
};
const st = { items: [], mode: 'scroll', gap: 0, bg: '#ffffff', fmt: 'png' };
const joints = new Map();   // "idบน-idล่าง" -> { auto, seam, manual, swapped }
let nextId = 1, job = 0, busy = false, made = null, editing = null;

function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2800); }
const pause = () => new Promise(r => setTimeout(r));

/* ---------- เพิ่ม / จัดลำดับภาพ ---------- */
async function addFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|hei[cf])$/i.test(f.name));
  if (!list.length) return toast('เลือกได้เฉพาะไฟล์รูปภาพ');
  let failed = 0;
  for (const f of list) {
    const img = new Image(), url = URL.createObjectURL(f);
    img.src = url;
    try { await img.decode(); st.items.push({ id: nextId++, img, url, w: img.naturalWidth, h: img.naturalHeight }); }
    catch { URL.revokeObjectURL(url); failed++; }
  }
  if (failed) toast(`เปิดไม่ได้ ${failed} ภาพ`);
  await update();
  // แกลเลอรีบางเครื่องส่งภาพใหม่สุดมาก่อน ถ้าทุกรอยต่อสลับกันหมดให้กลับลำดับเลย
  if (!busy && st.mode === 'scroll' && st.items.length > 1 && st.items.slice(1).every((_, i) => joints.get(keyOf(i))?.swapped)) {
    st.items.reverse(); toast('กลับลำดับภาพให้แล้ว'); update();
  }
}
function removeItem(i) { URL.revokeObjectURL(st.items.splice(i, 1)[0].url); update(); }
function swap(i, j) { [st.items[i], st.items[j]] = [st.items[j], st.items[i]]; update(); }

function drawStrip() {
  const ul = $('strip'), n = st.items.length;
  ul.replaceChildren(...st.items.map((it, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<div class="shot"><img alt="ภาพที่ ${i + 1}"><i>${i + 1}</i><button type="button" data-a="del" aria-label="ลบภาพที่ ${i + 1}">${icon('close')}</button></div>
      <div class="move"><button type="button" data-a="prev" aria-label="เลื่อนภาพที่ ${i + 1} ไปก่อนหน้า" ${i ? '' : 'disabled'}>${icon('arrow_back')}</button><button type="button" data-a="next" aria-label="เลื่อนภาพที่ ${i + 1} ไปถัดไป" ${i < n - 1 ? '' : 'disabled'}>${icon('arrow_forward')}</button></div>`;
    li.querySelector('img').src = it.url;
    li.onclick = e => {
      const a = e.target.closest('button')?.dataset.a;
      if (a === 'del') removeItem(i); else if (a === 'prev') swap(i, i - 1); else if (a === 'next') swap(i, i + 1);
    };
    return li;
  }));
  const add = document.createElement('li'); add.className = 'addmore';
  add.innerHTML = `<button type="button">${icon('add_photo_alternate')}เพิ่มภาพ</button>`;
  add.firstChild.onclick = () => $('file').click();
  ul.append(add);
}

/* ---------- หาส่วนซ้ำ ---------- */
const baseWidth = () => Math.max(...st.items.map(i => i.w));
const heightAt = (it, W) => Math.round(it.h * W / it.w);

function signature(it, W) {
  if (it.sig && it.sigW === W) return it.sig;
  const H = heightAt(it, W), sig = newSig(H), step = 256;
  const c = document.createElement('canvas'); c.width = W; c.height = step;
  const x = c.getContext('2d', { willReadFrequently: true });
  for (let y = 0; y < H; y += step) {
    const h = Math.min(step, H - y);
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, step);
    x.drawImage(it.img, 0, -y, W, H);
    addRows(sig, x.getImageData(0, 0, W, h).data, W, h, y);
  }
  c.width = 0;
  it.sigW = W;
  return it.sig = sig;
}
const keyOf = i => st.items[i].id + '-' + st.items[i + 1].id + '@' + baseWidth();

async function update() {
  const me = ++job;
  made = null;
  const has = st.items.length > 0;
  $('empty').hidden = has; $('work').hidden = !has;
  if (!has) return;
  $('count').textContent = st.items.length + ' ภาพ';
  $('reverse').hidden = st.items.length < 2;
  drawStrip(); drawModes();
  if (st.mode === 'scroll') {
    setBusy(true);
    const W = baseWidth();
    for (let i = 0; i < st.items.length - 1; i++) {
      const k = keyOf(i);
      if (joints.has(k)) continue;
      $('status').textContent = `กำลังหาส่วนที่ซ้ำกัน ${i + 1}/${st.items.length - 1}`;
      await pause(); if (me !== job) return;
      const a = signature(st.items[i], W), b = signature(st.items[i + 1], W);
      await pause(); if (me !== job) return;
      const auto = findOverlap(a, b, W);
      let swapped = false;
      if (!auto) { await pause(); if (me !== job) return; swapped = !!findOverlap(b, a, W); }
      joints.set(k, { auto, seam: auto ? pickSeam(b, auto) : 0, manual: null, swapped });
    }
  }
  if (me !== job) return;
  setBusy(false);
  drawStage();
}
function setBusy(b) { busy = b; $('save').disabled = $('share').disabled = b; $('stage').style.opacity = b ? .4 : 1; }

/* ---------- คำนวณตำแหน่ง ---------- */
// คืนรายการ { it, x, y, w, h, top } โดย top คือจำนวนแถวที่ตัดออกจากหัวภาพ
function layout() {
  const n = st.items.length, out = [];
  if (st.mode === 'row') {
    const H = Math.max(...st.items.map(i => i.h)); let x = 0;
    for (const it of st.items) { const w = Math.round(it.w * H / it.h); out.push({ it, x, y: 0, w, h: H, full: H, top: 0 }); x += w + gapPx(H); }
    return { W: x - gapPx(H), H, parts: out };
  }
  const W = baseWidth(), gap = st.mode === 'stack' ? gapPx(W) : 0;
  let y = 0, top = 0;
  for (let i = 0; i < n; i++) {
    const it = st.items[i], full = heightAt(it, W);
    let end = full, next = 0;
    if (st.mode === 'scroll' && i < n - 1) {
      const j = joints.get(keyOf(i));
      if (j.manual) { end = full - j.manual.a; next = j.manual.b; }
      else if (j.auto) { end = Math.max(j.seam + j.auto.d, top); next = end - j.auto.d; }
    }
    const h = Math.max(0, end - top);
    out.push({ it, x: 0, y, w: W, h, full, top });
    y += h + gap; top = Math.min(next, heightAt(st.items[Math.min(i + 1, n - 1)], W));
  }
  return { W, H: y - gap, parts: out };
}
const gapPx = size => Math.round(size * st.gap);

/* ---------- ตัวอย่าง ---------- */
function drawStage() {
  const L = layout(), box = $('stage'), n = st.items.length;
  box.className = 'stage ' + (st.mode === 'row' ? 'row' : st.mode === 'stack' ? 'col stack' : 'col');
  box.style.background = st.bg;
  box.style.gap = st.mode === 'row' ? gapPx(L.H) / L.W * 100 + '%' : '';
  const kids = [];
  L.parts.forEach((p, i) => {
    const s = document.createElement('div'); s.className = 'slice';
    s.style.aspectRatio = `${p.w} / ${Math.max(p.h, .01)}`;
    if (st.mode === 'row') s.style.flex = `${p.w} 1 0`;
    if (st.mode === 'stack' && i) s.style.marginTop = gapPx(L.W) / L.W * 100 + '%';
    const im = new Image(); im.src = p.it.url; im.alt = '';
    if (st.mode === 'scroll') im.style.top = -p.top / Math.max(p.h, 1) * 100 + '%';
    s.append(im); kids.push(s);
    if (st.mode === 'scroll' && i < n - 1) {
      const j = joints.get(keyOf(i)), ok = j.auto || j.manual;
      const d = document.createElement('div'); d.className = 'joint' + (ok ? '' : ' warn');
      d.innerHTML = `<button type="button">${icon(ok ? 'check' : 'tune')}${j.manual ? 'ปรับเอง' : ok ? 'ต่อแล้ว' : j.swapped ? 'ลำดับสลับกัน' : 'ปรับรอยต่อ'}</button>`;
      d.firstChild.setAttribute('aria-label', `รอยต่อภาพที่ ${i + 1} กับ ${i + 2}`);
      d.firstChild.onclick = () => openJoint(i);
      kids.push(d);
    }
  });
  box.replaceChildren(...kids);
  const f = outScale(L), size = `${Math.round(L.W * f)} × ${Math.round(L.H * f)} พิกเซล`;
  let msg = size + (f < 1 ? ' (ย่อลงเพราะภาพยาวเกินที่เครื่องรองรับ)' : '');
  if (st.mode === 'scroll' && n > 1) {
    const bad = st.items.slice(1).filter((_, i) => { const j = joints.get(keyOf(i)); return !j.auto && !j.manual; }).length;
    if (bad) msg = `ไม่พบส่วนที่ซ้ำกัน ${bad} จุด แตะปุ่มที่รอยต่อเพื่อปรับเอง`;
  } else if (n === 1) msg = 'เพิ่มอีกอย่างน้อย 1 ภาพเพื่อต่อกัน';
  $('status').textContent = msg;
}

/* ---------- ปรับรอยต่อเอง ---------- */
function openJoint(i) {
  const L = layout(), a = L.parts[i], b = L.parts[i + 1], j = joints.get(keyOf(i));
  editing = { i, j, a, b };
  $('imgA').src = a.it.url; $('imgB').src = b.it.url;
  $('cutA').max = a.full - a.top - 1; $('cutB').max = b.full - 1;
  $('cutA').value = a.full - a.top - a.h; $('cutB').value = b.top;
  $('reset').hidden = !j.manual;
  $('swapjoint').hidden = !j.swapped;
  $('jtitle').textContent = `รอยต่อภาพที่ ${i + 1} กับ ${i + 2}`;
  $('joint').showModal(); showJoint();
}
function showJoint() {
  const { a, b } = editing, k = $('imgA').parentNode.clientWidth / a.w;
  $('imgA').style.bottom = -$('cutA').value * k + 'px';
  $('imgB').style.top = -$('cutB').value * k + 'px';
  $('outA').textContent = $('cutA').value + ' พิกเซล'; $('outB').textContent = $('cutB').value + ' พิกเซล';
}
for (const id of ['cutA', 'cutB']) $(id).oninput = showJoint;
const setCut = (id, v) => { $(id).value = Math.round(v); showJoint(); };   // input range จำกัดค่าให้อยู่ใน min..max เอง

// แตะ = ทีละ 1 พิกเซล, กดค้าง = เลื่อนต่อเนื่องและเร็วขึ้นเรื่อยๆ
for (const b of document.querySelectorAll('[data-step]')) {
  const id = b.dataset.for, dir = +b.dataset.step;
  let timer = 0, held = false;
  const stop = () => { clearTimeout(timer); timer = 0; };
  b.onpointerdown = () => {
    stop(); held = false; let n = 0;
    const tick = () => { held = true; setCut(id, +$(id).value + dir * Math.min(20, 1 + Math.floor(n++ / 8) * 2)); timer = setTimeout(tick, 50); };
    timer = setTimeout(tick, 350);
  };
  b.onpointerup = b.onpointercancel = b.onpointerleave = stop;
  b.oncontextmenu = e => e.preventDefault();
  b.onclick = () => { if (!held) setCut(id, +$(id).value + dir); held = false; };
}
// ลากภาพในกรอบด้วยนิ้วหรือเมาส์ ภาพเลื่อนตามนิ้ว
for (const [pane, id, dir] of [['paneA', 'cutA', 1], ['paneB', 'cutB', -1]]) {
  const el = $(pane); let from = null;
  el.onpointerdown = e => { if (from) return; from = { p: e.pointerId, y: e.clientY, v: +$(id).value }; el.setPointerCapture(e.pointerId); };
  el.onpointermove = e => { if (from?.p === e.pointerId) setCut(id, from.v + dir * (e.clientY - from.y) * editing.a.w / el.clientWidth); };
  el.onpointerup = el.onpointercancel = e => { if (from?.p === e.pointerId) from = null; };
}
$('swapjoint').onclick = () => { $('joint').close(); swap(editing.i, editing.i + 1); toast('สลับลำดับภาพให้แล้ว'); };
$('apply').onclick = () => { editing.j.manual = { a: +$('cutA').value, b: +$('cutB').value }; made = null; $('joint').close(); drawStage(); };
$('reset').onclick = () => { editing.j.manual = null; made = null; $('joint').close(); drawStage(); };
$('closejoint').onclick = () => $('joint').close();
// ปิดเมื่อแตะนอกแผ่นเท่านั้น (แตะช่องว่างในแผ่น target ก็เป็น dialog เหมือนกัน จึงต้องดูตำแหน่ง)
$('joint').onpointerdown = e => { if (e.target === $('joint') && e.clientY < $('joint').getBoundingClientRect().top) $('joint').close(); };

/* ---------- สร้างไฟล์ ---------- */
// iOS จำกัด canvas ที่ราว 16.7 ล้านพิกเซล เบราว์เซอร์อื่นรับได้มากกว่า
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const MAX_AREA = IOS ? 16700000 : 120000000, MAX_SIDE = IOS ? 16384 : 32000;
const outScale = L => Math.min(1, Math.sqrt(MAX_AREA / (L.W * L.H)), MAX_SIDE / L.W, MAX_SIDE / L.H);

async function render() {
  if (made) return made;
  const L = layout(), f = outScale(L), c = document.createElement('canvas');
  c.width = Math.floor(L.W * f); c.height = Math.floor(L.H * f);
  const x = c.getContext('2d');
  if (!x) throw new Error('canvas');
  x.imageSmoothingQuality = 'high';
  x.fillStyle = st.bg; x.fillRect(0, 0, c.width, c.height);
  for (const p of L.parts) {
    if (p.h <= 0) continue;
    // ปัดขอบเป็นพิกเซลเต็ม ไม่ให้เกิดเส้นบางๆ ที่รอยต่อ
    const x0 = Math.round(p.x * f), y0 = Math.round(p.y * f), x1 = Math.round((p.x + p.w) * f), y1 = Math.round((p.y + p.h) * f);
    const r = p.it.h / p.full;
    x.drawImage(p.it.img, 0, p.top * r, p.it.w, p.h * r, x0, y0, x1 - x0, y1 - y0);
  }
  const type = st.fmt === 'png' ? 'image/png' : 'image/jpeg';
  const blob = await new Promise(r => c.toBlob(r, type, .92));
  c.width = 0;
  if (!blob) throw new Error('blob');
  const d = new Date(), z = v => String(v).padStart(2, '0');
  const name = `merge-${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${st.fmt}`;
  return made = new File([blob], name, { type });
}
async function output(fn) {
  if (busy) return;
  setBusy(true);
  try { await pause(); await fn(await render()); }
  catch (e) {
    if (e.name === 'NotAllowedError') toast('รูปพร้อมแล้ว แตะแชร์อีกครั้ง');
    else if (e.name !== 'AbortError') toast('สร้างรูปไม่สำเร็จ ลองลดจำนวนภาพ');
  }
  setBusy(false);
}
$('save').onclick = () => output(file => {
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast('บันทึกรูปแล้ว');
});
if (navigator.canShare?.({ files: [new File([''], 'a.png', { type: 'image/png' })] })) {
  $('share').hidden = false;
  $('share').onclick = () => output(file => navigator.share({ files: [file] }));
}

/* ---------- ตัวเลือก ---------- */
function drawModes() {
  for (const g of document.querySelectorAll('.seg')) for (const b of g.children) b.setAttribute('aria-pressed', String(st[g.dataset.k]) === b.dataset.v);
  $('modehint').textContent = MODES[st.mode];
  for (const o of document.querySelectorAll('.nogap')) o.hidden = st.mode === 'scroll';
}
for (const g of document.querySelectorAll('.seg')) g.onclick = e => {
  const v = e.target.closest('button')?.dataset.v; if (v == null) return;
  st[g.dataset.k] = g.dataset.k === 'gap' ? +v : v;
  update();
};
$('reverse').onclick = () => { st.items.reverse(); update(); };
$('clear').onclick = () => { st.items.forEach(i => URL.revokeObjectURL(i.url)); st.items = []; joints.clear(); update(); };
$('pick').onclick = () => $('file').click();
$('file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; if (f.length) addFiles(f); };
addEventListener('paste', e => { const f = [...e.clipboardData.files]; if (f.length) addFiles(f); });
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });
