"use strict";
const D = JSON.parse(document.getElementById("donnees").textContent);
const $ = s => document.querySelector(s);
const net = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const simple = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’‘]/g, "'");
const cle = s => simple(s).replace(/[^\p{L}\p{N}]/gu, "");
const borne = (v, a, b) => Math.max(a, Math.min(b, v));
const jour = d => d ? d.split("-").reverse().join("/") : "";
const plus = (n, m) => n + " " + m + (n > 1 ? "s" : "");
const icone = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const I = {
  cerveau: '<rect x="3" y="3" width="8" height="10" rx="2"/><rect x="14" y="3" width="7" height="6" rx="2"/><rect x="3" y="16" width="8" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/>',
  projets: '<path d="M3 7a2 2 0 0 1 2-2h4l2 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  faire: '<path d="M4 7l2 2 3-4M4 17l2 2 3-4M13 7h7M13 17h7"/>',
  cartes: '<path d="M9 4L3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14"/>',
  loupe: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.500 1.500M17.500 17.500L19 19M5 19l1.500-1.500M17.500 6.500L19 5"/>',
  retour: '<path d="M15 5l-7 7 7 7"/>', liste: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>', tout: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'
};
let minuteur;
function mot(t) { const m = $("#mot"); m.textContent = t; m.hidden = false; clearTimeout(minuteur); minuteur = setTimeout(() => m.hidden = true, 3200); }

/* ---------- Couleurs ---------- */
const TEINTES = { sombre: [[88,186,154],[112,164,232],[232,146,80],[176,142,222],[226,176,74],[226,122,160],[90,190,204],[168,186,110]], clair: [[31,111,92],[52,104,178],[180,92,30],[124,86,172],[168,116,16],[176,66,110],[28,122,138],[96,110,60]] };
const BASES = { sombre: { fond: [22,24,23], surface: [32,35,33], boite: [39,43,40], filet: [54,59,56] }, clair: { fond: [247,246,242], surface: [255,255,255], boite: [250,249,246], filet: [220,217,208] } };
const ENCRES = { sombre: { encre: "#e8e6e1", douce: "#ccc9c2", gris: "#a8a59e" }, clair: { encre: "#1d1d1b", douce: "#42403b", gris: "#66635c" } };
let theme = "sombre";
try { theme = localStorage.getItem("theme") === "clair" ? "clair" : "sombre"; } catch { /* aperçu isolé : pas de mémoire */ }
const rvb = c => `rgb(${c[0]},${c[1]},${c[2]})`;
const melange = (a, b, t) => rvb(a.map((x, i) => Math.round(x + (b[i] - x) * t)));
const teinte = i => TEINTES[theme][i % 8];

/* ---------- Retour en arrière : chaque ouverture s'empile, le bouton retour du téléphone dépile ---------- */
const pile = [];
const haut = () => pile[pile.length - 1];
function empiler(e) {
  const h = haut();
  if (h && h.v === "feuille") h.y = $("#c-feuille .corps").scrollTop;
  pile.push(e);
  try { history.pushState({ n: pile.length }, ""); } catch { /* pas d'historique ici */ }
  montrer();
}
function depiler(n) {
  let bouge = false;
  while (pile.length > n) { const e = pile.pop(); if (e.defaire) e.defaire(); bouge = true; }
  if (bouge) montrer();
}
addEventListener("popstate", e => depiler((e.state && e.state.n) || 0));
function reculer() {
  const vise = pile.length - 1;
  if (vise < 0) return;
  try { if (history.state && history.state.n === pile.length) history.back(); } catch { /* idem */ }
  setTimeout(() => depiler(vise), 60);
}
let feuille = null;
function montrer() {
  const h = haut() || {}, v = h.v;
  $("#c-carte").hidden = !(v === "carte" || v === "zones");
  $("#zones").hidden = v !== "zones";
  $("#c-feuille").hidden = v !== "feuille";
  $("#c-chercher").hidden = v !== "chercher";
  if (v === "feuille" && feuille !== h) {
    feuille = h;
    $("#c-feuille h1").textContent = h.titre;
    const c = $("#c-feuille .corps");
    c.innerHTML = h.html();
    c.scrollTop = h.y || 0;
    if (h.y === undefined && h.vise) h.vise(c);
  }
  if (v === "carte") carteDe(h);
  if (v === "chercher" && !$("#q").value) $("#q").focus();
}
document.querySelectorAll(".retour").forEach(b => { b.innerHTML = icone(I.retour); b.onclick = reculer; });

