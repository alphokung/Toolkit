const KEY = 'harn-kha-khao-v1-house';
const MAX_PEOPLE = 50;
const fresh = () => ({
  seq: 3,
  people: [1, 2, 3].map(id => ({ id, name: '' })),
  items: []
});

function load() {
  let d = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && Array.isArray(saved.people) && saved.people.length && Array.isArray(saved.items)) d = saved;
  } catch {}
  d.items.forEach(it => { if (!d.people.some(p => p.id === it.by)) it.by = d.people[0].id; });
  return d;
}
let s = load();

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};
const nameOf = p => p.name.trim() || 'บ้านที่ ' + (s.people.indexOf(p) + 1);
const headsOf = p => p.heads || 1;
const labelOf = p => `${nameOf(p)} (${headsOf(p)} คน)`;
// น้ำหนักการหารของแต่ละบ้าน สำหรับรายการนี้
const weightOf = (it, p) => {
  if (it.drink && it.off.includes(p.id)) return 0;
  return it.drink ? Math.min(it.n?.[p.id] ?? headsOf(p), headsOf(p)) : headsOf(p);
};
const icon = name => el('span', { className: 'material-symbols-rounded', ariaHidden: 'true', textContent: name });
function counter(label, value, min, max, set) {
  const btn = (txt, d, aria) => {
    const b = el('button', { ariaLabel: aria + ' ' + label, disabled: value + d < min || value + d > max });
    b.append(icon(txt));
    b.onclick = () => set(value + d);
    return b;
  };
  return el('div', { className: 'counter' }, el('span', { textContent: label }),
    el('span', { className: 'ctl' }, btn('remove', -1, 'ลด'), el('output', { value }), btn('add', 1, 'เพิ่ม')));
}
const num = v => {
  const n = parseFloat(String(v).replace(/,/g, ''));
  return Number.isFinite(n) && n > 0 ? n : 0;
};
const satang = v => Math.round(num(v) * 100);
const baht = c => (c / 100).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const save = () => {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
};

function calculate() {
  const owe = s.people.map(() => 0);
  const paid = s.people.map(() => 0);
  const warns = [];
  let total = 0;

  s.items.forEach((it, i) => {
    const price = satang(it.price);
    if (!price) return;
    const w = s.people.map(p => weightOf(it, p));
    const who = s.people.map((p, k) => k).filter(k => w[k] > 0);
    if (!who.length) {
      warns.push(`"${it.name.trim() || 'รายการที่ ' + (i + 1)}" ยังไม่ได้เลือกบ้านที่จะหาร`);
      return;
    }
    total += price;
    paid[s.people.findIndex(p => p.id === it.by)] += price;
    const W = who.reduce((a, k) => a + w[k], 0);
    who.forEach(k => owe[k] += price * w[k] / W);
  });

  const transfers = [];
  const EPS = 1e-6; // กันความคลาดเคลื่อนของ float
  const bal = owe.map((o, k) => ({ k, v: paid[k] - o }));
  const debt = bal.filter(x => x.v < -EPS).map(x => ({ k: x.k, v: -x.v })).sort((a, b) => b.v - a.v);
  const cred = bal.filter(x => x.v > EPS).sort((a, b) => b.v - a.v);
  let a = 0, b = 0;
  while (a < debt.length && b < cred.length) {
    const amt = Math.min(debt[a].v, cred[b].v);
    transfers.push({ from: debt[a].k, to: cred[b].k, amt });
    if ((debt[a].v -= amt) < EPS) a++;
    if ((cred[b].v -= amt) < EPS) b++;
  }
  // ค่าใช้จ่ายและยอดโอนปัดขึ้นที่ทศนิยม 2 ตำแหน่ง (374.181818 -> 374.19)
  // ค่าภายในเป็นหน่วยสตางค์ ส่วนยอดรอรับ/ต้องโอนของแต่ละบ้านคิดจากยอดโอนที่ปัดแล้ว
  const ceil = x => Math.ceil(x - EPS);
  owe.forEach((x, k) => owe[k] = ceil(x));
  const net = s.people.map(() => 0);
  transfers.forEach(t => {
    t.amt = ceil(t.amt);
    net[t.from] -= t.amt;
    net[t.to] += t.amt;
  });
  return { owe, paid, net, total, transfers, warns };
}

