// Genera los HTML imprimibles (fichas, cronograma, planning) a partir de los datos de index.html
const fs = require("fs");
const path = require("path");
const [, , indexPath, outDir] = process.argv;

const html = fs.readFileSync(indexPath, "utf8");
const script = html.slice(html.lastIndexOf("<script>") + 8, html.lastIndexOf("</script>"));
const dataSrc = script.slice(0, script.indexOf("function withHTML"));
const D = new Function(dataSrc + "; return { GROUPS, META, CATS, TASKS, PROGRAM, PEOPLE, fmt, dur, esc, list, scheduleFor };")();
const { GROUPS, CATS, TASKS, PROGRAM, PEOPLE, fmt, dur, esc, list, scheduleFor } = D;

const COLORS = { coord: "#2f5d7c", carrera: "#c9271c", act: "#b4570b", serv: "#2b7a52", guardia: "#5d4b8f" };
const SLOTS = 14;
const short = id => { const p = PEOPLE[id]; return (p.alias || p.name).replace(/[«»]/g, ""); };

const BASE_CSS = `
@import url("https://fonts.googleapis.com/css2?family=Bangers&family=Barlow+Condensed:wght@500;600;700&family=Barlow:wght@400;500;600;700&display=block");
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
html, body { margin: 0; padding: 0; background: #fff; color: #18171a; font-family: "Barlow", "Segoe UI", sans-serif; }
.disp { font-family: "Bangers", Impact, sans-serif; font-weight: 400; letter-spacing: .02em; }
.lab { font-family: "Barlow Condensed", "Arial Narrow", sans-serif; }
.reflect { height: 3.5mm; background: linear-gradient(#f3c316 0 32%, #b8b8b4 32% 68%, #f3c316 68%); }
.tag { display: inline-block; background: #f3c316; color: #18171a; font-family: "Barlow Condensed", sans-serif; font-weight: 700; padding: .2mm 2mm; transform: skewX(-8deg); }
.hatch { background: #fbe3e0; }
`;

function programLine() {
  return PROGRAM.filter(p => p[1] !== "Tirolina e hinchables").map(([t, w]) => `<b>${t}</b> ${esc(w)}`).join(" · ");
}

/* ---------- Fichas: dos por A4 (media página cada una) ---------- */
function ficha(id) {
  const p = PEOPLE[id];
  const sch = scheduleFor(id);
  const start = sch.length ? sch[0].s : 0, end = sch.length ? sch[sch.length - 1].e : 0;
  const bar = sch.map(b => `<div class="blk" style="left:${b.s / 420 * 100}%;width:${(b.e - b.s) / 420 * 100}%;background:${COLORS[b.task.cat]}"><span>${esc(b.task.short)}</span></div>`).join("");
  const ticks = [0, 60, 120, 180, 240, 300, 360, 420].map(m => `<span style="left:${m / 420 * 100}%">${fmt(m)}</span>`).join("");
  let rows = "", cur = start;
  sch.forEach(b => {
    if (b.s > cur) rows += `<tr class="free"><td class="lab when">${fmt(cur)}–${fmt(b.s)}</td><td colspan="2" class="hatch"><span class="libre">Libre</span></td></tr>`;
    const same = b.parts.every(pt => pt.team.join() === b.parts[0].team.join() && !pt.note);
    const team = same
      ? (b.parts[0].team.length ? list(b.parts[0].team.map(x => esc(PEOPLE[x].name))) : "Puesto individual")
      : b.parts.map(pt => `<span class="sub"><b class="lab">${fmt(pt.s)}–${fmt(pt.e)}</b>${pt.note ? " " + esc(pt.note) : ""}: ${pt.team.length ? list(pt.team.map(x => esc(PEOPLE[x].name))) : "tú solo"}</span>`).join("");
    rows += `<tr><td class="lab when">${fmt(b.s)}–${fmt(b.e)}<small>${dur(b.e - b.s)}</small></td><td class="task"><i style="background:${COLORS[b.task.cat]}"></i>${esc(b.task.label)}</td><td class="team">${same && b.parts[0].team.length ? "Con " : ""}${team}</td></tr>`;
    cur = Math.max(cur, b.e);
  });
  return `<section class="ficha">
    <div class="reflect"></div>
    <div class="in">
      <header>
        <div>
          <div class="lab kicker">XXXII Memorial Bomberos P23 · Arganda del Rey</div>
          <h1 class="disp">${esc(p.name)}</h1>
          <div class="lab fn">${esc(p.fn)}</div>
        </div>
        <div class="right">
          <div class="lab date">Domingo 25 de octubre</div>
          ${sch.length ? `<div class="tag shift">Tu turno: ${fmt(start)} – ${fmt(end)}</div>` : `<div class="lab fn">Sin asignación</div>`}
        </div>
      </header>
      <div class="day">${bar}</div>
      <div class="ticks lab">${ticks}</div>
      <table class="steps"><tbody>${rows || `<tr><td>No apareces en el cronograma. Habla con Dirección.</td></tr>`}</tbody></table>
      <footer class="lab"><span class="disp">Programa</span> ${programLine()}</footer>
    </div>
  </section>`;
}