/* ---------- Markdown ---------- */
function enLigne(s) {
  const mis = [];
  const garde = h => "\u0001" + (mis.push(h) - 1) + "\u0002";
  s = s.replace(/(`+)(.+?)\1(?!`)/g, (_, a, c) => garde(`<code>${net(c.trim())}</code>`));
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|~<>=])/g, (m, c) => c === "|" ? "|" : garde(net(c)));
  s = s.replace(/!\[\[([^\]]+)\]\]|!\[([^\]]*)\]\([^)]*\)/g, (_, a, b) => garde(`<em>[image restée sur le PC : ${net((a || b || "").split("|")[0].split("/").pop())}]</em>`));
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_, c) => { const [a, b] = c.split("|"); return garde(`<a href="#" data-l="${net(a)}">${net(b || a.split("#").filter(Boolean).pop().split("/").pop())}</a>`); });
  s = s.replace(/\[([^\]]+)\]\(<?([^)>]+(?:\([^)]*\)[^)>]*)?)>?\)/g, (_, t, u) => garde(lien(u.replace(/\s+"[^"]*"$/, ""), enLigne(t))));
  s = s.replace(/https?:\/\/[^\s<>)\]"'»]+[^\s<>)\]"'».,;:!?]/g, u => garde(lien(u, net(u))));
  s = net(s);
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/__(.+?)__/g, "<strong>$1</strong>").replace(/~~(.+?)~~/g, "<s>$1</s>").replace(/==(.+?)==/g, "<mark>$1</mark>");
  s = s.replace(/(^|[^*\w])\*([^\s*](?:[^*]*[^\s*])?)\*(?!\*)/g, "$1<em>$2</em>").replace(/(^|[^\w])_([^\s_](?:[^_]*[^\s_])?)_(?!\w)/g, "$1<em>$2</em>");
  for (let i = 0; i < 4 && s.includes("\u0001"); i++) s = s.replace(/\u0001(\d+)\u0002/g, (_, n) => mis[n]);
  return s;
}
const lien = (u, t) => /^(https?|mailto):/i.test(u) ? `<a href="${net(u)}" target="_blank" rel="noopener">${t}</a>` : `<a href="#" data-l="${net(u)}">${t}</a>`;
function cellules(l) {
  l = l.trim().replace(/^\|/, "").replace(/([^\\])\|$/, "$1");
  const v = []; let m = "", code = false;
  for (let i = 0; i < l.length; i++) {
    if (l[i] === "\\" && l[i + 1] === "|") { m += "\\|"; i++; }
    else if (l[i] === "`") { code = !code && l.indexOf("`", i + 1) > 0; m += "`"; }
    else if (l[i] === "|" && !code) { v.push(m); m = ""; }
    else m += l[i];
  }
  v.push(m);
  // Dans un tableau, « \| » sépare la cible et le nom d'un lien.
  return v.map(c => enLigne(c.trim().replace(/\\\|/g, "|")));
}
function md(texte) {
  const L = texte.split("\n"), s = [];
  const point = l => /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l);
  const trait = l => l !== undefined && l.includes("-") && l.includes("|") && /^[\s|:\-]+$/.test(l);
  let i = 0;
  while (i < L.length) {
    const l = L[i];
    let m;
    if (!l.trim() || /^\s*<!--.*-->\s*$/.test(l)) { i++; continue; }
    if ((m = /^\s*(```+|~~~+)/.exec(l))) {
      const c = [];
      for (i++; i < L.length && !L[i].trim().startsWith(m[1]); i++) c.push(L[i]);
      i++; s.push(`<pre><code>${net(c.join("\n"))}</code></pre>`); continue;
    }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*$/.exec(l))) { s.push(`<h${Math.min(4, m[1].length)} data-h="${net(cle(brut(m[2])))}">${enLigne(m[2])}</h${Math.min(4, m[1].length)}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { s.push("<hr>"); i++; continue; }
    if (l.includes("|") && trait(L[i + 1])) {
      const t = cellules(l), r = [];
      for (i += 2; i < L.length && L[i].trim() && L[i].includes("|"); i++) r.push(cellules(L[i]));
      s.push(`<div class="table"><table><tr>${t.map(c => `<th>${c}</th>`).join("")}</tr>${r.map(c => `<tr>${c.map(x => `<td>${x}</td>`).join("")}</tr>`).join("")}</table></div>`);
      continue;
    }
    if (/^\s*>/.test(l)) {
      const c = [];
      for (; i < L.length && /^\s*>/.test(L[i]); i++) c.push(L[i].replace(/^\s*> ?/, ""));
      const a = /^\[!(\w+)\][+-]?\s*(.*)$/.exec(c[0]);
      if (a) c[0] = a[2] ? `**${a[2]}**\n` : "";
      s.push(`<blockquote>${md(c.join("\n"))}</blockquote>`); continue;
    }
    if (point(l)) {
      const items = [];
      for (; i < L.length; i++) {
        const p = point(L[i]);
        if (p) items.push({ n: p[1].replace(/\t/g, "    ").length, o: /\d/.test(p[2]), t: p[3] });
        else if (L[i].trim() && /^\s+/.test(L[i])) items[items.length - 1].t += " " + L[i].trim();
        else if (!L[i].trim() && point(L[i + 1] || "")) continue;
        else break;
      }
      const liste = (a, b) => {
        const n = items[a].n, o = items[a].o; let h = "";
        for (let k = a; k < b;) {
          let f = k + 1;
          while (f < b && items[f].n > n) f++;
          const c = /^\[([ xX])\]\s+(.*)$/.exec(items[k].t);
          h += `<li${c ? ` class="case${c[1] === " " ? "" : " faite"}"` : ""}>${enLigne(c ? c[2] : items[k].t)}${f > k + 1 ? liste(k + 1, f) : ""}</li>`;
          k = f;
        }
        return o ? `<ol>${h}</ol>` : `<ul>${h}</ul>`;
      };
      items.forEach((x, k) => { if (k && x.n < items[0].n) x.n = items[0].n; });
      s.push(liste(0, items.length)); continue;
    }
    const p = [l.trim()];
    for (i++; i < L.length && L[i].trim() && !/^\s*(#{1,6}\s|>|```|~~~)/.test(L[i]) && !point(L[i]) && !(L[i].includes("|") && trait(L[i + 1])); i++) p.push(L[i].trim());
    s.push(`<p>${p.map(enLigne).join("<br>")}</p>`);
  }
  return s.join("");
}

/* ---------- Notes, décisions, liens ---------- */
function trouverNote(nom) {
  nom = nom.replace(/\.md$/, "");
  const bas = nom.toLowerCase(), N = D.notes, par = f => N.findIndex(f);
  for (const f of [n => n.c === nom, n => n.c.endsWith("/" + nom), n => n.t === nom, n => n.c.toLowerCase() === bas || n.c.toLowerCase().endsWith("/" + bas)]) { const i = par(f); if (i >= 0) return i; }
  return -1;
}
function ouvrirNote(i, titre, fois) {
  const n = D.notes[i];
  empiler({ v: "feuille", titre: n.t,
    html: () => {
      const de = n.c.split("/").slice(0, -1).map(x => x.replace(/^\d+ - /, "")).join(" › ");
      const corps = md(n.x), h1 = corps.startsWith("<h1") ? "" : `<h1>${net(n.t)}</h1>`;
      return h1 + corps + `<hr><p class="infos">${net(de || "Racine du coffre")} · mis à jour le ${jour(n.m)}</p>` + (n.b.length ? `<h3>Notes qui en parlent</h3><ul>${n.b.map(k => `<li><a href="#" data-l="${net(D.notes[k].c)}">${net(D.notes[k].t)}</a></li>`).join("")}</ul>` : "");
    },
    vise: c => {
      if (!titre) return;
      const k = cle(brut(titre.split("#").pop())), h = [...c.querySelectorAll("[data-h]")].filter(x => x.dataset.h === k)[fois || 0];
      if (h) { c.scrollTop = h.offsetTop - c.offsetTop - 8; h.classList.add("vise"); }
    } });
}
const details = v => v.map(d => `<details><summary>${enLigne(d.t)}<small>${jour(d.d)}${d.p === null ? " · " + net(d.s) : ""}</small></summary><p>${enLigne(d.x)}</p></details>`).join("");
function ouvrirProjet(k) {
  const p = D.projets[k];
  empiler({ v: "feuille", titre: p.n, html: () => (p.i !== null ? `<button class="bouton" data-note="${p.i}">Lire la note du projet</button>` : "") + `<p class="infos">${plus(p.v.length, "décision")}, la plus récente d'abord. Toucher une ligne pour la lire.</p>` + details(p.v.map(i => D.decisions[i])) });
}
function ouvrirDecisions(titre, v) { empiler({ v: "feuille", titre, html: () => details(v) }); }
function suivre(cible) {
  try { cible = decodeURIComponent(cible); } catch { /* un « % » écrit tel quel */ }
  if (cible.startsWith("carte:")) {
    const [d, b] = cible.slice(6).split("/"), i = D.cartes.findIndex(c => c.d === d);
    return i < 0 ? mot("Cette carte n'est pas dans le fichier.") : ouvrirCarte(i, b);
  }
  // Un chemin complet du PC : on repart du dossier numéroté du coffre (« 03 - IA/… »).
  cible = cible.replace(/^.*?\/(?=\d\d - )/, "");
  let i = trouverNote(cible);
  if (i >= 0) return ouvrirNote(i);
  const [nom, ...t] = cible.split("#");
  i = nom ? trouverNote(nom) : -1;
  if (i >= 0) return ouvrirNote(i, t.length && !t[t.length - 1].startsWith("^") ? t.join("#") : "");
  mot(/journal/i.test(nom) || /^\d{4}-\d\d-\d\d$/.test(nom) ? "Le journal est resté sur le PC." : "Ce fichier est resté sur le PC.");
}
document.addEventListener("click", e => {
  const a = e.target.closest("[data-l]");
  if (a) { e.preventDefault(); suivre(a.dataset.l); return; }
  const n = e.target.closest("[data-note]");
  if (n && !n.closest("#toile")) ouvrirNote(+n.dataset.note);
});

/* ---------- Gestes communs au plan et aux cartes : glisser, pincer, toucher, molette ---------- */
function gestes(el, g) {
  const doigts = new Map();
  let bouge = 0, avant = null, vx = 0, vy = 0, quand = 0, elan = 0, dernier = null;
  const etat = () => { const p = [...doigts.values()]; return p.length < 2 ? { x: p[0].x, y: p[0].y, d: 0 } : { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2, d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) }; };
  const pos = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  el.addEventListener("pointerdown", e => {
    cancelAnimationFrame(elan); g.debut();
    try { el.setPointerCapture(e.pointerId); } catch { /* pointeur déjà levé */ }
    if (!doigts.size) bouge = 0;
    doigts.set(e.pointerId, pos(e)); avant = etat(); vx = vy = 0; quand = e.timeStamp;
    if (doigts.size > 1) bouge = 99;
  });
  el.addEventListener("pointermove", e => {
    if (!doigts.has(e.pointerId)) return;
    doigts.set(e.pointerId, pos(e));
    const n = etat(), dx = n.x - avant.x, dy = n.y - avant.y, dt = Math.max(1, e.timeStamp - quand);
    bouge += Math.abs(dx) + Math.abs(dy);
    if (bouge < 8) return;
    vx = vx * .6 + dx / dt * .4; vy = vy * .6 + dy / dt * .4; quand = e.timeStamp;
    g.glisser(dx, dy);
    if (avant.d && n.d) g.zoomer(n.x, n.y, n.d / avant.d);
    avant = n;
  });
  const fin = e => {
    if (!doigts.has(e.pointerId)) return;
    const p = doigts.get(e.pointerId);
    doigts.delete(e.pointerId);
    if (doigts.size) { avant = etat(); vx = vy = 0; return; }
    if (e.type === "pointerup" && bouge < 8) {
      if (dernier && e.timeStamp - dernier.t < 300 && Math.hypot(p.x - dernier.x, p.y - dernier.y) < 30 && g.double) { dernier = null; g.double(p.x, p.y); }
      else { dernier = { t: e.timeStamp, x: p.x, y: p.y }; g.toucher(p.x, p.y); }
      return;
    }
    if (e.timeStamp - quand > 80) { g.fin(); return; }
    let t = performance.now();
    const pas = n => {
      const dt = Math.min(40, n - t); t = n;
      g.glisser(vx * dt, vy * dt); const f = Math.exp(-dt / 180); vx *= f; vy *= f;
      if (Math.hypot(vx, vy) > .02) elan = requestAnimationFrame(pas); else g.fin();
    };
    elan = requestAnimationFrame(pas);
  };
  el.addEventListener("pointerup", fin); el.addEventListener("pointercancel", fin);
  el.addEventListener("wheel", e => { e.preventDefault(); const p = pos(e); g.debut(); g.zoomer(p.x, p.y, Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016))); g.fin(); }, { passive: false });
}

/* ---------- Le plan : plus on zoome sur une case, plus elle s'ouvre ---------- */
function rangees(z, poids, forme) {
  const n = poids.length, total = poids.reduce((a, b) => a + b, 0);
  let mieux = null;
  for (let k = 1; k <= Math.min(n, 24); k++) {
    const coupes = [0]; let cumul = 0, i = 0;
    for (let r = 1; r < k; r++) {
      const cible = total * r / k, d = coupes[coupes.length - 1];
      while (i < n - (k - r) && (i <= d || cumul + poids[i] / 2 <= cible)) cumul += poids[i++];
      coupes.push(i);
    }
    coupes.push(n);
    const s = []; let y = z.y;
    for (let r = 0; r < k; r++) {
      const v = poids.slice(coupes[r], coupes[r + 1]), som = v.reduce((a, b) => a + b, 0), h = z.h * som / total;
      let x = z.x;
      for (const p of v) { const l = z.l * p / som; s.push({ x, y, l, h }); x += l; }
      y += h;
    }
    const e = s.map(r => Math.abs(Math.log(r.l / r.h / forme))), note = e.reduce((a, b) => a + b, 0) / n + Math.max(...e);
    if (!mieux || note < mieux[0] - 1e-9) mieux = [note, s];
  }
  return mieux[1];
}
const quart = v => Math.round(v * 4) / 4;
function caseNote(i, k) {
  const n = D.notes[i], vus = {};
  const partie = s => {
    const t = s.t || "Introduction", c = { t, r: s.r, k, i, h: s.t, e: [], d: "" };
    if (s.t) { const x = cle(s.t); c.f = vus[x] = (vus[x] ?? -1) + 1; }
    const taille = x => x.p + x.e.reduce((a, y) => a + taille(y), 0);
    c.p = quart(borne(Math.sqrt(taille(s) / 500), 1, 1.8));
    if (s.e.length) {
      if (s.p > 1) c.e.push({ t: "En bref", r: s.r, k, i, h: s.t, f: c.f, e: [], d: "", p: 1 });
      c.e.push(...s.e.map(partie)); c.d = plus(s.e.length, "sous-partie");
    }
    return c;
  };
  const seul = n.s.length === 1 && !n.s[0].t && !n.s[0].e.length;
  const c = { t: n.t, r: n.r, k, i, h: "", note: true, e: seul ? [] : n.s.map(partie), p: 1, m: n.m };
  c.d = c.e.length ? plus(c.e.length, "partie") : "";
  return c;
}
const racine = (() => {
  const r = { t: "Second cerveau", e: [], racine: true };
  D.notes.map((n, i) => i).sort((a, b) => D.notes[a].c < D.notes[b].c ? -1 : 1).forEach(i => {
    const n = D.notes[i], nom = n.d || "Accueil";
    let d = r.e.find(x => x.t === nom);
    if (!d) r.e.push(d = { t: nom, e: [], k: r.e.length });
    let ou = d;
    if (n.h) { ou = d.e.find(x => x.groupe && x.t === n.h); if (!ou) d.e.push(ou = { t: n.h, e: [], k: d.k, groupe: true }); }
    ou.e.push(caseNote(i, d.k));
  });
  const nb = c => c.note ? 1 : c.e.reduce((a, x) => a + nb(x), 0);
  const fermer = (c, plusGrand) => { const n = nb(c); c.d = plus(n, "note"); c.m = c.e.map(x => x.m).sort().pop(); c.r = c.e.length === 1 ? c.e[0].r : c.e.map(x => x.t).join(" · "); c.p = quart(Math.sqrt(n) + plusGrand); };
  for (const d of r.e) {
    d.e.forEach(t => t.groupe && fermer(t, .4));
    d.e.sort((a, b) => !!b.groupe - !!a.groupe);
    const gros = Math.max(1, ...d.e.map(x => x.p));
    d.e.forEach(x => x.p = Math.max(x.p, quart(gros * .4)));
    fermer(d, 1.5);
  }
  return r;
})();
const toile = $("#plan"), ctx = toile.getContext("2d");
let W = 0, H = 0, cam = { x: 0, y: 0, k: 1 }, prevu = false, course = 0;
function disposer(c, z) {
  Object.assign(c, z);
  if (!c.e.length) return;
  const marge = c.racine ? 0 : Math.min(c.l, c.h_) * .022, bandeau = c.racine ? 0 : Math.min(c.h_ * .115, c.l * .085);
  const zone = { x: c.x + marge, y: c.y + bandeau, l: c.l - 2 * marge, h: c.h_ - bandeau - marge };
  const r = rangees(zone, c.e.map(x => x.p), W < H ? 1.15 : 1.4);
  c.e.forEach((e, i) => { const p = r[i], j = Math.min(p.l, p.h) * .025; disposer(e, { x: p.x + j, y: p.y + j, l: p.l - 2 * j, h_: p.h - 2 * j }); });
}
function mesurer() {
  const r = toile.parentElement.getBoundingClientRect();
  if (!r.width || (r.width === W && r.height === H)) return;
  W = r.width; H = r.height;
  const d = Math.min(3, devicePixelRatio || 1);
  toile.width = W * d; toile.height = H * d; ctx.setTransform(d, 0, 0, d, 0, 0);
  disposer(racine, { x: 0, y: 0, l: W - 16, h_: H - 16 });
  cam = vue(racine); redessiner();
}
const vue = c => {
  let k = Math.min((W - 16) / c.l, (H - 16) / c.h_);
  if (!c.racine && c.e.length) k = Math.max(k, 314 / c.l, 158 / c.h_);
  const v = { x: c.x + c.l / 2, y: c.y + c.h_ / 2, k };
  // Trop large une fois ouverte : on montre son début.
  if (c.l * k > W) v.x = c.x + (W / 2 - 8) / k;
  return v;
};
const ouverture = (l, h) => borne((Math.min(l / 250, h / 125) - 1) / .12, 0, 1);
const lignesVues = new Map();
function lignes(t, police, l, max) {
  const q = police + "|" + Math.round(l) + "|" + max + "|" + t;
  let v = lignesVues.get(q);
  if (v) return v;
  if (lignesVues.size > 3000) lignesVues.clear();
  ctx.font = police; v = [];
  const large = s => ctx.measureText(s).width;
  const couper = s => { if (large(s) <= l) return s; let a = 0, b = s.length; while (a < b) { const m = (a + b + 1) >> 1; if (large(s.slice(0, m).trimEnd() + "…") <= l) a = m; else b = m - 1; } return s.slice(0, a).trimEnd() + "…"; };
  const mots = t.slice(0, 700).split(/\s+/); let i = 0;
  while (i < mots.length && v.length < max) {
    if (v.length === max - 1) { v.push(couper(mots.slice(i, i + 40).join(" "))); break; }
    let s = mots[i++];
    while (i < mots.length && large(s + " " + mots[i]) <= l) s += " " + mots[i++];
    v.push(couper(s));
  }
  lignesVues.set(q, v);
  return v;
}
const P6 = t => `600 ${t}px Poppins,sans-serif`, P4 = t => `400 ${t}px Poppins,sans-serif`;
function fermee(c, x, y, l, h, a) {
  const E = ENCRES[theme], coul = rvb(teinte(c.k));
  ctx.globalAlpha = a;
  const pad = borne(l * .07, 4, 13), la = l - 2 * pad;
  if (la < 26 || h < 17) { ctx.fillStyle = coul; ctx.beginPath(); ctx.arc(x + l / 2, y + h / 2, borne(Math.min(l, h) * .16, 1, 4), 0, 7); ctx.fill(); return; }
  if (h < 74 || l < 100) {
    let t = borne(Math.min(l / 8, h / 3), 9, 13);
    // Un mot trop long pour la case rapetisse le nom plutôt que d'être coupé.
    const mots = c.long ??= c.t.split(/\s+/).reduce((a, b) => b.length > a.length ? b : a, "");
    ctx.font = P6(t); t = borne(t * Math.min(1, la * .96 / ctx.measureText(mots).width), 7.5, 13);
    const max = Math.max(1, Math.floor((h - 5) / (t * 1.25)));
    const v = lignes(c.t, P6(t), la, Math.min(4, max)), reste = h - v.length * t * 1.25;
    let yy = y + reste / 2 + t * .95;
    ctx.font = P6(t); ctx.fillStyle = E.encre; ctx.textAlign = "center";
    const sous = c.d && reste > 20;
    if (sous) yy -= 7;
    for (const s of v) { ctx.fillText(s, x + l / 2, yy); yy += t * 1.25; }
    if (sous) { ctx.font = P4(10.5); ctx.fillStyle = E.gris; ctx.fillText(lignes(c.d, P4(10.5), la, 1)[0], x + l / 2, yy + 2); }
    ctx.textAlign = "left"; return;
  }
  const t = borne(l / 11, 12, 18);
  let yy = y + pad;
  ctx.fillStyle = coul; ctx.beginPath(); ctx.roundRect(x + pad, yy, 22, 3.5, 2); ctx.fill();
  yy += 8 + t;
  ctx.font = P6(t); ctx.fillStyle = E.encre;
  for (const s of lignes(c.t, P6(t), la, Math.min(3, Math.floor((h - pad * 2 - 8) / (t * 1.25))))) { ctx.fillText(s, x + pad, yy); yy += t * 1.25; }
  const bas = y + h - pad;
  const bout = [c.d, c.m && l > 150 ? jour(c.m) : ""].filter(Boolean).join(" · ");
  if (bout && yy < bas) { ctx.font = P4(11.5); ctx.fillStyle = E.gris; ctx.fillText(lignes(bout, P4(11.5), la, 1)[0], x + pad, yy); yy += 18; }
  yy += 3;
  const ici = Math.floor((bas - yy) / 17) + 1;
  if (c.r && ici > 0) { ctx.font = P4(12.5); ctx.fillStyle = E.douce; for (const s of lignes(c.r, P4(12.5), la, Math.min(9, ici))) { ctx.fillText(s, x + pad, yy); yy += 17; } }
}
function tracer(c, prof, a) {
  const k = cam.k, x = (c.x - cam.x) * k + W / 2, y = (c.y - cam.y) * k + H / 2, l = c.l * k, h = c.h_ * k;
  if (x > W || y > H || x + l < 0 || y + h < 0 || l < 3 || h < 3) return;
  const B = BASES[theme], o = c.racine ? 1 : c.e.length ? ouverture(l, h) : 0;
  if (!c.racine) {
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.roundRect(x, y, l, h, borne(Math.min(l, h) * .07, 2, 16));
    ctx.fillStyle = melange(prof % 2 ? B.surface : B.boite, teinte(c.k), [0, .1, .06, .035][Math.min(3, prof)]); ctx.fill();
    ctx.strokeStyle = melange(B.filet, teinte(c.k), .3); ctx.lineWidth = 1; ctx.stroke();
    if (o < .5) fermee(c, x, y, l, h, a * (1 - 2 * o));
  }
  // Le résumé s'efface d'abord, le contenu apparaît ensuite : jamais deux textes l'un sur l'autre.
  if (o <= .5) return;
  a *= 2 * o - 1;
  if (!c.racine) {
    const bh = Math.min(h * .115, l * .085), t = borne(bh * .56, 8, 24), E = ENCRES[theme];
    ctx.globalAlpha = a;
    ctx.fillStyle = rvb(teinte(c.k)); ctx.beginPath(); ctx.arc(x + bh * .5, y + bh * .55, t * .24, 0, 7); ctx.fill();
    ctx.font = P4(t * .72); const ld = c.d ? ctx.measureText(c.d).width : 0;
    ctx.font = P6(t); ctx.fillStyle = E.encre;
    const libre = l - bh * 1.6 - (ld < l * .4 ? ld + 10 : 0);
    ctx.fillText(lignes(c.t, P6(t), libre, 1)[0], x + bh * .92, y + bh * .55 + t * .36);
    if (ld && ld < l * .4) { ctx.font = P4(t * .72); ctx.fillStyle = E.gris; ctx.fillText(c.d, x + l - ld - bh * .4, y + bh * .55 + t * .3); }
  }
  for (const e of c.e) tracer(e, prof + 1, a);
}
function redessiner() { if (!prevu) { prevu = true; requestAnimationFrame(() => { prevu = false; if (W) dessiner(); }); } }
let filVu = "";
function dessiner() {
  ctx.globalAlpha = 1; ctx.fillStyle = rvb(BASES[theme].fond); ctx.fillRect(0, 0, W, H);
  tracer(racine, 0, 1); ctx.globalAlpha = 1;
  const s = suite(), n = s.length > 1 ? s[s.length - 1] : null, b = $("#lire");
  b.hidden = !(n && n.i !== undefined && onglet === "cerveau");
  if (!b.hidden) { const t = "Lire « " + (n.h || n.t) + " »"; if (b.textContent !== t) b.textContent = t; b.onclick = () => ouvrirNote(n.i, n.h, n.f); }
  const f = s.map(c => c.t).join("›");
  if (f !== filVu && onglet === "cerveau") { filVu = f; fil(s); }
}
/* Les cases qui remplissent l'écran, de la racine à la plus petite. */
function suite() {
  const s = [racine]; let c = racine;
  while ((c = c.e.find(e => e.x <= cam.x && cam.x <= e.x + e.l && e.y <= cam.y && cam.y <= e.y + e.h_)) && (c.l * cam.k > W * .62 || c.h_ * cam.k > H * .72)) s.push(c);
  return s;
}
function fil(s) {
  const f = $("#fil"); f.textContent = "";
  s.forEach((c, i) => { if (i) f.append(Object.assign(document.createElement("span"), { textContent: "›" })); const b = document.createElement("button"); b.textContent = c.t; if (c.x !== undefined) b.onclick = () => zoomer(c); f.append(b); });
  f.scrollLeft = 9999;
}
function aller(v) {
  cancelAnimationFrame(course);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { cam = v; redessiner(); return; }
  const a = { ...cam }, t0 = performance.now(), duree = 340;
  const pas = t => {
    const u = borne((t - t0) / duree, 0, 1), e = 1 - Math.pow(1 - u, 3), k = a.k * Math.pow(v.k / a.k, e);
    const s = Math.abs(v.k / a.k - 1) < .001 ? e : (1 / a.k - 1 / k) / (1 / a.k - 1 / v.k);
    cam = { x: a.x + (v.x - a.x) * s, y: a.y + (v.y - a.y) * s, k }; dessiner();
    if (u < 1) course = requestAnimationFrame(pas); else { cam = { ...v }; redessiner(); }
  };
  course = requestAnimationFrame(pas);
}
function zoomer(c) { const a = { ...cam }; empiler({ v: "zoom", defaire: () => aller(a) }); aller(vue(c)); }
gestes(toile, {
  debut() { cancelAnimationFrame(course); },
  glisser(dx, dy) { cam.x = borne(cam.x - dx / cam.k, 0, racine.l); cam.y = borne(cam.y - dy / cam.k, 0, racine.h_); redessiner(); },
  zoomer(x, y, f) {
    const k = borne(cam.k * f, .8, 4000), wx = cam.x + (x - W / 2) / cam.k, wy = cam.y + (y - H / 2) / cam.k;
    cam = { k, x: borne(wx - (x - W / 2) / k, 0, racine.l), y: borne(wy - (y - H / 2) / k, 0, racine.h_) }; redessiner();
  },
  fin() {},
  toucher(x, y) {
    const wx = cam.x + (x - W / 2) / cam.k, wy = cam.y + (y - H / 2) / cam.k;
    let c = racine, ferme = false;
    for (;;) {
      const e = c.e.find(q => q.x <= wx && wx <= q.x + q.l && q.y <= wy && wy <= q.y + q.h_);
      if (!e) break;
      c = e;
      if (!c.e.length || ouverture(c.l * cam.k, c.h_ * cam.k) < .5) { ferme = true; break; }
    }
    if (c.racine) return;
    if (ferme && !c.e.length) ouvrirNote(c.i, c.h, c.f);
    else if (ferme || !suite().includes(c)) zoomer(c);
    else if (c.i !== undefined) ouvrirNote(c.i, c.h, c.f);
  }
});

/* ---------- Cartes : le dessin du Tableau blanc, net à chaque zoom ---------- */
const reserve = document.createElement("div");
reserve.innerHTML = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${D.pictos.map((p, i) => `<image id="pk${i}" width="32" height="32" href="${p}"/>`).join("")}</defs></svg>`;
document.body.append(reserve);
const T = $("#toile"), dessin = T.querySelector(".dessin");
let carte = null, vc = { x: 0, y: 0, k: 1 }, pose = null, attente = 0, noms = [], svg = null, cadre = null, texte = 14;
function carteDe(h) {
  if (carte === h.i && !h.bloc) return;
  const c = D.cartes[h.i];
  $("#c-carte h1").textContent = c.t;
  if (carte !== h.i) {
    carte = h.i;
    dessin.innerHTML = c.g; svg = dessin.querySelector("svg");
    const v = svg.getAttribute("viewBox").split(/\s+/).map(Number);
    cadre = { x: v[0], y: v[1], l: v[2], h: v[3] };
    svg.removeAttribute("width"); svg.removeAttribute("height"); svg.setAttribute("preserveAspectRatio", "xMidYMid meet");
    $("#noms").textContent = ""; noms = [];
    c.b.filter(b => (b.f === "cadre" || b.f === "puce") && b.t.trim()).sort((a, b) => b.l * b.h - a.l * a.h).forEach(b => {
      const g = svg.querySelector(`g[id="${CSS.escape(b.i)}"] text`), s = document.createElement("span");
      s.textContent = b.t.split("\n")[0]; $("#noms").append(s);
      noms.push({ b, s, t: g ? parseFloat(g.getAttribute("font-size")) || 16 : 16 });
    });
    noms.forEach(n => { n.l = n.s.offsetWidth; n.h = n.s.offsetHeight; });
    // La taille de texte la plus courante dit à partir de quel zoom la carte se lit.
    const tailles = [...svg.querySelectorAll("text")].map(t => parseFloat(t.getAttribute("font-size")) || 14).sort((a, b) => a - b);
    texte = tailles[tailles.length >> 1] || 14;
    toute();
  }
  if (h.bloc) { const b = c.b.find(b => b.i === h.bloc); h.bloc = ""; if (b) viser(b); }
}
function toute() { vc = { x: cadre.x + cadre.l / 2, y: cadre.y + cadre.h / 2, k: Math.min(T.clientWidth / cadre.l, T.clientHeight / cadre.h) * .97 }; poser(); }
function viser(b) {
  const zone = b.f === "cadre" || b.f === "puce", l = zone ? b.l * 1.06 : Math.max(b.l, 420), h = zone ? b.h * 1.06 : Math.max(b.h, 260);
  vc = { x: b.x + b.l / 2, y: b.y + b.h / 2, k: Math.min(T.clientWidth / l, T.clientHeight / h) }; poser();
}
/* Redessine net pour la vue du moment, avec une demi-page de marge autour. */
function poser() {
  clearTimeout(attente); attente = 0;
  const l = T.clientWidth, h = T.clientHeight; pose = { ...vc };
  Object.assign(dessin.style, { width: 2 * l + "px", height: 2 * h + "px", left: -l / 2 + "px", top: -h / 2 + "px", transform: "none" });
  svg.setAttribute("viewBox", `${vc.x - l / vc.k} ${vc.y - h / vc.k} ${2 * l / vc.k} ${2 * h / vc.k}`);
  nommer();
}
function bouger() {
  const e = vc.k / pose.k, dx = (pose.x - vc.x) * vc.k, dy = (pose.y - vc.y) * vc.k;
  dessin.style.transform = `translate(${dx}px,${dy}px) scale(${e})`;
  nommer();
  if (!attente) attente = setTimeout(poser, 160);
}
/* De loin, le nom des zones reste lisible. */
function nommer() {
  const l = T.clientWidth, h = T.clientHeight, pris = [];
  for (const n of noms) {
    const b = n.b, x = (b.x - vc.x) * vc.k + l / 2, y = (b.y - vc.y) * vc.k + h / 2, bl = b.l * vc.k, bh = b.h * vc.k;
    const px = n.b.f === "puce" ? x + bl / 2 - n.l / 2 : x + 3, py = n.b.f === "puce" ? y + bh / 2 - n.h / 2 : y + 3;
    const r = [px, py, px + n.l, py + n.h, n.s.textContent];
    const vu = !pris.some(q => q[4] === n.s.textContent) && n.t * vc.k < 8.5 && bl > 34 && px < l && py < h && r[2] > 0 && r[3] > 0 && !pris.some(q => q[0] < r[2] && r[0] < q[2] && q[1] < r[3] && r[1] < q[3]);
    n.s.style.visibility = vu ? "visible" : "hidden";
    if (vu) { pris.push(r); n.s.style.transform = `translate(${px}px,${py}px)`; }
  }
}
gestes(T, {
  debut() {},
  glisser(dx, dy) { vc.x = borne(vc.x - dx / vc.k, cadre.x, cadre.x + cadre.l); vc.y = borne(vc.y - dy / vc.k, cadre.y, cadre.y + cadre.h); bouger(); },
  zoomer(x, y, f) {
    const l = T.clientWidth, h = T.clientHeight, mini = Math.min(l / cadre.l, h / cadre.h) * .8, k = borne(vc.k * f, mini, 6);
    vc.x += (x - l / 2) * (1 / vc.k - 1 / k); vc.y += (y - h / 2) * (1 / vc.k - 1 / k); vc.k = k; bouger();
  },
  fin() { poser(); },
  toucher(x, y) {
    const r = T.getBoundingClientRect(), g = document.elementFromPoint(r.left + x, r.top + y)?.closest("#toile g[id]"), b = g && D.cartes[carte].b.find(b => b.i === g.id);
    // Trop petit pour être lu : on s'approche d'abord.
    if (b && b.f === "puce" && b.l * vc.k < 150) { viser({ ...b, x: b.x - b.l / 2, y: b.y - b.h, l: b.l * 2, h: b.h * 3 }); return; }
    if (vc.k * texte < 7) { this.zoomer(x, y, Math.min(6, 13 / texte / vc.k)); poser(); return; }
    if (!b || !b.n) return;
    if (/\.md(#.*)?$/.test(b.n.trim())) suivre(b.n.trim()); else empiler({ v: "feuille", titre: b.t.split("\n")[0], html: () => md(b.n) });
  }
});
function ouvrirCarte(i, bloc) { empiler({ v: "carte", i, bloc }); }
$("#b-zones").innerHTML = icone(I.liste); $("#b-tout").innerHTML = icone(I.tout);
$("#b-tout").onclick = toute;
$("#b-zones").onclick = () => {
  if (haut().v === "zones") return reculer();
  const z = $("#zones");
  z.innerHTML = `<p class="infos">Toucher un nom pour y aller, ou la liste pour lire ses blocs.</p>`;
  const vus = new Set();
  noms.forEach(n => {
    const nom = n.b.t.split("\n")[0], dedans = D.cartes[carte].b.filter(b => dans(b, n.b));
    if (vus.has(nom)) return; vus.add(nom);
    const d = document.createElement("div"), b = document.createElement("button"); d.className = "zone"; b.className = "fiche"; b.textContent = nom;
    b.onclick = () => { reculer(); viser(n.b); }; d.append(b);
    if (dedans.length > 1) { const q = document.createElement("button"); q.className = "fiche"; q.innerHTML = icone(I.liste); q.setAttribute("aria-label", "Lire en liste : " + nom); q.onclick = () => ouvrirListe(nom, dedans); d.append(q); }
    z.append(d);
  });
  if (noms.length) empiler({ v: "zones" }); else mot("Cette carte n'a pas de zones.");
};
const dans = (b, z) => b !== z && z.f === "cadre" && b.f !== "cadre" && b.x + b.l / 2 >= z.x && b.x + b.l / 2 <= z.x + z.l && b.y + b.h / 2 >= z.y && b.y + b.h / 2 <= z.y + z.h;
/* Les blocs d'une zone, de haut en bas : plus facile à lire sur un écran étroit. */
function ouvrirListe(nom, v) {
  const i = carte;
  v = v.filter(b => b.t.trim() && b.t.split("\n")[0] !== nom).sort((a, b) => a.y - b.y || a.x - b.x);
  empiler({ v: "feuille", titre: nom, html: () => v.map(b => {
    const [t, ...suite] = b.t.split("\n"), e = { oui: "actif", non: "rouge" }[b.e];
    const note = /\.md(#.*)?$/.test(b.n.trim());
    return `<${note ? `button data-l="${net(b.n.trim())}"` : "div"} class="fiche"><b>${e ? `<span class="point ${e}"></span>` : ""}<span>${enLigne(t)}</span></b>${b.q ? `<small>${net(b.q)}</small>` : ""}${b.s || suite.length ? `<div class="reste">${[b.s, ...suite].filter(Boolean).map(enLigne).join("<br>")}</div>` : ""}</${note ? "button" : "div"}>`;
  }).join("") + `<p><a href="#" data-l="carte:${net(D.cartes[i].d)}">Voir toute la carte</a></p>` });
}

/* ---------- Pages en liste ---------- */
const bouton = (h, f, ou) => { const b = document.createElement("button"); b.className = "fiche"; b.innerHTML = h; b.onclick = f; ou.append(b); };
const titreGroupe = (t, n, ou) => ou.insertAdjacentHTML("beforeend", `<h2 class="groupe">${net(t)} <i>${n}</i></h2>`);
{
  const p = $("#p-projets");
  p.innerHTML = `<p class="infos">État au ${D.quand}. Vert : une décision depuis moins de 7 jours. Jaune : moins de 30. Gris : plus ancien.</p>`;
  D.projets.forEach((x, k) => { const d = D.decisions[x.v[0]]; bouton(`<b><span class="point ${x.e}"></span>${net(x.n)}</b><small>${plus(x.v.length, "décision")}${d ? " · dernière le " + jour(d.d) : ""}</small>${d ? `<p>${net(d.t)}</p>` : ""}`, () => ouvrirProjet(k), p); });
  const seules = new Map();
  D.decisions.forEach(d => { if (d.p === null) seules.set(d.s, [...(seules.get(d.s) || []), d]); });
  if (seules.size) { titreGroupe("Autres décisions", plus(seules.size, "sujet"), p); seules.forEach((v, s) => bouton(`<b>${net(s)}</b><small>${plus(v.length, "décision")} · ${jour(v[0].d)}</small>`, () => ouvrirDecisions(s, v), p)); }
  const f = $("#p-faire");
  f.innerHTML = `<p class="infos">État au ${D.quand}. Lecture seule.</p>`;
  ["À trancher", "Projets qui attendent", "Remarques à traiter", "Pistes notées dans le coffre"].forEach((nom, o) => {
    const v = D.faire.filter(a => a.o === o); if (!v.length) return;
    titreGroupe(nom, v.length, f); let g = "";
    v.forEach(a => {
      if (a.g && a.g !== g) { g = a.g; f.insertAdjacentHTML("beforeend", `<p class="sous">${net(g)}</p>`); }
      bouton(`<b>${o < 2 ? '<span class="point rouge"></span>' : ""}<span>${net(a.t)}</span></b>${a.d ? `<small>${jour(a.d)}</small>` : ""}${a.r ? `<p>${net(a.r)}</p>` : ""}`, () => empiler({ v: "feuille", titre: nom, html: () => `<h1>${net(a.t)}</h1>` + md(a.x) }), f);
    });
  });
  const c = $("#p-cartes");
  c.innerHTML = `<p class="infos">${plus(D.cartes.length, "carte")}. Pincer pour zoomer, toucher un bloc pour lire sa note.</p>`;
  D.cartes.map((x, i) => i).sort((a, b) => D.cartes[a].m < D.cartes[b].m ? 1 : -1).forEach(i => { const x = D.cartes[i]; bouton(`<b>${net(x.t)}</b><small>${plus(x.b.length, "bloc")} · modifiée le ${jour(x.m)}</small>${x.u ? `<p>${net(x.u)}</p>` : ""}`, () => ouvrirCarte(i), c); });
}

/* ---------- Recherche ---------- */
const index = [];
const brut = s => s.replace(/!?\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/^\s*[|:\- ]+$/gm, "").replace(/\\?\|/g, " · ").replace(/[#*`>\\]/g, "").replace(/\[!?\w*\]/g, "").replace(/\s+/g, " ").replace(/(· ?){2,}/g, "· ");
D.notes.forEach((n, i) => index.push({ t: n.t, x: brut(n.x), g: "Note", f: () => ouvrirNote(i) }));
D.decisions.forEach(d => index.push({ t: d.t, x: d.x, g: "Décision du " + jour(d.d) + " · " + d.s, f: () => ouvrirDecisions(d.s, [d]), ouvert: true }));
D.cartes.forEach((c, i) => c.b.forEach(b => b.t.trim() && index.push({ t: b.t.replace(/\n/g, " "), x: "", g: "Carte « " + c.t + " »", f: () => ouvrirCarte(i, b.i) })));
$("#b-chercher").innerHTML = icone(I.loupe);
$("#b-chercher").onclick = () => empiler({ v: "chercher" });
let tq;
$("#q").addEventListener("input", () => { clearTimeout(tq); tq = setTimeout(chercher, 130); });
$("#q").addEventListener("keydown", e => { if (e.key === "Enter") e.target.blur(); });
function chercher() {
  const q = simple($("#q").value.trim()), ou = $("#trouve"); ou.textContent = ""; ou.scrollTop = 0;
  if (q.length < 2) return;
  const mots = q.split(/\s+/), r = [];
  for (const e of index) {
    e.st ??= simple(e.t); e.sx ??= simple(e.x);
    if (!mots.every(m => e.st.includes(m) || e.sx.includes(m))) continue;
    r.push([e.st === q ? 0 : e.st.startsWith(q) ? 1 : mots.every(m => e.st.includes(m)) ? 2 : 3, e]);
  }
  r.sort((a, b) => a[0] - b[0]);
  ou.innerHTML = `<p class="infos">${r.length ? plus(r.length, "résultat") + (r.length > 60 ? ", les 60 premiers sont affichés" : "") : "Rien trouvé."}</p>`;
  for (const [, e] of r.slice(0, 60)) {
    let p = "";
    if (e.x) { const m = mots.find(m => e.sx.includes(m)), i = m ? e.sx.indexOf(m) : 0; p = (i > 50 ? "…" : "") + e.x.slice(Math.max(0, i - 50), i + 110).trim() + "…"; }
    bouton(`<b>${net(e.t)}</b><small>${net(e.g)}</small>${p ? `<p>${net(p)}</p>` : ""}`, e.f, ou);
  }
}