const COLORS = ['#f0506e', '#e8710a', '#0f9d8a', '#3b6fe0', '#8b5cf6', '#c026a3', '#5b8c1a', '#9a6b4f'];
const colorOf = k => COLORS[k % COLORS.length];
function avatar(k) {
  const p = s.people[k];
  // ตัวอักษรแรกของชื่อ โดยข้ามคำว่า "บ้าน" และสระหน้าของภาษาไทย
  const base = p.name.trim().replace(/^บ้าน\s*/, '').replace(/^[เแโใไ]+/, '');
  const e = el('span', { className: 'avatar', textContent: ([...base][0] || String(k + 1)).toUpperCase() });
  e.style.setProperty('--c', colorOf(k));
  return e;
}

const itemsOf = p => s.items.filter(it => it.by === p.id && satang(it.price) && s.people.some(q => weightOf(it, q) > 0));
const itemIcon = it => it.drink ? 'sports_bar' : 'restaurant';
const itemLabel = it => it.name.trim() || (it.drink ? 'เหล้า' : 'เมนู');

function sortSummary(r) {
  const order = s.people.map((p, k) => k).sort((a, b) => r.paid[b] - r.paid[a]);
  r.transfers.sort((a, b) => order.indexOf(a.from) - order.indexOf(b.from) || order.indexOf(a.to) - order.indexOf(b.to));
  return order;
}