const FICHAS_CSS = `
@page { size: A4 portrait; margin: 0; }
.sheet { width: 210mm; height: 297mm; page-break-after: always; break-after: page; overflow: hidden; }
.sheet:last-child { page-break-after: auto; break-after: auto; }
.ficha { height: 148.5mm; width: 210mm; position: relative; overflow: hidden; display: flex; flex-direction: column; }
.ficha + .ficha { border-top: .3mm dashed #9a958e; }
.ficha + .ficha::before { content: "✂"; position: absolute; top: -3.2mm; left: 6mm; font-size: 4mm; color: #9a958e; background: #fff; padding: 0 1mm; }
.in { flex: 1; padding: 6mm 12mm 7mm; display: flex; flex-direction: column; min-height: 0; }
header { display: flex; justify-content: space-between; align-items: flex-end; gap: 6mm; }
.kicker { font-size: 9pt; font-weight: 600; letter-spacing: .1em; text-transform: uppercase; color: #66625d; }
h1 { font-size: 30pt; line-height: 1; margin: 2.5mm 0 1mm; transform: skewX(-6deg); transform-origin: left; }
.fn { font-size: 10.5pt; font-weight: 600; text-transform: uppercase; letter-spacing: .06em; color: #66625d; }
.right { text-align: right; display: grid; justify-items: end; gap: 1.5mm; flex: none; }
.date { font-weight: 700; font-size: 11pt; text-transform: uppercase; color: #d42a1f; }
.shift { font-size: 13pt; }
.day { position: relative; height: 7mm; margin-top: 5mm; background: #f5f3f0; border-radius: 1.2mm; overflow: hidden; }
.blk { position: absolute; top: 0; bottom: 0; border-right: .5mm solid #fff; color: #fff; font: 600 8pt "Barlow Condensed", sans-serif; display: flex; align-items: center; padding-left: 1.5mm; overflow: hidden; white-space: nowrap; }
.ticks { position: relative; height: 4mm; font-size: 7.5pt; color: #66625d; margin-top: .8mm; }
.ticks span { position: absolute; transform: translateX(-50%); }
.ticks span:first-child { transform: none; }
.ticks span:last-child { transform: translateX(-100%); }
.steps { width: 100%; border-collapse: collapse; margin-top: 3mm; font-size: 10pt; }
.steps td { padding: 2mm 2mm; border-top: .25mm solid #e6e2dc; vertical-align: top; }
.steps tr:first-child td { border-top: 0; }
.when { width: 24mm; font-weight: 700; font-size: 12pt; white-space: nowrap; padding-left: 0 !important; }
.when small { display: block; font: 500 8pt "Barlow", sans-serif; color: #66625d; }
.task { width: 58mm; font-weight: 700; font-size: 11pt; line-height: 1.2; }
.task i { display: inline-block; width: 2.6mm; height: 2.6mm; border-radius: 50%; margin-right: 1.8mm; vertical-align: .2mm; }
.team { color: #45423e; line-height: 1.35; }
.team .sub { display: block; }
.free td { padding-block: 1.2mm; }
.free .when { color: #66625d; font-size: 10pt; }
.libre { font-weight: 600; color: #66625d; background: #fff; padding: 0 1.5mm; }
footer { margin-top: auto; padding-top: 2.5mm; border-top: .5mm solid #18171a; font-size: 8.5pt; color: #45423e; line-height: 1.35; }
footer .disp { font-size: 11pt; color: #d42a1f; margin-right: 1.5mm; }
footer b { color: #18171a; }
`;

function fichasDoc() {
  const ids = GROUPS.flatMap(([, ppl]) => ppl.map(([id]) => id));
  let sheets = "";
  for (let i = 0; i < ids.length; i += 2) sheets += `<div class="sheet">${ficha(ids[i])}${ids[i + 1] ? ficha(ids[i + 1]) : ""}</div>`;
  return doc("Fichas colaboradores · Memorial P23", BASE_CSS + FICHAS_CSS, sheets);
}