/* ---------- Onglets et thème ---------- */
const PAGES = [["cerveau", "Cerveau", "Second cerveau"], ["projets", "Projets", "Projets"], ["faire", "À faire", "À faire"], ["cartes", "Cartes", "Cartes"]];
let onglet = "cerveau";
function changer(p) {
  onglet = p;
  PAGES.forEach(([id]) => { $("#p-" + id).hidden = id !== p; const b = $("#o-" + id); if (id === p) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  filVu = "";
  if (p === "cerveau") { mesurer(); redessiner(); } else fil([{ t: PAGES.find(x => x[0] === p)[2] }]);
}
PAGES.forEach(([id, nom]) => {
  const b = document.createElement("button"); b.id = "o-" + id; b.innerHTML = icone(I[id]) + nom;
  b.onclick = () => { if (id === onglet) { if (id === "cerveau") aller(vue(racine)); else $("#p-" + id).scrollTo({ top: 0, behavior: "smooth" }); return; } const a = onglet; empiler({ v: "onglet", defaire: () => changer(a) }); changer(id); };
  $("nav").append(b);
});
$("#b-theme").innerHTML = icone(I.soleil);
function habiller() { document.documentElement.dataset.theme = theme; redessiner(); }
$("#b-theme").onclick = () => { theme = theme === "sombre" ? "clair" : "sombre"; try { localStorage.setItem("theme", theme); } catch { /* aperçu isolé */ } habiller(); };
addEventListener("resize", () => { if (onglet === "cerveau") mesurer(); if (carte !== null && !$("#c-carte").hidden) poser(); });
habiller(); changer("cerveau");
if (document.fonts) document.fonts.load("600 14px Poppins").then(() => document.fonts.load("400 14px Poppins")).then(() => { lignesVues.clear(); redessiner(); }).catch(() => {});