function renderResult() {
  const r = calculate(), out = $('result');
  out.replaceChildren();
  r.warns.forEach(w => out.append(el('p', { className: 'warn', textContent: w })));
  if (!r.total) {
    out.append(el('p', { className: 'empty', textContent: 'ใส่ราคาของเพื่อเริ่มคำนวณ' }));
    return;
  }
  const shareTitle = 'ค่าใช้จ่ายแต่ละบ้าน';
  const order = sortSummary(r);
  const heads = s.people.reduce((a, p) => a + headsOf(p), 0);

  out.append(el('div', { className: 'hero' },
    el('small', { textContent: 'ยอดรวมมื้อนี้' }),
    el('strong', { textContent: '฿' + baht(r.total) }),
    el('small', { textContent: `${s.people.length} บ้าน · ${heads} คน` })));

  out.append(el('p', { className: 'sub', textContent: '1. บ้านไหนซื้ออะไร' }));
  out.append(el('div', { className: 'bought' }, ...order.map(k => {
    const p = s.people[k];
    const items = itemsOf(p);
    const box = el('div', { className: 'shop' }, el('div', { className: 'top' },
      avatar(k), el('b', { textContent: nameOf(p) }),
      el('span', items.length ? { textContent: '฿' + baht(r.paid[k]) } : { className: 'none', textContent: 'ไม่ได้ซื้อ' })));
    if (items.length) box.append(el('ul', {}, ...items.map(it => el('li', {},
      el('span', {}, icon(itemIcon(it)), ' ' + itemLabel(it)), el('span', { textContent: '฿' + baht(satang(it.price)) })))));
    return box;
  })));

  out.append(el('p', { className: 'sub', textContent: '2. ' + shareTitle }));
  out.append(el('div', { className: 'people' }, ...order.map(k => {
    const p = s.people[k], pct = r.owe[k] / r.total * 100;
    const fill = el('i');
    fill.style.width = pct + '%';
    const bar = el('div', { className: 'bar' }, fill);
    bar.style.setProperty('--c', colorOf(k));
    const who = el('span', { className: 'who' }, el('b', { textContent: nameOf(p) }));
    who.append(el('small', { textContent: headsOf(p) + ' คน' }));
    const meta = el('div', { className: 'meta' }, el('span', { textContent:
      r.paid[k] ? `ซื้อมา ฿${baht(r.paid[k])}` : 'ไม่ได้ซื้อ' }));
    const net = r.net[k];
    meta.append(el('span', {
      className: 'badge ' + (net > 0 ? 'get' : net < 0 ? 'give' : 'even'),
      textContent: net > 0 ? `รอรับ ฿${baht(net)}` : net < 0 ? `ต้องโอน ฿${baht(-net)}` : 'ไม่ต้องโอน'
    }));
    return el('div', { className: 'person' },
      el('div', { className: 'top' }, avatar(k), who, el('span', { className: 'amt', textContent: '฿' + baht(r.owe[k]) })),
      bar, meta);
  })));

  out.append(el('p', { className: 'sub', textContent: '3. ใครโอนให้ใคร' }));
  if (!r.transfers.length) {
    out.append(el('p', { className: 'empty', textContent: 'ไม่มีบ้านไหนต้องโอน' }));
  }
  const party = k => el('div', { className: 'party' }, avatar(k), el('span', { textContent: nameOf(s.people[k]) }));
  r.transfers.forEach(t => out.append(el('div', { className: 'transfer' },
    party(t.from),
    el('div', { className: 'flow' },
      el('small', { textContent: 'โอนให้' }),
      el('b', { textContent: '฿' + baht(t.amt) }),
      el('small', {}, icon('arrow_forward'))),
    party(t.to))));

  const btn = el('button', { textContent: 'คัดลอกสรุป', style: 'width:100%;margin-top:8px' });
  btn.onclick = async () => {
    const text = [
      `หารค่าข้าว ยอดรวม ฿${baht(r.total)}`, '',
      'บ้านไหนซื้ออะไร',
      ...order.map(k => [s.people[k], k]).flatMap(([p, k]) => itemsOf(p).length
        ? [`• ${nameOf(p)}  ฿${baht(r.paid[k])}`, ...itemsOf(p).map(it => `   - ${itemLabel(it)}  ฿${baht(satang(it.price))}`)]
        : [`• ${nameOf(p)}  ไม่ได้ซื้อ`]), '',
      shareTitle,
      ...order.map(k => `• ${labelOf(s.people[k])}  ฿${baht(r.owe[k])}`), '',
      'ใครโอนให้ใคร',
      ...(r.transfers.length
        ? r.transfers.map(t => `• ${nameOf(s.people[t.from])} → ${nameOf(s.people[t.to])}  ฿${baht(t.amt)}`)
        : ['• ไม่มีบ้านไหนต้องโอน'])
    ].join('\n');
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch {
      const t = el('textarea', { value: text });
      document.body.append(t); t.select();
      ok = document.execCommand('copy'); t.remove();
    }
    btn.replaceChildren(...(ok ? ['คัดลอกแล้ว ', icon('check')] : ['คัดลอกไม่สำเร็จ']));
    setTimeout(() => btn.textContent = 'คัดลอกสรุป', 1500);
  };
  out.append(btn);

  const dl = el('button', { className: 'primary', textContent: 'ดาวน์โหลดเป็นรูป (3 ภาพ)', style: 'margin-top:8px' });
  dl.onclick = async () => {
    dl.disabled = true;
    try { await downloadImages(r); }
    catch (e) { console.error(e); alert('สร้างรูปไม่สำเร็จ ลองใหม่อีกครั้ง'); }
    dl.disabled = false;
  };
  out.append(dl);
}

// ---------- ดาวน์โหลดสรุปเป็นรูป ----------
const IMG_W = 540, IMG_SCALE = 2, PAD = 24;
const IMG_FONT = 'Anuphan, "Noto Sans Thai", sans-serif';
const ICON_FONT = '"Material Symbols Rounded"';
// โหลดฟอนต์ไว้ก่อน เพื่อให้วาดลง canvas ได้ทันทีตอนกดดาวน์โหลด
[500, 600, 700].forEach(w => document.fonts.load(w + ' 16px Anuphan', 'ก A฿'));
document.fonts.load('500 24px ' + ICON_FONT, 'rice_bowl');