/* ---------- Tablas horarias compartidas ---------- */
const GRID_CSS = `
@page { size: A4 landscape; margin: 9mm 9mm 8mm; }
.top { display: flex; justify-content: space-between; align-items: flex-end; gap: 8mm; margin: 3mm 0 3mm; }
.top h1 { font-size: 26pt; line-height: .9; margin: 0; transform: skewX(-6deg); transform-origin: left; }
.top h1 span { color: #d42a1f; }
.top .meta { text-align: right; font-size: 10pt; color: #45423e; }
.top .meta b { color: #18171a; }
.legend { display: flex; gap: 4mm; font-size: 8.5pt; color: #45423e; justify-content: flex-end; margin-top: 1mm; flex-wrap: wrap; }
.legend span { display: inline-flex; align-items: center; gap: 1.2mm; }
.legend i { width: 3mm; height: 3mm; border-radius: .6mm; display: inline-block; }
table.grid { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 8pt; }
table.grid col.name { width: 40mm; }
table.grid thead th { font: 700 8.5pt "Barlow Condensed", sans-serif; color: #45423e; text-align: left; padding: 1.2mm 0 1.2mm 1mm; border-left: .25mm solid #d8d3cc; background: #f5f3f0; border-bottom: .5mm solid #18171a; }
table.grid thead th:first-child { border-left: 0; }
table.grid td { border-left: .25mm solid #e6e2dc; border-top: .25mm solid #e6e2dc; padding: .5mm .4mm; vertical-align: middle; }
table.grid td.n { font-weight: 600; padding-left: 1.5mm; border-right: .5mm solid #18171a; border-left: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
table.grid tr { break-inside: avoid; page-break-inside: avoid; }
.bar { color: #fff; border-radius: .9mm; padding: .6mm 1.4mm; font-family: "Barlow Condensed", sans-serif; font-weight: 600; line-height: 1.15; min-height: 4.2mm; display: flex; align-items: center; }
tr.grp td { background: #f5f3f0; font: 700 7.5pt "Barlow Condensed", sans-serif; letter-spacing: .08em; text-transform: uppercase; color: #66625d; padding: .9mm 1.5mm .5mm; border-left: 0; }
tr.foot td { background: #f5f3f0; border-top: .5mm solid #18171a; text-align: center; font: 700 10pt "Barlow Condensed", sans-serif; color: #66625d; padding: 1.2mm 0; }
tr.foot td.hot { color: #d42a1f; }
tr.foot td.n { text-align: left; color: #18171a; }
tr.ms td { border-top: 0; padding-block: .8mm; }
.msb { border: .35mm dashed #d42a1f; color: #d42a1f; border-radius: .9mm; padding: .5mm 1.2mm; font: 700 7.8pt "Barlow Condensed", sans-serif; line-height: 1.1; }
`;

function legend() {
  return `<div class="legend lab">${Object.entries(CATS).map(([k, v]) => `<span><i style="background:${COLORS[k]}"></i>${v}</span>`).join("")}<span><i class="hatch" style="border:.2mm solid #d8d3cc"></i>Hueco</span></div>`;
}
const thead = first => `<colgroup><col class="name">${"<col>".repeat(SLOTS)}</colgroup><thead><tr><th>${first}</th>${Array.from({ length: SLOTS }, (_, i) => `<th>${fmt(i * 30)}</th>`).join("")}</tr></thead>`;

// Celdas de una fila a partir de bloques {s,e,html,bg}; los huecos se rellenan con `gap`
function cells(blocks, gap) {
  blocks = [...blocks].sort((a, b) => a.s - b.s);
  let out = "", cur = 0;
  const fill = (a, b) => { for (let i = a / 30; i < b / 30; i++) out += gap; };
  blocks.forEach(b => {
    if (b.s > cur) fill(cur, b.s);
    out += `<td colspan="${(b.e - b.s) / 30}"><div class="bar" style="background:${b.bg}">${b.html}</div></td>`;
    cur = b.e;
  });
  fill(cur, 420);
  return out;
}

