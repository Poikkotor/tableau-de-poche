"use strict";
/* Application du tableau de poche. Elle ne contient aucune donnée : l'utilisateur choisit son fichier
   « Tableau de poche.html » (Google Drive, par le sélecteur de l'iPhone) ; il est gardé dans le téléphone, nulle part ailleurs. */
(() => {
  const $ = s => document.querySelector(s);
  const base = () => new Promise((oui, non) => {
    const d = indexedDB.open("tableau-de-poche", 1);
    d.onupgradeneeded = () => d.result.createObjectStore("fichier");
    d.onsuccess = () => oui(d.result); d.onerror = () => non(d.error);
  });
  const faire = async (mode, f) => {
    const b = await base();
    try {
      return await new Promise((oui, non) => { const t = b.transaction("fichier", mode), q = f(t.objectStore("fichier")); t.oncomplete = () => oui(q.result); t.onerror = t.onabort = () => non(t.error); });
    } finally { b.close(); }
  };
  const lire = () => faire("readonly", m => m.get("tableau"));
  const garder = x => faire("readwrite", m => m.put(x, "tableau"));
  const effacer = () => faire("readwrite", m => m.delete("tableau"));

  /* Les données sont écrites dans le fichier HTML entre deux balises ; le reste du fichier n'est jamais exécuté. */
  function extraire(texte) {
    const debut = '<script type="application/json" id="donnees">', i = texte.indexOf(debut);
    if (i < 0) throw new Error("Ce n'est pas le bon fichier. Choisissez « Tableau de poche.html » (pas le PDF).");
    const f = texte.indexOf("</script>", i), json = texte.slice(i + debut.length, f < 0 ? undefined : f);
    let d;
    try { d = JSON.parse(json); } catch { throw new Error("Le fichier est incomplet. Attendez la fin du téléchargement, puis recommencez."); }
    if (!["notes", "decisions", "projets", "faire", "cartes", "pictos"].every(k => Array.isArray(d[k]))) throw new Error("Ce fichier ne contient pas un tableau complet.");
    return { json, quand: String(d.quand) };
  }
  const dire = (t, rate) => document.querySelectorAll(".etat").forEach(e => { e.textContent = t; e.classList.toggle("rate", !!rate); });

  async function recevoir(fichier) {
    if (!fichier) return;
    dire("Lecture du fichier…");
    try {
      if (/\.pdf$/i.test(fichier.name)) throw new Error("C'est le PDF. Choisissez « Tableau de poche.html ».");
      const { json, quand } = extraire(await fichier.text());
      await garder({ json, quand });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      location.reload();
    } catch (e) { dire(e.message || "Ce fichier n'a pas pu être lu.", true); }
  }

  function ouvrir(x) {
    $("#donnees").textContent = x.json;
    $("#accueil").hidden = true; $("#appli").hidden = false;
    $("#date").textContent = x.quand;
    const s = document.createElement("script"); s.src = "page.js";
    s.onerror = () => { $("#appli").hidden = true; $("#accueil").hidden = false; dire("Une partie de l'application manque. Reconnectez-vous à Internet, puis relancez-la.", true); };
    document.body.append(s);
    $("#b-reglages").onclick = () => { empiler({ v: "reglages", defaire: () => { $("#c-reglages").hidden = true; } }); dire(""); $("#c-reglages").hidden = false; };
    $("#b-effacer").onclick = async e => {
      const b = e.currentTarget;
      if (!b.dataset.sur) { b.dataset.sur = "1"; b.textContent = "Toucher encore pour confirmer"; setTimeout(() => { delete b.dataset.sur; b.textContent = "Effacer le tableau de ce téléphone"; }, 4000); return; }
      await effacer(); location.reload();
    };
  }

  document.querySelectorAll("input[type=file]").forEach(i => i.addEventListener("change", () => { recevoir(i.files[0]); i.value = ""; }));
  const installee = navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
  // Sur iPhone, Safari et l'application installée ne partagent pas leurs données : installer d'abord, choisir ensuite.
  const iphone = "standalone" in navigator;
  lire().catch(() => null).then(x => {
    if (x) return ouvrir(x);
    $("#accueil").hidden = false;
    if (iphone && !installee) { $("#a-installer").hidden = false; $("#a-choisir").hidden = true; $("#ici").onclick = () => { $("#a-installer").hidden = true; $("#a-choisir").hidden = false; }; }
  });
  if ("serviceWorker" in navigator) {
    // Une nouvelle version de l'application arrive pendant l'accueil : on la montre tout de suite.
    if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener("controllerchange", () => { if (!$("#accueil").hidden) location.reload(); });
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