function makeImage(titleIcon, title, body) {
  const c = document.createElement('canvas');
  let g = c.getContext('2d');
  const d = {
    text(str, x, y, { size = 16, weight = 400, color = '#1c1c1a', align = 'left', max = IMG_W } = {}) {
      g.font = `${weight} ${size}px ${IMG_FONT}`;
      if (g.measureText(str).width > max) {
        const ch = [...str];
        while (ch.length && g.measureText(ch.join('') + '…').width > max) ch.pop();
        str = ch.join('') + '…';
      }
      g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
      g.fillText(str, x, y);
      return g.measureText(str).width;
    },
    icon(name, x, y, { size = 20, color = '#1c1c1a' } = {}) {
      g.font = `500 ${size}px ${ICON_FONT}`;
      g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(name, x, y);
    },
    box(x, y, w, h, r, fill) {
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r);
      g.closePath(); g.fillStyle = fill; g.fill();
    },
    avatar(k, x, y, size = 42) {
      d.box(x, y, size, size, size / 2, colorOf(k));
      d.text(avatar(k).textContent, x + size / 2, y + size / 2, { size: size * .45, weight: 600, color: '#fff', align: 'center' });
    },
    grad(x0, x1) {
      const f = g.createLinearGradient(x0, 0, x1, 160);
      f.addColorStop(0, '#ff8a3d'); f.addColorStop(1, '#f0506e');
      return f;
    }
  };
  const draw = () => {
    d.icon(titleIcon, PAD + 13, 40, { size: 26 });
    d.text(title, PAD + 34, 40, { size: 22, weight: 600 });
    d.text(new Date().toLocaleDateString('th-TH', { dateStyle: 'medium' }), IMG_W - PAD, 41, { size: 14, color: '#777771', align: 'right' });
    return body(d, 76) + PAD;
  };
  const h = Math.ceil(draw()); // รอบแรกวัดความสูง
  c.width = IMG_W * IMG_SCALE; c.height = h * IMG_SCALE;
  g = c.getContext('2d');
  g.scale(IMG_SCALE, IMG_SCALE);
  g.fillStyle = '#f6f6f4'; g.fillRect(0, 0, IMG_W, h);
  draw();
  return c;
}

