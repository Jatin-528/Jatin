'use strict';
const $ = id => document.getElementById(id);
const items = []; let cur = 0;
const DEFAULT_F = { brightness:100, contrast:100, saturate:100, 'hue-rotate':0, blur:0, grayscale:0, sepia:0, invert:0 };
let S = fresh();
function fresh(){ return { w:'', h:'', rot:0, flipH:false, flipV:false, crop:0, scale:100, filters:{...DEFAULT_F} }; }

// ---------- loading ----------
const drop = $('drop'), fileIn = $('file');
$('pick').onclick = () => fileIn.click();
fileIn.onchange = e => load([...e.target.files]);
['dragover','dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', e => load([...e.dataTransfer.files]));

async function load(files){
  for (const f of files.filter(f => f.type.startsWith('image/'))) {
    const img = new Image(); img.src = URL.createObjectURL(f);
    try { await img.decode(); } catch { continue; }
    items.push({ file:f, img, url:img.src });
  }
  if (!items.length) return;
  $('workspace').hidden = false; cur = items.length - 1; thumbs(); render();
}
function thumbs(){
  $('thumbs').innerHTML = '';
  items.forEach((it, i) => {
    const t = document.createElement('img'); t.src = it.url; t.className = i === cur ? 'on' : '';
    t.onclick = () => { cur = i; thumbs(); render(); }; $('thumbs').append(t);
  });
}

// ---------- pipeline ----------
function build(item, s){
  const im = item.img, nw = im.naturalWidth, nh = im.naturalHeight;
  // 1. crop (center)
  let sw = nw, sh = nh, sx = 0, sy = 0;
  if (s.crop > 0) {
    if (nw / nh > s.crop) { sw = Math.round(nh * s.crop); sx = (nw - sw) / 2; }
    else { sh = Math.round(nw / s.crop); sy = (nh - sh) / 2; }
  }
  // 2. rotate + flip at native resolution
  const swap = s.rot % 180 !== 0, rw = swap ? sh : sw, rh = swap ? sw : sh;
  const c1 = document.createElement('canvas'); c1.width = rw; c1.height = rh;
  const x = c1.getContext('2d');
  x.translate(rw / 2, rh / 2); x.rotate(s.rot * Math.PI / 180); x.scale(s.flipH ? -1 : 1, s.flipV ? -1 : 1);
  x.drawImage(im, sx, sy, sw, sh, -sw / 2, -sh / 2, sw, sh);
  // 3. resize
  let w = +s.w || 0, h = +s.h || 0;
  if (!w && !h) { w = rw; h = rh; }
  else if (w && !h) h = Math.round(w * rh / rw);
  else if (!w && h) w = Math.round(h * rw / rh);
  w = Math.max(1, Math.round(w * s.scale / 100)); h = Math.max(1, Math.round(h * s.scale / 100));
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h;
  const y = c2.getContext('2d');
  y.imageSmoothingQuality = 'high';
  y.filter = Object.entries(s.filters).map(([k, v]) => {
    const u = k === 'hue-rotate' ? `${v}deg` : k === 'blur' ? `${v}px` : `${v}%`; return `${k}(${u})`; }).join(' ');
  y.drawImage(c1, 0, 0, w, h);
  return c2;
}
const toBlob = (c, type, q) => new Promise(r => c.toBlob(r, type, q));
async function encode(canvas){
  const type = $('fmt').value, tgt = +$('target').value * 1024;
  let q = $('q').value / 100;
  if (type === 'image/png' || !tgt) return toBlob(canvas, type, q);
  let lo = 0.01, hi = 1, best = await toBlob(canvas, type, lo);
  for (let i = 0; i < 8; i++) {
    q = (lo + hi) / 2; const b = await toBlob(canvas, type, q);
    if (b.size <= tgt) { best = b; lo = q; } else hi = q;
  }
  return best;
}
const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(2) + ' MB' : (n / 1024).toFixed(1) + ' KB';
const ext = t => ({ 'image/jpeg':'jpg', 'image/webp':'webp', 'image/png':'png' })[t];