/* ---------- Cronograma por puesto ---------- */
function cronogramaDoc() {
  const evs = [["10:30","11:30","Carrera urbana"],["11:30","12:00","Carreras infantiles"],["12:00","12:30","Trofeos 1 · 12:15 Rescate"],["12:30","13:00","Maniobra RAT"],["13:00","13:30","Ultimate + Remo"],["13:30","14:00","Trofeos 2"],["14:00","15:00","Paella"]]
    .map(([s, e, l]) => { const hh = x => { const [H, M] = x.split(":").map(Number); return (H - 9) * 60 + M; }; return { s: hh(s), e: hh(e), l }; });
  let ms = "", cur = 0;
  evs.forEach(ev => { if (ev.s > cur) ms += `<td colspan="${(ev.s - cur) / 30}"></td>`; ms += `<td colspan="${(ev.e - ev.s) / 30}"><div class="msb">${esc(ev.l)}</div></td>`; cur = ev.e; });
  if (cur < 420) ms += `<td colspan="${(420 - cur) / 30}"></td>`;
  const rows = TASKS.map(t => `<tr><td class="n" style="white-space:normal;line-height:1.15"><i style="display:inline-block;width:2.4mm;height:2.4mm;border-radius:50%;background:${COLORS[t.cat]};margin-right:1.2mm"></i>${esc(t.label)}</td>${cells(t.segs.map(sg => ({ s: sg.s, e: sg.e, bg: COLORS[t.cat], html: `<span>${sg.note ? `<b>${esc(sg.note)}:</b> ` : ""}${sg.ppl.map(short).map(esc).join(", ")} <b style="opacity:.75">(${sg.ppl.length})</b></span>` })), "<td></td>")}</tr>`).join("");
  const body = `<div class="reflect"></div>
  <div class="top"><div><div class="lab" style="font-size:9pt;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#66625d">XXXII Memorial Bomberos P23 · Arganda del Rey · Domingo 25 de octubre</div><h1 class="disp">Cronograma <span>por puesto</span></h1></div>
  <div class="meta">${legend()}</div></div>
  <table class="grid">${thead("Puesto")}<tbody><tr class="ms"><td class="n lab" style="color:#d42a1f;font-weight:700">Programa</td>${ms}</tr>${rows}</tbody></table>`;
  return doc("Cronograma por puesto · Memorial P23", BASE_CSS + GRID_CSS + `body { zoom: .93; } table.grid { font-size: 8.2pt; } table.grid td { padding-block: .45mm; } table.grid col.name { width: 54mm; } .msb { font-size: 7.4pt; padding: .3mm 1mm; } .bar { min-height: 3.8mm; padding: .3mm 1.3mm; } .top { margin-top: 2mm; }`, body);
}

/* ---------- Planning por persona ---------- */
function planningDoc() {
  const free = Array(SLOTS).fill(0);
  let rows = "";
  GROUPS.forEach(([fn, ppl]) => {
    rows += `<tr class="grp"><td colspan="${SLOTS + 1}">${esc(fn)}</td></tr>`;
    ppl.forEach(([id]) => {
      const sch = scheduleFor(id);
      const busy = Array(SLOTS).fill(false);
      sch.forEach(b => { for (let i = b.s / 30; i < b.e / 30; i++) busy[i] = true; });
      busy.forEach((b, i) => { if (!b) free[i]++; });
      rows += `<tr><td class="n">${esc(PEOPLE[id].name)}</td>${cells(sch.map(b => ({ s: b.s, e: b.e, bg: COLORS[b.task.cat], html: esc(b.task.short) })), `<td class="hatch"></td>`)}</tr>`;
    });
  });
  rows += `<tr class="foot"><td class="n">Libres</td>${free.map(n => `<td class="${n ? "hot" : ""}">${n}</td>`).join("")}</tr>`;
  const body = `<div class="reflect"></div>
  <div class="top"><div><div class="lab" style="font-size:9pt;font-weight:600;letter-spacing:.1em;text-transform:uppercase;color:#66625d">XXXII Memorial Bomberos P23 · Arganda del Rey · Domingo 25 de octubre</div><h1 class="disp">Planning <span>por persona</span></h1></div>
  <div class="meta">${legend()}</div></div>
  <table class="grid">${thead("Persona")}<tbody>${rows}</tbody></table>`;
  return doc("Planning por persona · Memorial P23", BASE_CSS + GRID_CSS + `table.grid td { height: 4.7mm; padding-block: .3mm; } .bar { min-height: 3.6mm; padding: 0 1.4mm; font-size: 7.8pt; white-space: nowrap; overflow: hidden; } tr.grp td { padding-block: .5mm .2mm; font-size: 7pt; } .top { margin: 1.5mm 0 2mm; } .top h1 { font-size: 22pt; }`, body);
}

function doc(title, css, body) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${title}</title><style>${css}</style></head><body>${body}</body></html>`;
}

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, "fichas.html"), fichasDoc());
fs.writeFileSync(path.join(outDir, "cronograma.html"), cronogramaDoc());
fs.writeFileSync(path.join(outDir, "planning.html"), planningDoc());
if (process.argv[4]) { const keep = process.argv[4].split(","); fs.writeFileSync(path.join(outDir, "muestra.html"), doc("Muestra", BASE_CSS + FICHAS_CSS, `<div class="sheet">${ficha(keep[0])}${ficha(keep[1])}</div><div class="sheet">${ficha(keep[2])}${ficha(keep[3])}</div>`)); }
console.log("ok", Object.keys(PEOPLE).length, "personas");