function summaryImages(r) {
  const W = IMG_W - PAD * 2;
  const order = sortSummary(r);
  const heads = s.people.reduce((a, p) => a + headsOf(p), 0);

  const bought = makeImage('shopping_cart', 'บ้านไหนซื้ออะไร', (d, y) => {
    d.box(PAD, y, W, 140, 18, d.grad(PAD, PAD + W));
    d.text('ยอดรวมมื้อนี้', IMG_W / 2, y + 32, { size: 15, color: '#fff', align: 'center' });
    d.text('฿' + baht(r.total), IMG_W / 2, y + 78, { size: 46, weight: 700, color: '#fff', align: 'center', max: W - 32 });
    d.text(`${s.people.length} บ้าน · ${heads} คน`, IMG_W / 2, y + 118, { size: 15, color: '#fff', align: 'center' });
    y += 156;
    for (const k of order) {
      const p = s.people[k], items = itemsOf(p);
      const h = 74 + (items.length ? items.length * 26 + 14 : 0);
      d.box(PAD, y, W, h, 16, '#fff');
      d.avatar(k, PAD + 16, y + 16);
      const aw = d.text(items.length ? '฿' + baht(r.paid[k]) : 'ไม่ได้ซื้อ', PAD + W - 16, y + 37,
        items.length ? { size: 21, weight: 600, align: 'right' } : { size: 14, color: '#777771', align: 'right' });
      d.text(nameOf(p), PAD + 70, y + 37, { size: 18, weight: 600, max: W - 70 - aw - 28 });
      items.forEach((it, j) => {
        const iy = y + 88 + j * 26;
        const pw = d.text('฿' + baht(satang(it.price)), PAD + W - 16, iy, { size: 14, align: 'right' });
        d.icon(itemIcon(it), PAD + 24, iy, { size: 16, color: '#777771' });
        d.text(itemLabel(it), PAD + 38, iy, { size: 14, max: W - 54 - pw - 16 });
      });
      y += h + 10;
    }
    return y - 10;
  });

  const shares = makeImage('home', 'ค่าใช้จ่ายแต่ละบ้าน', (d, y) => {
    for (const k of order) {
      const p = s.people[k];
      d.box(PAD, y, W, 116, 16, '#fff');
      d.avatar(k, PAD + 16, y + 16);
      const aw = d.text('฿' + baht(r.owe[k]), PAD + W - 16, y + 37, { size: 21, weight: 600, align: 'right' });
      d.text(nameOf(p), PAD + 70, y + 27, { size: 18, weight: 600, max: W - 70 - aw - 28 });
      d.text(headsOf(p) + ' คน', PAD + 70, y + 49, { size: 13, color: '#777771' });
      d.box(PAD + 16, y + 72, W - 32, 6, 3, '#e7e7e2');
      if (r.owe[k]) d.box(PAD + 16, y + 72, Math.max(6, (W - 32) * r.owe[k] / r.total), 6, 3, colorOf(k));
      d.text(r.paid[k] ? `ซื้อมา ฿${baht(r.paid[k])}` : 'ไม่ได้ซื้อ', PAD + 16, y + 97, { size: 14, color: '#777771' });
      const net = r.net[k];
      d.text(net > 0 ? `รอรับ ฿${baht(net)}` : net < 0 ? `ต้องโอน ฿${baht(-net)}` : 'ไม่ต้องโอน',
        PAD + W - 16, y + 97, { size: 14, weight: 600, align: 'right', color: net > 0 ? '#157f3d' : net < 0 ? '#c2410c' : '#777771' });
      y += 126;
    }
    return y - 10;
  });

  const transfers = makeImage('payments', 'ใครโอนให้ใคร', (d, y) => {
    if (!r.transfers.length) {
      d.box(PAD, y, W, 110, 16, '#fff');
      d.text('ไม่มีบ้านไหนต้องโอน', IMG_W / 2, y + 55, { size: 18, align: 'center' });
      return y + 110;
    }
    for (const t of r.transfers) {
      d.box(PAD, y, W, 118, 16, '#fff');
      const side = 138, lx = PAD + side / 2, rx = PAD + W - side / 2;
      [[t.from, lx], [t.to, rx]].forEach(([k, x]) => {
        d.avatar(k, x - 24, y + 18, 48);
        d.text(nameOf(s.people[k]), x, y + 90, { size: 15, align: 'center', max: side - 12 });
      });
      d.text('โอนให้', IMG_W / 2, y + 30, { size: 13, color: '#777771', align: 'center' });
      d.text('฿' + baht(t.amt), IMG_W / 2, y + 59, { size: 25, weight: 700, align: 'center', max: W - side * 2 });
      d.icon('arrow_forward', IMG_W / 2, y + 88, { size: 20, color: '#777771' });
      y += 128;
    }
    return y - 10;
  });

  return [bought, shares, transfers];
}

function canvasToFile(c, name) {
  // แปลงแบบ sync เพื่อไม่ให้เสีย user gesture ก่อนเรียก navigator.share
  const bin = atob(c.toDataURL('image/png').split(',')[1]);
  return new File([Uint8Array.from(bin, ch => ch.charCodeAt(0))], name, { type: 'image/png' });
}