let timer;
function render(){ clearTimeout(timer); timer = setTimeout(async () => {
  const it = items[cur]; if (!it) return;
  const c = build(it, S), cv = $('canvas'); cv.width = c.width; cv.height = c.height;
  cv.getContext('2d').drawImage(c, 0, 0);
  const b = await encode(c);
  $('info').innerHTML = `Original: <b>${fmtSize(it.file.size)}</b> · ${it.img.naturalWidth}×${it.img.naturalHeight}<br>` +
    `Output: <b>${fmtSize(b.size)}</b> · ${c.width}×${c.height} · saved ${Math.max(0, Math.round(100 - b.size / it.file.size * 100))}%`;
}, 120); }

// ---------- controls ----------
const nat = () => items[cur] && items[cur].img;
$('w').oninput = e => { S.w = e.target.value; if ($('lock').checked && S.w && nat()) { const r = rotDims(); S.h = Math.round(S.w * r.h / r.w); $('h').value = S.h; } render(); };
$('h').oninput = e => { S.h = e.target.value; if ($('lock').checked && S.h && nat()) { const r = rotDims(); S.w = Math.round(S.h * r.w / r.h); $('w').value = S.w; } render(); };
function rotDims(){ const i = nat(); return S.rot % 180 ? { w:i.naturalHeight, h:i.naturalWidth } : { w:i.naturalWidth, h:i.naturalHeight }; }
$('scale').oninput = e => { S.scale = +e.target.value; $('scaleOut').textContent = S.scale + '%'; render(); };
$('q').oninput = e => { $('qOut').textContent = e.target.value; render(); };
$('fmt').onchange = $('target').oninput = render;
$('crop').onchange = e => { S.crop = +e.target.value; S.w = S.h = ''; $('w').value = $('h').value = ''; render(); };
document.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
  const a = b.dataset.act;
  if (a === 'rotL') S.rot = (S.rot + 270) % 360; if (a === 'rotR') S.rot = (S.rot + 90) % 360;
  if (a === 'flipH') S.flipH = !S.flipH; if (a === 'flipV') S.flipV = !S.flipV; render(); });
document.querySelectorAll('[data-f]').forEach(r => r.oninput = () => { S.filters[r.dataset.f] = +r.value; render(); });
$('reset').onclick = () => {
  S = fresh();
  document.querySelectorAll('[data-f]').forEach(r => r.value = DEFAULT_F[r.dataset.f]);
  $('w').value = $('h').value = $('target').value = ''; $('scale').value = 100; $('scaleOut').textContent = '100%';
  $('crop').value = 0; render(); };

// ---------- export ----------
async function save(it){
  const b = await encode(build(it, S)), a = document.createElement('a');
  a.href = URL.createObjectURL(b);
  a.download = it.file.name.replace(/\.[^.]+$/, '') + '-edited.' + ext($('fmt').value);
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
$('dl').onclick = () => save(items[cur]);
$('dlAll').onclick = async () => { for (const it of items) { await save(it); await new Promise(r => setTimeout(r, 300)); } };

// ---------- duplicate & copy ----------
// Duplicate: bakes the current edits into a new photo and resets the controls
$('dup').onclick = async () => {
  const it = items[cur], b = await encode(build(it, S));
  const url = URL.createObjectURL(b), img = new Image();
  img.src = url; await img.decode();
  const name = it.file.name.replace(/\.[^.]+$/, '') + '-copy.' + ext($('fmt').value);
  items.splice(cur + 1, 0, { file: new File([b], name, { type: b.type }), img, url });
  cur++; thumbs(); $('reset').click();
};

// Copy to clipboard (clipboard images must be PNG; needs HTTPS or localhost)
$('copy').onclick = async () => {
  const b = await toBlob(build(items[cur], S), 'image/png');
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
    $('copy').textContent = 'Copied ✓';
  } catch { alert('Clipboard copy is not supported in this browser.'); }
  setTimeout(() => $('copy').textContent = 'Copy', 1500);
};