async function downloadImages(r) {
  const now = new Date(), two = n => String(n).padStart(2, '0');
  const date = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  const names = ['bought', 'cost', 'transfer'];
  const files = summaryImages(r).map((c, i) => canvasToFile(c, `harntung-${date}-${i + 1}-${names[i]}.png`));
  // มือถือ: เปิด share sheet ให้บันทึกทั้ง 3 รูปลงอัลบั้มได้
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
    try { await navigator.share({ files }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  for (const f of files) {
    const a = el('a', { href: URL.createObjectURL(f), download: f.name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    await new Promise(done => setTimeout(done, 400));
  }
}

function itemBox(it) {
  const name = el('input', { value: it.name, placeholder: it.drink ? 'ชื่อเหล้า / เบียร์' : 'ชื่อเมนู' });
  name.oninput = () => { it.name = name.value; update(); };
  const price = el('input', { className: 'price', value: it.price, placeholder: 'ราคา', inputMode: 'decimal' });
  price.oninput = () => { it.price = price.value; update(); };
  const del = el('button', { className: 'del', ariaLabel: 'ลบรายการ' });
  del.append(icon('close'));
  del.onclick = () => { s.items.splice(s.items.indexOf(it), 1); renderItems(); update(); };

  const kind = el('button', {
    className: 'chip kind' + (it.drink ? ' on' : ''),
  });
  kind.append(icon(itemIcon(it)), it.drink ? ' เหล้า' : ' อาหาร');
  kind.onclick = () => { it.drink = !it.drink; if (!it.drink) { it.off = []; delete it.n; } renderItems(); update(); };

  const box = el('div', { className: 'item' },
    el('div', { className: 'row' }, name, price, del),
    el('div', { className: 'chips' }, kind));
  if (it.drink) {
    box.append(el('p', { className: 'hint', textContent: 'แต่ละบ้านกินกี่คน (ไม่กินเลยให้ลดเป็น 0)' }));
    box.append(...s.people.map(p => counter(nameOf(p), weightOf(it, p), 0, headsOf(p), v => {
      it.off = it.off.filter(x => x !== p.id);
      (it.n ??= {})[p.id] = v;
      if (v === headsOf(p)) delete it.n[p.id];
      renderItems(); update();
    })));
  } else {
    box.querySelector('.chips').append(el('span', { className: 'hint', style: 'margin:0;align-self:center', textContent: 'หารตามจำนวนคน' }));
  }
  return box;
}

function renderItems() {
  $('items').replaceChildren(...s.people.map((p, k) => {
    const food = el('button', { textContent: '+ เมนู', style: 'flex:1' });
    food.onclick = () => addItem(false, p.id);
    const drink = el('button', { textContent: '+ เหล้า', style: 'flex:1' });
    drink.onclick = () => addItem(true, p.id);
    const sum = el('span');
    sum.dataset.sum = p.id;
    return el('div', { className: 'group' },
      el('div', { className: 'group-head' }, avatar(k), el('b', { textContent: nameOf(p) + ' ซื้อ' }), sum),
      ...s.items.filter(it => it.by === p.id).map(itemBox),
      el('div', { className: 'row' }, food, drink));
  }));
}

function renderSums() {
  document.querySelectorAll('[data-sum]').forEach(e => {
    const sum = s.items.filter(it => it.by === Number(e.dataset.sum)).reduce((a, it) => a + satang(it.price), 0);
    e.textContent = sum ? '฿' + baht(sum) : 'ไม่ได้ซื้อ';
  });
}

function renderPeople() {
  $('count').value = s.people.length;
  $('minus').disabled = s.people.length <= 1;
  $('plus').disabled = s.people.length >= MAX_PEOPLE;
  $('names').replaceChildren(...s.people.map((p, k) => {
    const i = el('input', { value: p.name, placeholder: `บ้านที่ ${k + 1} เช่น บ้านเพชร` });
    i.oninput = () => { p.name = i.value; renderItems(); update(); };
    return el('div', { className: 'house' }, i,
      counter('มากี่คน', headsOf(p), 1, 99, v => { p.heads = v; renderAll(); }));
  }));
  const all = s.people.reduce((a, p) => a + headsOf(p), 0);
  $('names').append(el('p', { className: 'hint', textContent: `รวมทั้งหมด ${all} คน` }));
}

function update() { save(); renderSums(); renderResult(); }
function renderAll() {
  renderPeople(); renderItems(); update();
}

$('plus').onclick = () => {
  if (s.people.length >= MAX_PEOPLE) return;
  s.people.push({ id: ++s.seq, name: '' }); renderAll();
};
$('minus').onclick = () => {
  if (s.people.length <= 1) return;
  const { id } = s.people.pop();
  s.items.forEach(it => {
    it.off = it.off.filter(x => x !== id);
    if (it.n) delete it.n[id];
    if (it.by === id) it.by = s.people[0].id;
  });
  renderAll();
};
const addItem = (drink, by = s.people[0].id) => {
  s.items.push({ name: '', price: '', drink, off: [], by });
  renderItems(); update();
  const box = [...$('items').children[s.people.findIndex(p => p.id === by)].querySelectorAll('.item')].at(-1);
  box.querySelector('input').focus();
};
$('reset').onclick = () => {
  if (confirm('ล้างข้อมูลทั้งหมด?')) { s = fresh(); renderAll(); }
};

renderAll();
