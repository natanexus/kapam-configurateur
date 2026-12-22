/* ==========================================================================
   Kapam · module 3D du configurateur
   Fusion du 21/10/2026 (moteur du banc d'essai « Lit Kapam réaliste », three.js 0.186.1, lumière Fenêtre),
   refonte UX de l'étape 2.1 (28-29/10), puis modèles 3D de tous les kits (03/11/2026).
   La 3D lit l'état du prototype (kit, longueur, cases, finition, nuanciers, montage) et ne le modifie jamais.

   Modèles : un modèle 3D par kit et par longueur, publié dans modeles/ :
   - modeles/index.json : la liste des modèles disponibles ;
   - modeles/<id>.glb.b64.txt (ou modeles/<id>.glb) : nœuds nommés (kit, opt_*, def_*, plan_*, pièces mobiles) ;
   - modeles/<id>.json : le contrat (options, variantes, poses des modes, caisse, matières).
   Le modèle suit le kit et la longueur choisis ; un modèle absent est remplacé par celui de l'autre longueur, puis par le Travel L1.
   Finition Triply (18/11/2026) : modeles/<id>_triply, même contrat, tiré des fichiers Triply de Clément (sans joints, angles à 45°),
   chargé quand la finition Triply est choisie ; sans fichier Triply (Mado L1 et L2 au 18/11), le modèle de base habillé en Triply.
   Boutons de porte (18/11) : les push-lock et leurs rosaces sont gardés à la conversion (ils étaient écartés avec la quincaillerie).

   Modes : Jour, Repas (Mado L1), Terrasse (Madel, ex-Apéro, renommé le 25/11) et Nuit. Chaque pièce mobile a une pose par mode ; le passage d'un mode à l'autre
   enchaîne les pièces selon le contrat (_anim.trans).

   Retours de Willy du 05/11 (mise à jour du 06/11) :
   - zone « colonne » (frigo, WC, douchette et leurs portes) à la place de « wc » ; la vue « Fond » l'ouvre ;
   - cadrage de chaque option depuis l'intérieur ou la porte latérale (contrat _cadrages, calculé par modèle) ;
   - plaque induction en vitrocéramique noire, évier bol rond redessiné, prises 230 V redessinées ;
   - sans 3D (photo réelle) : téléviseur, Water Pack, marchepied (contrat : "sans3d") ; chauffage stationnaire (25/11) ;
   - plancher Superpan H-Deck (motif alvéolé, chant aggloméré) ;
   - mode nuit : bouton « Ajouter de la lumière » si l'éclairage LED n'est pas coché (évènement « kapam3d:ajouter-option ») ;
   - Madel : mode Apéro (la table pivote sur son pied coudé, le plateau sort par la porte latérale) ;
   - Mado : capots de cuisine baissés la nuit, lattes et tabouret qui sortent de la banquette ;
   - Mado et Combi : porte placard frigo (groupe B) et frigo (groupe C) exclusifs (contrat _kit.exclusifs) ;
   - Mado : boutons de porte remis en saillie (ils étaient noyés dans l'épaisseur des portes).

   Version 10 (24/11/2026, réunion du 20/11 et retour de Willy du 24/11) :
   - Combi T2 / T3 : mode « Vide-poche », le capot de l'îlot se soulève vers le siège passager (pièce capot_ilot taillée dans le kit) ;
     caisse VW vitrée d'office (3 vitres par côté, vitre arrière) ;
   - Madel : en mode apéro, la tablette coulissante sous le frigo sort par l'arrière, portes arrière ouvertes (contrat _anim.parois) ;
   - Travel : petit coussin du caisson C élargi jusqu'aux coussins voisins (on voyait le bois) ;
   - prises 230 V et interrupteurs noirs partout ;
   - extraction de pièces : une matière par boîte possible ({ boite, matieres }) ;
   - mobile : la page colle la 3D en haut (classe body.avec-3d), en petit et sans effet au défilement (classe body.scene-petite,
     25/11, Thomas) ; bouton ou toucher de la petite 3D : plein écran (body.scene-plein) ; pincement à deux doigts pour zoomer.

   Contrat avec la page (inchangé) :
   - une option cochée rend sa pièce visible et cadre la caméra dessus ;
   - un clic sur le nom d'une option reliée cadre la pièce et la montre 3,5 s en fantôme si elle est masquée ;
   - la ligne « Rallonge de lit 30×60 » déclenche l'aperçu de nuit (survol, focus, clic sur le nom) ;
   - points de zone cliquables (évènement « kapam3d:zone » : cuisine, banquette, rangements, colonne), boutons de vue (« kapam3d:vue »), « kapam3d:pret » ;
   - bouton « Ajouter de la lumière » (évènement « kapam3d:ajouter-option », detail.option = nom Notion) ; la page coche, la 3D reste de nuit ;
   - window.kapam3d : vue(i), zone(id), zones(visible, zoneActive), viserOption(id), lie(id), pret(), apercu(cle, id, ms),
     mode(nom), modes(), modele().
   ========================================================================== */
(function(){
"use strict";
if(!window.THREE){ console.warn("Module 3D : three.js absent."); return; }

var reduit = matchMedia("(prefers-reduced-motion: reduce)").matches;
var survol = matchMedia("(hover: hover) and (pointer: fine)").matches;
var FIN_ECRAN = !survol;              // écran tactile : sans occlusion ambiante, ombres plus légères

function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }
function seg(t,a,b){ return b <= a ? (t >= b ? 1 : 0) : clamp((t-a)/(b-a), 0, 1); }
function eio(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2, 3)/2; }
function eo(t){ return 1 - Math.pow(1-t, 3); }
function fmtM(m){ return (Math.round(m*100)/100).toFixed(2).replace(".", ",") + " m"; }
function sansAccents(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }

/* ---------- Habillage (tokens Figma Config v4 du prototype) ---------- */
var css = document.createElement("style");
css.textContent = [
".scene3d{position:sticky;top:8px;z-index:5;margin:14px auto 0;max-width:1100px;padding:0 16px}",
".scene3d .cadre{position:relative;overflow:hidden;height:42vh;min-height:250px;border:var(--border-width-default) solid var(--border-default);border-radius:var(--radius-surface);background:var(--bg-muted)}",
".scene3d canvas{position:relative;display:block;width:100%;height:100%;touch-action:pan-y!important;cursor:grab}",
".scene3d .ciel{position:absolute;inset:0;background:#141a26;opacity:0;pointer-events:none}",
".scene3d canvas:active{cursor:grabbing}",
".scene3d .haut{position:absolute;left:var(--measure-16);right:var(--measure-16);top:var(--measure-16);display:flex;justify-content:space-between;align-items:flex-start;gap:var(--measure-8);flex-wrap:wrap;pointer-events:none}",
".scene3d .haut > *{pointer-events:auto}",
".scene3d .vues{position:static;display:flex;flex-wrap:wrap;gap:var(--measure-8);max-width:72%}",
".scene3d .bascule{display:inline-flex;background:var(--bg-default);border:var(--border-width-default) solid var(--border-default);border-radius:var(--radius-pill);padding:var(--measure-2);gap:var(--measure-2)}",
".scene3d .bascule button{border:0;background:none;border-radius:var(--radius-pill);padding:var(--measure-4) var(--measure-12);font:var(--type-text-xs-medium);color:var(--text-secondary);cursor:pointer}",
".scene3d .bascule button[aria-pressed=true]{background:var(--btn-primary-bg);color:var(--btn-primary-text)}",
".scene3d .bas{position:absolute;left:var(--measure-16);right:var(--measure-16);bottom:var(--measure-16);display:flex;align-items:center;gap:var(--measure-8);flex-wrap:wrap;pointer-events:none}",
".scene3d .bas > *{pointer-events:auto}",
".scene3d .statut{background:var(--bg-default);border:var(--border-width-default) solid var(--border-default);border-radius:var(--radius-pill);padding:var(--measure-4) var(--measure-12);font:var(--type-text-xs-medium);color:var(--text-primary);font-variant-numeric:tabular-nums;pointer-events:none}",
".scene3d .statut.nuit{border-color:var(--status-warning-text)}",
/* 25/11 (Thomas) : l'étiquette « Mode jour » fait doublon avec le sélecteur Jour / Nuit ; elle reste pour les lecteurs d'écran */
".scene3d .statut{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;padding:0;margin:-1px}",
".scene3d .puce{background:var(--bg-default);border:var(--border-width-default) solid var(--border-default);border-radius:var(--radius-pill);padding:var(--measure-4) var(--measure-12);font:var(--type-text-xs-medium);color:var(--text-primary);cursor:pointer}",
".scene3d .puce:hover{border-color:var(--border-strong)}",
".scene3d .puce.lumiere{border-color:var(--status-warning-text)}",
".scene3d .puce.lumiere::before{content:'';display:inline-block;width:8px;height:8px;margin-right:6px;border-radius:50%;background:#f3c27a;box-shadow:0 0 0 3px rgba(243,194,122,.35),0 0 10px rgba(243,194,122,.8);vertical-align:0}",
".scene3d .note{position:static;margin-left:auto;pointer-events:none}",
".scene3d .modele{font:var(--type-accent-sm);letter-spacing:var(--tracking-accent);text-transform:uppercase;color:var(--text-tertiary);background:var(--bg-default);border-radius:var(--radius-xs);padding:var(--measure-2) var(--measure-8);pointer-events:none}",
".scene3d .charge{font:var(--type-text-xs-medium);color:var(--text-secondary);background:var(--bg-default);border:var(--border-width-default) solid var(--border-default);border-radius:var(--radius-pill);padding:var(--measure-2) var(--measure-12);pointer-events:none}",
".scene3d .calque{position:absolute;inset:0;pointer-events:none;overflow:hidden}",
".scene3d .etiquette{position:absolute;left:0;top:0;transform:translate(-50%,-100%);white-space:nowrap;background:var(--bg-default);color:var(--text-primary);border:var(--border-width-default) solid var(--status-warning-text);border-radius:var(--radius-pill);padding:var(--measure-2) var(--measure-12);font:var(--type-text-xs-medium);box-shadow:var(--shadow-md);opacity:0;transition:opacity .2s}",
".scene3d .etiquette b{font-weight:var(--weight-bold)}",
".scene3d .etat{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:var(--measure-24)}",
".ligne.vise-3d{border-color:var(--status-warning-text);box-shadow:0 0 0 3px color-mix(in srgb, var(--status-warning-text) 22%, transparent)}",
"@media(max-width:760px){.scene3d{position:static}.scene3d .cadre{height:34vh}.scene3d .note{display:none}.scene3d .modele{display:none}" +
  ".scene3d .haut,.scene3d .bas{left:var(--measure-8);right:var(--measure-8)}.scene3d .haut{top:var(--measure-8);flex-wrap:nowrap}.scene3d .bas{bottom:var(--measure-8)}" +
  ".scene3d .vues{flex-wrap:nowrap;overflow-x:auto;max-width:none;flex:1;min-width:0;gap:var(--measure-4);scrollbar-width:none}.scene3d .vues::-webkit-scrollbar{display:none}" +
  "body .scene3d .vues button{flex:none;padding:var(--measure-2) var(--measure-8)}.scene3d .bascule button{padding:var(--measure-2) var(--measure-8)}" +
  ".scene3d .statut,.scene3d .puce{padding:var(--measure-2) var(--measure-8)}.scene3d .bas .bascule{margin-left:auto}.scene3d .bas.avec-bascule .statut{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;padding:0}}",
".scene3d .zone3d{position:absolute;left:0;top:0;transform:translate(-50%,-50%);display:inline-flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;" +
  "background:color-mix(in srgb, var(--bg-default) 90%, transparent);color:var(--text-primary);border:var(--border-width-default) solid var(--border-default);border-radius:var(--radius-pill);" +
  "padding:3px 10px 3px 7px;font:var(--type-text-xs-medium);box-shadow:var(--shadow-sm);opacity:0;transition:opacity .2s, background-color .15s}",
".scene3d .zone3d::before{content:'';width:8px;height:8px;border-radius:50%;background:var(--status-warning-text);box-shadow:0 0 0 3px color-mix(in srgb, var(--status-warning-text) 25%, transparent)}",
".scene3d .zone3d:hover{border-color:var(--border-strong)}",
".scene3d .zone3d[aria-pressed=true]{background:var(--btn-primary-bg);color:var(--btn-primary-text);border-color:var(--btn-primary-bg)}",
"@media(max-width:760px){.scene3d .zone3d{padding:2px 8px 2px 6px}}",
"@media (prefers-reduced-motion: reduce){.scene3d .etiquette,.scene3d .zone3d{transition:none}}",
/* 24/11 (retour de Willy) : sur téléphone la 3D reste collée en haut ; ce bouton la réduit ou l'agrandit */
".scene3d .taille3d{display:none;position:absolute;right:var(--measure-8);top:var(--measure-8);width:28px;height:28px;padding:0;border-radius:var(--radius-pill);background:var(--bg-default);border:var(--border-width-default) solid var(--border-default);color:var(--text-primary);cursor:pointer;z-index:2}",
".scene3d .taille3d::before{content:'';position:absolute;inset:0;margin:auto;width:12px;height:12px;background:currentColor;-webkit-mask:var(--ico-taille) center/contain no-repeat;mask:var(--ico-taille) center/contain no-repeat}",
".scene3d .taille3d{--ico-taille:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'/%3E%3C/svg%3E\")}",
".scene3d .taille3d[aria-pressed=true]{--ico-taille:url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7'/%3E%3C/svg%3E\")}",
".scene3d .sr-3d{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}",
/* plein écran (téléphone) : poignée à glisser vers le bas pour fermer */
".scene3d .poignee{display:none;position:absolute;left:50%;top:0;transform:translateX(-50%);width:96px;height:24px;z-index:3;touch-action:none;cursor:grab}",
".scene3d .poignee::before{content:'';position:absolute;left:50%;top:8px;transform:translateX(-50%);width:40px;height:5px;border-radius:3px;background:var(--text-tertiary);opacity:.6}",
"body.scene-plein .scene3d .poignee{display:block}",
/* rangée des vues sur téléphone : fondu au bord quand elle défile ; en plein écran elle passe à la ligne (24/11, Thomas) */
"@media (max-width:991px){.scene3d .vues[data-fondu=d]{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 28px),transparent)}" +
  ".scene3d .vues[data-fondu=g]{-webkit-mask-image:linear-gradient(90deg,transparent,#000 28px);mask-image:linear-gradient(90deg,transparent,#000 28px)}" +
  ".scene3d .vues[data-fondu=gd]{-webkit-mask-image:linear-gradient(90deg,transparent,#000 28px,#000 calc(100% - 28px),transparent);mask-image:linear-gradient(90deg,transparent,#000 28px,#000 calc(100% - 28px),transparent)}" +
  "body.scene-plein .scene3d .vues{flex-wrap:wrap;overflow:visible;-webkit-mask-image:none;mask-image:none}}",
"@media (max-width:991px) and (min-height:561px){.scene3d .taille3d{display:block}.scene3d .haut{right:calc(var(--measure-8) + 34px)}" +
  "body.scene-petite .scene3d .vues,body.scene-petite .scene3d .bas .puce,body.scene-petite .scene3d .bas .statut,body.scene-petite .scene3d .zone3d{display:none}}"
].join("\n");
document.head.appendChild(css);

var bloc = document.createElement("section");
bloc.className = "scene3d"; bloc.style.display = "none";
bloc.setAttribute("aria-label", "Aperçu 3D du kit");
bloc.innerHTML =
  '<div class="cadre">' +
    '<div class="ciel" aria-hidden="true"></div>' +
    '<canvas aria-label="Vue 3D du kit, à faire tourner à la souris ou au doigt"></canvas>' +
    '<div class="calque"><span class="etiquette"></span></div>' +
    '<div class="haut"><div class="vues" role="group" aria-label="Vues"></div>' +
      '<div class="bascule" role="group" aria-label="Mode de l\'aménagement"></div></div>' +
    '<div class="bas"><span class="statut" role="status">Mode jour</span>' +
      '<button type="button" class="puce" data-van aria-pressed="true">Masquer le van</button>' +
      '<button type="button" class="puce lumiere" data-lumiere hidden>Ajouter de la lumière</button>' +
      '<span class="charge" hidden></span>' +
      '<span class="modele revue-seul"></span>' +
      '<span class="note">Glisser : tourner · Maj : déplacer · Molette : zoomer</span></div>' +
    '<div class="etat">Chargement du kit…</div>' +
    '<button type="button" class="taille3d" aria-pressed="false" title="Afficher la 3D en plein écran"><span class="sr-3d">Afficher la 3D en plein écran</span></button>' +
    '<div class="poignee" aria-hidden="true"></div>' +
  '</div>';
var page = document.getElementById("page");
page.parentNode.insertBefore(bloc, page);
var cadre = bloc.querySelector(".cadre"), cv = bloc.querySelector("canvas"), etatEl = bloc.querySelector(".etat"), cielEl = bloc.querySelector(".ciel");
var labOption = bloc.querySelector(".etiquette"), statutEl = bloc.querySelector(".statut"), basculeEl = bloc.querySelector(".bascule");
// Retour du 03/11 (test 390 px) : avec trois modes, la bascule cachait les vues. Sur téléphone, elle passe dans la barre du bas.
var mqTel = window.matchMedia ? window.matchMedia("(max-width:760px)") : null;
function placerBascule(){
  var bas = bloc.querySelector(".bas"), haut = bloc.querySelector(".haut"), tel = !!(mqTel && mqTel.matches);
  var cible = tel ? bas : haut;
  if (basculeEl.parentNode !== cible) cible.appendChild(basculeEl);
  bas.classList.toggle("avec-bascule", tel);
}
if (mqTel) { if (mqTel.addEventListener) mqTel.addEventListener("change", placerBascule); else if (mqTel.addListener) mqTel.addListener(placerBascule); }
placerBascule();
/* Mobile (25/11, Thomas) : la 3D reste petite et collée en haut, sans effet au défilement (hauteur --scene-petit,
   posée par la page). Le bouton, ou un toucher sur la 3D, l'ouvre en plein écran par-dessus les options. */
var bTaille = bloc.querySelector(".taille3d");
var mqColle = window.matchMedia ? window.matchMedia("(max-width:991px) and (min-height:561px)") : null;
var plein = false, rafH = 0;
function colleActive(){ return !!(mqColle && mqColle.matches && document.body.classList.contains("avec-3d")); }
function majHauteur(){
  rafH = 0;
  if(!colleActive()){
    document.body.classList.remove("scene-petite");
    if(plein){ plein = false; document.body.classList.remove("scene-plein"); }
    return;
  }
  document.body.classList.toggle("scene-petite", !plein);
  fondusVues();
  var lib = plein ? "Fermer le plein écran" : "Afficher la 3D en plein écran";
  if(bTaille.title !== lib){ bTaille.title = lib; bTaille.firstChild.textContent = lib; bTaille.setAttribute("aria-pressed", plein ? "true" : "false"); }
}
var vuesEl = bloc.querySelector(".vues");
function fondusVues(){
  if(!vuesEl) return;
  var g = vuesEl.scrollLeft > 2, d = vuesEl.scrollLeft + vuesEl.clientWidth < vuesEl.scrollWidth - 2;
  var v = (g ? "g" : "") + (d ? "d" : "");
  if(vuesEl.dataset.fondu !== v) vuesEl.dataset.fondu = v;
}
if(vuesEl){ vuesEl.addEventListener("scroll", fondusVues, { passive:true }); addEventListener("resize", fondusVues); setTimeout(fondusVues, 300); }
function planifierHauteur(){ if(!rafH) rafH = requestAnimationFrame(majHauteur); }
function remesurer(){ planifierHauteur(); }
addEventListener("resize", remesurer);
if(mqColle){ if(mqColle.addEventListener) mqColle.addEventListener("change", remesurer); else if(mqColle.addListener) mqColle.addListener(remesurer); }
/* Plein écran (24/11, Thomas) : bouton ou toucher de la petite 3D ; fermeture par la croix, Échap ou la poignée */
function ouvrirPlein(){
  if(!colleActive() || plein) return;
  plein = true; document.body.classList.add("scene-plein"); majHauteur();
  if(vuesEl) vuesEl.scrollLeft = 0;
  try { bTaille.focus({ preventScroll:true }); } catch(e){}
}
function fermerPlein(){
  if(!plein) return;
  plein = false; cadre.style.transform = ""; document.body.classList.remove("scene-plein"); majHauteur();
}
bTaille.onclick = function(){ if(plein) fermerPlein(); else ouvrirPlein(); };
addEventListener("keydown", function(e){ if(e.key === "Escape" && plein) fermerPlein(); });
(function(){
  var p = bloc.querySelector(".poignee"), y0 = null;
  p.addEventListener("pointerdown", function(e){ y0 = e.clientY; p.setPointerCapture(e.pointerId); cadre.style.transition = "none"; });
  p.addEventListener("pointermove", function(e){ if(y0 === null) return; cadre.style.transform = "translateY(" + Math.max(0, e.clientY - y0) + "px)"; });
  function fin(e){
    if(y0 === null) return;
    var dy = e.clientY - y0; y0 = null; cadre.style.transition = "transform .2s ease";
    if(dy > 90) fermerPlein(); else cadre.style.transform = "";
    setTimeout(function(){ cadre.style.transition = ""; }, 220);
  }
  p.addEventListener("pointerup", fin); p.addEventListener("pointercancel", fin);
})();
try { localStorage.removeItem("kapam3d-reduite"); } catch(e){}
var bVan = bloc.querySelector("[data-van]"), chargeEl = bloc.querySelector(".charge"), modeleEl = bloc.querySelector(".modele");
/* Mode nuit sans éclairage LED (retour du 05/11) : la 3D propose l'option ; la page la coche, la 3D reste de nuit */
var bLumiere = bloc.querySelector("[data-lumiere]");
bLumiere.title = "Ajoute le pack éclairage LED à votre devis";
bLumiere.onclick = function(){
  if(!NOM_LED) return;
  window.dispatchEvent(new CustomEvent("kapam3d:ajouter-option", { detail:{ option:NOM_LED } }));
};

/* ---------- État ---------- */
var LIB_MODE = { jour:"Jour", repas:"Repas", apero:"Terrasse", videpoche:"Vide-poche", nuit:"Nuit" };   // vide-poche : Combi, capot de l'îlot (24/11)
var S = { de:"jour", vers:"jour", t:1, file:null, duree:4.5, nuit:0, ral:0, coche:false, apercu:false, flashA:false, flashT:-1e9, dernierGeste:-1e9, led:0, ledCible:false };
var pret = false, visible = false;

/* ---------- Scène ---------- */
var scene = new THREE.Scene();
var camera = new THREE.PerspectiveCamera(36, 1.5, 0.05, 100);
var rend;
try {
  rend = new THREE.WebGLRenderer({ canvas:cv, antialias:true, alpha:true, powerPreference:"high-performance" });
} catch(e){
  etatEl.textContent = "La 3D ne peut pas s'afficher sur cet appareil (WebGL indisponible).";
  return;
}
rend.setPixelRatio(Math.min(devicePixelRatio, 2));
rend.outputColorSpace = THREE.SRGBColorSpace;
rend.toneMapping = THREE.NeutralToneMapping;          // garde les teintes des nuanciers fidèles
rend.toneMappingExposure = 1.0;
rend.shadowMap.enabled = true; rend.shadowMap.type = THREE.PCFShadowMap;

/* Lumière Fenêtre : pièce sombre, grande lueur de jour par la porte latérale, petit rappel par les vitres arrière ;
   une lumière directionnelle porte les ombres. Les parois du van ne portent pas d'ombre (comme porte ouverte). */
var CENTRE_K = new THREE.Vector3(1.27, 0.55, -1.0);
var DIR_FEN = new THREE.Vector3(-0.18, 0.42, -1).normalize();
function fenetreEnv(){
  var W = 512, H = 256, a = new Float32Array(W*H*4), v = new THREE.Vector3(), arr = new THREE.Vector3(1, 0.25, 0).normalize();
  function lobe(an, r0, r1){ var f = an <= r0 ? 1 : an >= r1 ? 0 : 1 - (an - r0)/(r1 - r0); return f*f*(3 - 2*f); }
  for(var j = 0; j < H; j++){
    var la = ((j + 0.5)/H - 0.5)*Math.PI, y = Math.sin(la), ry = Math.cos(la);
    for(var i = 0; i < W; i++){
      var ph = ((i + 0.5)/W - 0.5)*2*Math.PI, r, g, b;
      v.set(ry*Math.cos(ph), y, ry*Math.sin(ph));
      if(y >= 0){ var t = Math.pow(y, 0.6); r = 0.15 + 0.05*t; g = 0.14 + 0.05*t; b = 0.13 + 0.06*t; }
      else { r = 0.10; g = 0.09; b = 0.08; }
      var f = lobe(Math.acos(clamp(v.dot(DIR_FEN), -1, 1)), 0.30, 0.95);
      r += 2.4*f*0.93; g += 2.4*f*0.97; b += 2.4*f*1.05;
      var f2 = lobe(Math.acos(clamp(v.dot(arr), -1, 1)), 0.22, 0.6);
      r += 0.45*f2; g += 0.45*f2; b += 0.5*f2;
      var o = 4*(j*W + i); a[o] = r; a[o+1] = g; a[o+2] = b; a[o+3] = 1;
    }
  }
  var tx = new THREE.DataTexture(a, W, H, THREE.RGBAFormat, THREE.FloatType);
  tx.mapping = THREE.EquirectangularReflectionMapping; tx.colorSpace = THREE.LinearSRGBColorSpace;
  tx.minFilter = tx.magFilter = THREE.LinearFilter; tx.generateMipmaps = false; tx.needsUpdate = true;
  return tx;
}
scene.environment = fenetreEnv(); scene.environmentIntensity = 1.0;
var k1 = new THREE.DirectionalLight(0xffecd8, 3.6);
scene.add(k1, k1.target);
k1.castShadow = true;
function placerLumiere(){
  k1.position.copy(CENTRE_K).addScaledVector(DIR_FEN, 6); k1.target.position.copy(CENTRE_K);
  var sc = k1.shadow.camera, r = Math.max(2.1, 0.5*TAILLE_K + 0.6); sc.left = sc.bottom = -r; sc.right = sc.top = r; sc.near = 2; sc.far = 10;
  sc.updateProjectionMatrix();
}
var TAILLE_K = 3.0;
(function(){
  var t = FIN_ECRAN ? 1024 : 2048; k1.shadow.mapSize.set(t, t);
  k1.shadow.bias = -0.0003; k1.shadow.normalBias = 0.015; k1.shadow.radius = 10; k1.shadow.intensity = 1.0;
  placerLumiere();
})();

/* Post-traitement : occlusion ambiante (GTAO) sur ordinateur, puis tons et espace couleur */
var composer = null;
try {
  composer = new THREE.EffectComposer(rend, new THREE.WebGLRenderTarget(1, 1, { type:THREE.HalfFloatType, samples:4 }));
  composer.addPass(new THREE.RenderPass(scene, camera));
  if(!FIN_ECRAN){
    var gtao = new THREE.GTAOPass(scene, camera, 1, 1);
    gtao.updateGtaoMaterial({ radius:0.22, distanceExponent:1.5, thickness:1.0, scale:1.0, samples:16 });
    gtao.updatePdMaterial({ lumaPhi:10, depthPhi:2, normalPhi:3, radius:6, rings:2, samples:16 });
    gtao.blendIntensity = 0.85;
    composer.addPass(gtao);
  }
  composer.addPass(new THREE.OutputPass());
} catch(e){ console.warn("Post-traitement indisponible :", e); composer = null; }
function rendre3d(){ if(composer) composer.render(); else rend.render(scene, camera); }
function indexer(g){
  if(g.index) return g;
  var n = g.attributes.position.count, a = new Uint32Array(n);
  for(var i = 0; i < n; i++) a[i] = i;
  g.setIndex(new THREE.BufferAttribute(a, 1)); return g;
}

/* ---------- Caméra (orbite) ----------
   Les vues sont réglées sur le Travel L1 ; pour les autres modèles, le centre suit le kit et la distance sa taille. */
var CENTRE = [1.28, 0.42, -1.0];
var VUES_BASE = [
  { n:"Côté cuisine",   t:-2.45, p:0.98, d:4.2 },
  { n:"Côté banquette", t:-0.70, p:0.95, d:4.2 },
  { n:"Fond",           t: 1.70, p:0.95, d:4.0 },
  { n:"Dessus",         t: 3.14, p:0.22, d:3.9 },
  { n:"Porte latérale", t:-3.05, p:1.25, d:1.55, c:[0.85, 0.62, -0.95], f:60 }
];
var VUES = VUES_BASE.map(function(v){ var o = {}; Object.keys(v).forEach(function(k){ o[k] = v[k]; }); return o; });
var IV_PORTE = 4;
var VUE_LIT = { t:-0.80, p:0.82, d:3.3, c:[1.30, 0.40, -0.95] };
var th = VUES[0].t, ph = VUES[0].p, di = VUES[0].d;
var thV = th, phV = ph, diV = di, fovV = 36;
var cible = new THREE.Vector3().fromArray(CENTRE), cibleV = cible.clone();

/* Vues « fixes » (cadrage d'une option, retour du 05/11) : la caméra reste à sa place quel que soit l'écran,
   c'est l'angle de champ qui s'élargit sur un écran étroit (sinon elle reculerait derrière un meuble ou hors du van). */
var vueFixe = false, vueLampe = false;
/* lampe d'appoint portée par la caméra : cadrages à l'intérieur d'un caisson (banquette en U : équerre et molette) */
var LAMPE = new THREE.PointLight(0xfff1e0, 0, 1.6, 2); LAMPE.castShadow = false; scene.add(LAMPE);
function fovEcran(f){
  if(!vueFixe || camera.aspect >= 1.3) return f;
  return Math.min(80, 2*Math.atan(Math.tan(f*Math.PI/360)*1.3/camera.aspect)*180/Math.PI);
}
function place(){
  var dd = vueFixe ? di : di*clamp(1.3/camera.aspect, 1, 2.1);
  if(!vueFixe && colleActive()) dd *= 1 + 0.06*clamp((camera.aspect - 1.6)/0.6, 0, 1);   // petite 3D mobile (très large) : un peu plus de recul
  camera.position.set(cible.x + dd*Math.sin(ph)*Math.sin(th), cible.y + dd*Math.cos(ph), cible.z + dd*Math.sin(ph)*Math.cos(th));
  camera.lookAt(cible);
}
function marquerVue(i){ [].forEach.call(bloc.querySelector(".vues").children, function(b, j){ b.setAttribute("aria-pressed", j === i ? "true" : "false"); }); }
function viser(v, i){
  thV = v.t; phV = v.p; diV = v.d; fovV = v.f || 36;
  while(thV - th > Math.PI) thV -= 2*Math.PI;
  while(thV - th < -Math.PI) thV += 2*Math.PI;
  cibleV.fromArray(v.c || CENTRE); vueFixe = !!v.fixe; vueLampe = !!v.lampe;
  if(reduit){ th = thV; ph = phV; di = diV; cible.copy(cibleV); camera.fov = fovEcran(fovV); camera.updateProjectionMatrix(); }
  marquerVue(typeof i === "number" ? i : -1);
}
/* Cadrage sur une boîte : on garde l'angle courant, on vise le centre et on recule selon la taille */
function cadrerBoite(b){
  if(!b || b.isEmpty()) return;
  var c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()).length();
  cibleV.copy(c); diV = clamp(t*1.9, t < 0.15 ? 0.6 : 1.15, 4.2*ECH); fovV = 36; vueFixe = vueLampe = false; marquerVue(-1);   // petites pièces (prises) : au plus près
  if(reduit){ cible.copy(cibleV); di = diV; }
}
VUES.forEach(function(v, i){
  var b = document.createElement("button");
  b.type = "button"; b.textContent = v.n; b.setAttribute("aria-pressed", i === 0 ? "true" : "false");
  b.onclick = function(){ viser(VUES[i], i); window.dispatchEvent(new CustomEvent("kapam3d:vue", { detail:{ index:i } })); };
  bloc.querySelector(".vues").appendChild(b);
});
var ECH = 1;
/* Vues du modèle chargé : centre du kit, distance selon sa taille, vue « Porte latérale » devant la marche */
function regletVues(K, boite){
  var mn = new THREE.Vector3().fromArray(boite[0]), mx = new THREE.Vector3().fromArray(boite[1]);
  var c = mn.clone().add(mx).multiplyScalar(0.5), t = mx.clone().sub(mn);
  CENTRE = [c.x, 0.42, (K.zg + K.zd)/2];
  ECH = clamp(Math.max(t.x/2.48, (K.zg - K.zd)/1.65), 0.7, 1.35);
  TAILLE_K = Math.max(t.x, t.z);
  CENTRE_K.set(c.x, 0.55, (K.zg + K.zd)/2); placerLumiere();
  VUES_BASE.forEach(function(v, i){
    var o = VUES[i]; o.t = v.t; o.p = v.p; o.d = v.d*(i === IV_PORTE ? 1 : ECH); o.f = v.f;
    if(i === IV_PORTE){
      var xm = K.marche ? (K.marche.x0 + K.marche.x1)/2 + 0.24 : K.x0 + 0.85;
      o.c = [xm, 0.62, (K.zg + K.zd)/2 + 0.05];
    } else o.c = null;
  });
}

var drag = false, pan = false, lx = 0, ly = 0;
var doigts = {}, ecart = 0, toucher = null;   // pincement à deux doigts (zoom) ; toucher bref de la petite 3D (plein écran)
function ecartDoigts(){ var k = Object.keys(doigts); if(k.length < 2) return 0; var a = doigts[k[0]], b = doigts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
cv.addEventListener("contextmenu", function(e){ e.preventDefault(); });
cv.addEventListener("pointerdown", function(e){
  doigts[e.pointerId] = { x:e.clientX, y:e.clientY };
  toucher = Object.keys(doigts).length === 1 ? { x:e.clientX, y:e.clientY, t:performance.now() } : null;
  if(Object.keys(doigts).length === 2){ ecart = ecartDoigts(); drag = false; }
  else { drag = true; pan = e.shiftKey || e.button === 2; lx = e.clientX; ly = e.clientY; }
  cv.setPointerCapture(e.pointerId); S.dernierGeste = performance.now(); marquerVue(-1);
});
cv.addEventListener("pointermove", function(e){
  if(doigts[e.pointerId]){ doigts[e.pointerId].x = e.clientX; doigts[e.pointerId].y = e.clientY; }
  if(Object.keys(doigts).length === 2){
    var d = ecartDoigts();
    if(ecart && d){ diV = clamp(diV*ecart/d, vueFixe ? 0.4 : 1.0, 7); di = diV; }
    ecart = d; S.dernierGeste = performance.now(); return;
  }
  if(!drag) return;
  var dx = e.clientX - lx, dy = e.clientY - ly;
  if(pan){
    var k = di*clamp(1.3/camera.aspect, 1, 2.1)*0.0016;
    var dr = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0), ha = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    cibleV.addScaledVector(dr, -dx*k).addScaledVector(ha, dy*k);
  } else { thV -= dx*0.008; phV = clamp(phV - dy*0.006, 0.12, 1.5); th = thV; ph = phV; }
  lx = e.clientX; ly = e.clientY; S.dernierGeste = performance.now();
});
["pointerup","pointercancel"].forEach(function(t){ cv.addEventListener(t, function(e){
  delete doigts[e.pointerId]; ecart = 0; drag = false; pan = false;
  var tp = toucher; toucher = null;
  if(t === "pointerup" && tp && !plein && document.body.classList.contains("scene-petite") && Object.keys(doigts).length === 0 &&
     Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 8 && performance.now() - tp.t < 350) ouvrirPlein();
}); });
cv.addEventListener("wheel", function(e){
  e.preventDefault(); diV = clamp(diV + e.deltaY*0.003, vueFixe ? 0.4 : 1.0, 7); S.dernierGeste = performance.now();
}, { passive:false });

function taille(){
  var w = cadre.clientWidth, h = cadre.clientHeight;
  if(!w || !h) return;
  rend.setSize(w, h, false); camera.aspect = w/h; camera.updateProjectionMatrix();
  if(composer) composer.setSize(w, h);
}
/* mobile : le cadre change de hauteur pendant le défilement ; on redimensionne le rendu une fois le geste fini
   (en attendant, le canevas garde ses proportions : object-fit contain dans la page) */
var tRedim = 0;
function tailleDiff(){ clearTimeout(tRedim); if(colleActive()) tRedim = setTimeout(taille, 150); else taille(); }
if(window.ResizeObserver) new ResizeObserver(tailleDiff).observe(cadre); else addEventListener("resize", taille);

/* ---------- Couleur de mise en avant (token ambre du prototype) ---------- */
var MISE = new THREE.Color(0xc98a2b);
var matContour = new THREE.LineBasicMaterial({ color:MISE, transparent:true, depthTest:false });
var matsOption = [];
function lireCouleurs(){
  var v = getComputedStyle(document.documentElement).getPropertyValue("--amber-500").trim();
  MISE.set(v || "#c98a2b"); matContour.color.copy(MISE); FANTOME.color.copy(MISE);
  matsOption.forEach(function(m){ m.emissive.copy(MISE); });
}
// visible à travers les caissons (réservoir de la douchette, câblage…) : sans test de profondeur, dessiné en dernier
var FANTOME = new THREE.MeshStandardMaterial({ color:0xc98a2b, emissive:0xc98a2b, emissiveIntensity:0.25, transparent:true, opacity:0.6, depthWrite:false, depthTest:false, roughness:0.6 });

/* ==========================================================================
   Pièces mobiles et modes (contrat _anim du modèle)
   Pose de jour : la matrice du nœud dans le GLB. Poses de repas et de nuit : _anim.pieces[nom].poses[mode] (absente = pose de jour).
   Présence : _anim.pieces[nom].presence[mode] (0 = la pièce n'existe pas dans ce mode : elle part ou arrive en fondu).
   Enchaînement : _anim.trans["a>b"][nom] = { fen:[début, fin], chemin:"lin"|"vis", lev, h, arc, rot, suivre, ecrase, entree, sortie, fondu }
   - « lin » : le centre de la pièce va en ligne droite (avec levée et arc), la rotation suit ;
   - « vis » : mouvement de charnière (vissage) d'une pose à l'autre ;
   - « suivre » : la pièce reste solidaire d'une autre jusqu'à un instant (planche repliée), puis va à sa pose ;
   - « ecrase » : la pièce se tasse sur sa base (pied télescopique), [[instant, hauteur relative], …].
   Le passage b>a rejoue a>b à l'envers.
   ========================================================================== */
var META = null, KIT = null, AN = null;
var P = {};
var _m = new THREE.Matrix4(), _a = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3();
var _q = new THREE.Quaternion(), _s = new THREE.Vector3();
function trs(M){ var p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); M.decompose(p, q, s); return { p:p, q:q, s:s }; }
function trsCopie(a){ return { p:a.p.clone(), q:a.q.clone(), s:a.s.clone() }; }
function prendre(modele, nom, e0){
  var o = modele.getObjectByName(nom); if(!o){ console.warn("Pièce introuvable :", nom); return null; }
  o.updateMatrix(); o.matrixAutoUpdate = false;
  var e = { nom:nom, o:o, j:trs(o.matrix.clone()), poses:{}, pres:(e0 && e0.presence) || {}, cfg:e0 || {}, mats:[] };
  Object.keys((e0 && e0.poses) || {}).forEach(function(m){ e.poses[m] = trs(new THREE.Matrix4().fromArray(e0.poses[m])); });
  var inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
  var b = new THREE.Box3().setFromObject(o);
  e.cl = b.getCenter(new THREE.Vector3()).applyMatrix4(inv);
  e.base = b.min.y;                                    // pour « ecrase » : base de la pièce en pose de jour
  e.M = new THREE.Matrix4().compose(e.j.p, e.j.q, e.j.s);
  o.traverse(function(m){ if(m.isMesh){ m.material = m.material.clone(); e.mats.push(m.material); } });
  P[nom] = e; return e;
}
function opacite(e, a){
  e.o.visible = a > 0.005;
  e.mats.forEach(function(m){
    var tr = a < 0.999;
    if(m.transparent !== tr){ m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; }
    m.opacity = a;
  });
}
function poserTRS(e, p, q, s){ e.o.matrix.compose(p, q, s); e.o.matrixWorldNeedsUpdate = true; }
function poseDe(e, mode){ return e.poses[mode] || e.j; }
function presence(e, mode){ return e.pres[mode] == null ? 1 : e.pres[mode]; }
/* centre-lerp (pièce portée à la main) */
function chemLin(e, A, B, t, cfg, out){
  var lev = cfg.lev ? eio(seg(t, cfg.lev[0], cfg.lev[1])) : 0;
  var f = cfg.fen || [0, 1];
  var tra = eio(seg(t, f[0], f[1]));
  var rot = cfg.rot ? eio(seg(t, cfg.rot[0], cfg.rot[1])) : tra;
  out.q.copy(A.q).slerp(B.q, rot); out.s.copy(A.s).lerp(B.s, tra);
  var cj = _v.copy(e.cl).multiply(A.s).applyQuaternion(A.q).add(A.p);
  var cn = _v2.copy(e.cl).multiply(B.s).applyQuaternion(B.q).add(B.p);
  var c = cj.lerp(cn, tra);
  c.y += (cfg.h || 0)*lev*(1 - tra) + (cfg.arc || 0)*Math.sin(Math.PI*tra);
  var o = new THREE.Vector3().copy(e.cl).multiply(out.s).applyQuaternion(out.q);
  out.p.copy(c).sub(o);
  return out;
}
/* vissage (charnière) : rotation autour de l'axe du mouvement A → B */
function chemVis(A, B, k, out){
  var qr = B.q.clone().multiply(A.q.clone().invert());
  if(qr.w < 0){ qr.x = -qr.x; qr.y = -qr.y; qr.z = -qr.z; qr.w = -qr.w; }
  var w = clamp(qr.w, -1, 1), ang = 2*Math.acos(w), sn = Math.sqrt(Math.max(0, 1 - w*w));
  out.s.copy(A.s).lerp(B.s, k);
  if(ang < 1e-3 || sn < 1e-6){ out.p.copy(A.p).lerp(B.p, k); out.q.copy(A.q).slerp(B.q, k); return out; }
  var u = new THREE.Vector3(qr.x/sn, qr.y/sn, qr.z/sn);
  var tv = B.p.clone().sub(A.p.clone().applyQuaternion(qr)), d = tv.dot(u);
  var wv = tv.clone().addScaledVector(u, -d);
  var c = wv.clone().add(u.clone().cross(wv).multiplyScalar(1/Math.tan(ang/2))).multiplyScalar(0.5);
  var qk = new THREE.Quaternion().setFromAxisAngle(u, ang*k);
  out.p.copy(A.p).sub(c).applyQuaternion(qk).add(c).addScaledVector(u, d*k);
  out.q.copy(qk).multiply(A.q);
  return out;
}
function produit(A, B){   // A ∘ B (poses TRS)
  var M = new THREE.Matrix4().compose(A.p, A.q, A.s).multiply(new THREE.Matrix4().compose(B.p, B.q, B.s));
  return trs(M);
}
function inverse(A){ return trs(new THREE.Matrix4().compose(A.p, A.q, A.s).invert()); }
var OUT = { p:new THREE.Vector3(), q:new THREE.Quaternion(), s:new THREE.Vector3() };
function cleTrans(a, b){ var ia = AN.modes.indexOf(a), ib = AN.modes.indexOf(b); return ia <= ib ? [a, b, false] : [b, a, true]; }
/* pose de la pièce e à l'instant u (0..1) du passage lo → hi */
function poserPiece(e, lo, hi, u){
  var tr = (AN.trans || {})[lo + ">" + hi] || {};
  var cfg = tr[e.nom] || {};
  var A = poseDe(e, lo), B = poseDe(e, hi);
  var aLo = presence(e, lo), aHi = presence(e, hi);
  // une pièce qui part reste où elle est (et s'efface) ; une pièce qui arrive apparaît à sa place
  if(aHi < aLo && !cfg.versJour) B = A;
  if(aLo < aHi && !cfg.sort) A = B;                 // « sort » : la pièce part de sa pose de rangement (lattes du Mado, 06/11)
  var f = cfg.fen || [0, 1];
  var pose;
  if(cfg.suivre && P[cfg.suivre.piece]){
    var g = P[cfg.suivre.piece], gA = poseDe(g, lo), gB = poseDe(g, hi), u1 = cfg.suivre.jusqu;
    var gc = trsCopie(poseCourante(g, lo, hi, Math.min(u, u1)));
    var lie = produit(produit(gc, inverse(gA)), A);           // solidaire de la pièce suivie
    if(u <= u1) pose = lie;
    else {
      var plie = produit(produit(gB, inverse(gA)), A), o2 = { p:new THREE.Vector3(), q:new THREE.Quaternion(), s:new THREE.Vector3() };
      pose = cfg.chemin === "lin" ? chemLin(e, plie, B, u, cfg, o2) : chemVis(plie, B, eio(seg(u, Math.max(u1, f[0]), f[1])), o2);
    }
  } else if(A === B || (A.p.equals(B.p) && A.q.equals(B.q))) pose = A;
  else if(cfg.chemin === "vis") pose = chemVis(A, B, eio(seg(u, f[0], f[1])), OUT);
  else pose = chemLin(e, A, B, u, cfg, OUT);
  // entrée / sortie : la pièce arrive (ou part) en fondu, avec un petit décalage
  var a = 1;
  if(aLo !== aHi){
    var fd = cfg.fondu || f, k = eio(seg(u, fd[0], fd[1]));
    a = aLo + (aHi - aLo)*k;
    var dec = aHi > aLo ? (cfg.entree || [0, 0.10, 0]) : (cfg.sortie || [0, 0, 0]);
    var w = aHi > aLo ? 1 - k : k;
    if(dec[0] || dec[1] || dec[2]){ pose = trsCopie(pose); pose.p.x += dec[0]*w; pose.p.y += dec[1]*w; pose.p.z += dec[2]*w; }
  } else a = aLo;
  poserTRS(e, pose.p, pose.q, pose.s);
  // tassement sur la base (pied de table)
  if(cfg.ecrase){
    var kk = 1, ks = cfg.ecrase;
    for(var i = 1; i < ks.length; i++){ if(u <= ks[i][0]){ kk = ks[i-1][1] + (ks[i][1] - ks[i-1][1])*eio(seg(u, ks[i-1][0], ks[i][0])); break; } kk = ks[i][1]; }
    _m.makeTranslation(0, e.base, 0).multiply(_a.makeScale(1, Math.max(kk, 0.001), 1)).multiply(new THREE.Matrix4().makeTranslation(0, -e.base, 0));
    e.o.matrix.premultiply(_m); e.o.matrixWorldNeedsUpdate = true;
    a = Math.min(a, kk > 0.02 ? 1 : 0);
  }
  return a;
}
function poseCourante(e, lo, hi, u){ var sauve = e.o.matrix.clone(); poserPiece(e, lo, hi, u); var r = trs(e.o.matrix); e.o.matrix.copy(sauve); return r; }   // sans toucher à la pièce
/* état courant (de → vers, t) : pose de toutes les pièces, renvoie l'opacité de chacune */
var OPAC = {};
function appliquerPoses(){
  if(!AN) return;
  var k = cleTrans(S.de, S.vers), lo = k[0], hi = k[1], u = k[2] ? 1 - S.t : S.t;
  if(S.de === S.vers){ lo = hi = S.vers; u = 1; }
  Object.keys(P).forEach(function(n){
    var e = P[n];
    if(e.cfg.option) return;                                     // pièces d'option : voir boucle (rallonge)
    OPAC[n] = lo === hi ? (poserTRS(e, poseDe(e, lo).p, poseDe(e, lo).q, poseDe(e, lo).s), presence(e, lo)) : poserPiece(e, lo, hi, u);
  });
}
function modeCourant(){ return S.t >= 1 ? S.vers : null; }
function dureeTrans(a, b){ var k = cleTrans(a, b), d = (AN && AN.duree) || {}; return d[k[0] + ">" + k[1]] || (k[0] === "repas" || k[1] === "repas" ? 3.2 : 4.5); }
function demanderMode(m){
  if(!AN || AN.modes.indexOf(m) < 0) return;
  if(S.t < 1){
    if(m === S.vers){ S.file = null; return; }
    if(m === S.de){ var d = S.de; S.de = S.vers; S.vers = d; S.t = 1 - S.t; S.file = null; return; }   // demi-tour
    S.file = m; return;
  }
  if(m === S.vers) return;
  S.de = S.vers; S.vers = m; S.t = reduit ? 1 : 0; S.duree = dureeTrans(S.de, S.vers);
}
/* cadrage propre à un mode (contrat _anim.vues : apéro du Madel, vu de l'extérieur, côté porte latérale) */
function vueMode(m){ var v = AN && AN.vues && AN.vues[m]; if(v){ viser(vueCadrage(v)); S.dernierGeste = -1e9; } }
function facteurNuit(){
  if(S.de === S.vers) return S.vers === "nuit" ? 1 : 0;
  if(S.vers === "nuit") return S.t;
  if(S.de === "nuit") return 1 - S.t;
  return 0;
}
var contour = null, zmin = null, zmax = null;
function majBascule(){
  basculeEl.innerHTML = "";
  (AN ? AN.modes : ["jour", "nuit"]).forEach(function(m){
    var b = document.createElement("button"); b.type = "button"; b.dataset.mode = m; b.textContent = LIB_MODE[m] || m;
    b.setAttribute("aria-pressed", m === S.vers ? "true" : "false");
    b.onclick = function(){ if(m !== "nuit") finApercu(); demanderMode(m); vueMode(m); };
    basculeEl.appendChild(b);
  });
}

/* ---------- Zones du kit (refonte UX du 28/10/2026) ----------
   Un point cliquable par zone du van ; un clic ouvre la zone correspondante dans le panneau d'options.
   Les points sont placés sur les pièces du modèle chargé (plan de travail, coussins, meuble haut, colonne).
   06/11 : la zone « colonne » (frigo, WC, douchette, porte placard frigo, tablette console, porte placard WC) remplace « wc ». */
var ZONES3D = [
  { id:"cuisine",    n:"Cuisine",         p:[1.80, 0.82, -1.62], vue:0, c:[1.75, 0.62, -1.50], d:2.9 },
  { id:"banquette",  n:"Banquette & lit", p:[0.80, 0.62, -0.98], vue:1, c:[1.05, 0.40, -0.95], d:3.2 },
  { id:"rangements", n:"Rangements",      p:[1.45, 1.27, -1.72], vue:0, c:[1.35, 0.72, -1.15], d:4.0 },
  { id:"colonne",    n:"Colonne",         p:[2.22, 1.05, -0.50], vue:2, c:[2.15, 0.62, -0.60], d:2.9 }
];
var ALIAS_ZONE = { wc:"colonne" };   // ancien nom de la zone (prototype v7)
var NOEUDS_COLONNE = ["opt_frigo_waeco", "opt_porte_placard_frigo", "opt_tablette_console_frigo", "opt_porte_placard_wc", "opt_wc_chimique", "opt_douchette"];
var zonesOn = false, zoneActive = null;
(function(){
  var calque = bloc.querySelector(".calque");
  ZONES3D.forEach(function(z){
    var b = document.createElement("button");
    b.type = "button"; b.className = "zone3d"; b.textContent = z.n; b.dataset.zone = z.id;
    b.setAttribute("aria-pressed", "false"); b.tabIndex = -1; b.style.pointerEvents = "none";
    b.title = "Voir les options : " + z.n;
    b.onclick = function(){ window.dispatchEvent(new CustomEvent("kapam3d:zone", { detail:{ zone:z.id } })); };
    calque.appendChild(b); z.el = b; z.on = null;
  });
})();
function boiteJSON(b){ return b ? new THREE.Box3(new THREE.Vector3().fromArray(b[0]), new THREE.Vector3().fromArray(b[1])) : null; }
function boiteNoeuds(noms){
  var b = new THREE.Box3();
  noms.forEach(function(n){
    var e = (KIT.options[n] || KIT.defauts[n] || KIT.plans[n]); if(e && e.bbox) b.union(boiteJSON(e.bbox));
    else if(AN && AN.pieces[n] && AN.pieces[n].boite) b.union(boiteJSON(AN.pieces[n].boite));
  });
  return b.isEmpty() ? null : b;
}
function placerZonesModele(){
  var regles = {
    cuisine:["plan_nu", "plan_plaque", "plan_evier", "plan_plaque_evier"],
    banquette:Object.keys(AN ? AN.pieces : {}).filter(function(n){ return !(AN.pieces[n].cfg || {}).option && !AN.pieces[n].option && AN.pieces[n].apparue == null; }),
    rangements:["opt_meuble_haut", "opt_petit_meuble", "opt_supports_muraux", "opt_trappe_caisson_d"],
    colonne:NOEUDS_COLONNE
  };
  ZONES3D.forEach(function(z){
    var liste = regles[z.id], b = null;
    if(z.id === "colonne"){
      // la colonne : réunion des pièces présentes (le réservoir de la douchette, qui court sous le van, n'agrandit pas la boîte)
      b = new THREE.Box3();
      liste.forEach(function(n){ var bn = boiteNoeuds([n]); if(bn && bn.getSize(new THREE.Vector3()).length() < 1.4 && bn.max.x < META._caisse.x1 + 0.05) b.union(bn); });   // la tablette console dépliée dépasse à l'arrière
      if(b.isEmpty()) b = null;
    } else for(var i = 0; i < liste.length && !b; i++){ b = boiteNoeuds(z.id === "banquette" ? liste : [liste[i]]); if(z.id === "banquette") break; }
    z.off = !b;
    z.cadrage = (META._cadrages || {})["zone_" + z.id] || null;
    if(!b) return;
    var c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
    z.p = [c.x, z.id === "cuisine" ? b.max.y + 0.07 : z.id === "banquette" ? b.max.y + 0.08 : c.y + 0.05*t.y, c.z];
    z.c = [c.x, Math.max(0.4, Math.min(0.75, c.y)), (c.z + CENTRE[2])/2];
    z.d = clamp(t.length()*1.6, 2.4, 4.2*ECH);
  });
}
function viserZone(id){
  id = ALIAS_ZONE[id] || id;
  var z = ZONES3D.filter(function(x){ return x.id === id; })[0]; if(!z || z.off) return;
  var v = VUES[z.vue];
  if(z.cadrage) viser(vueCadrage(z.cadrage), z.vue);
  else viser({ t:v.t, p:v.p, d:z.d, c:z.c }, z.vue);
  S.dernierGeste = -1e9;
  if(S.vers === "nuit" && !S.apercu) demanderMode("jour");
}
function placerZones(){
  ZONES3D.forEach(function(z){
    var on = zonesOn && !z.off;
    placer(z.el, z.p[0], z.p[1], z.p[2], on ? 1 : 0);
    if(z.on !== on){ z.on = on; z.el.style.pointerEvents = on ? "auto" : "none"; z.el.tabIndex = on ? 0 : -1; }
    var act = zoneActive === z.id ? "true" : "false";
    if(z.el.getAttribute("aria-pressed") !== act) z.el.setAttribute("aria-pressed", act);
  });
}

/* ---------- Étiquette HTML ---------- */
function placer(el, x, y, z, op){
  el.style.opacity = op > 0.01 ? Math.min(1, op) : 0;
  if(op <= 0.01) return;
  _v.set(x, y, z).project(camera);
  if(_v.z > 1){ el.style.opacity = 0; return; }
  var w = cadre.clientWidth, h = cadre.clientHeight;
  el.style.left = ((_v.x*0.5 + 0.5)*w).toFixed(1) + "px";
  el.style.top  = ((-_v.y*0.5 + 0.5)*h).toFixed(1) + "px";
}

/* ---------- Textures (fichiers tex/, échelle réelle) ---------- */
var aniso = Math.min(8, rend.capabilities.getMaxAnisotropy());
var BASE = {};
var NS_BASE = { chene:0.5, merisier:0.4, okoume:0.5, natte:0.9, feutre:0.8, parquet_clair:0.6, parquet_fonce:0.6, triply:0.5, royal_oak:1.0, cotele:1.0, superpan:0.9, agglo:0.7 };
function texUrl(url, srgb, fin){
  var img = new Image(), t = new THREE.Texture(img);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = aniso;
  img.onload = function(){ t.needsUpdate = true; if(fin) fin(); };
  img.crossOrigin = "anonymous"; img.src = /^(data:|blob:|https?:)/.test(url) ? url : (window.KAPAM_3D_BASE || "") + url;
  return { tex:t, img:img };
}
var NRM = {};
function deriverNormales(img, force){
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  var w = Math.min(512, iw), h = Math.max(1, Math.round(ih*w/iw));
  var c = document.createElement("canvas"); c.width = w; c.height = h;
  var x = c.getContext("2d", { willReadFrequently:true }); x.drawImage(img, 0, 0, w, h);
  var px = x.getImageData(0, 0, w, h), d = px.data, n = w*h, L = new Float32Array(n), T = new Float32Array(n), Bf = new Float32Array(n);
  var i, xx, yy, k, s, r = Math.max(2, Math.round(w/48)), D = 2*r + 1;
  for(i = 0; i < n; i++) L[i] = (0.2126*d[4*i] + 0.7152*d[4*i+1] + 0.0722*d[4*i+2])/255;
  function mx(a){ return ((a % w) + w) % w; } function my(a){ return ((a % h) + h) % h; }
  for(yy = 0; yy < h; yy++){ s = 0; for(k = -r; k <= r; k++) s += L[yy*w + mx(k)];
    for(xx = 0; xx < w; xx++){ T[yy*w + xx] = s/D; s += L[yy*w + mx(xx + r + 1)] - L[yy*w + mx(xx - r)]; } }
  for(xx = 0; xx < w; xx++){ s = 0; for(k = -r; k <= r; k++) s += T[my(k)*w + xx];
    for(yy = 0; yy < h; yy++){ Bf[yy*w + xx] = s/D; s += T[my(yy + r + 1)*w + xx] - T[my(yy - r)*w + xx]; } }
  var e2 = 0; for(i = 0; i < n; i++){ L[i] -= Bf[i]; e2 += L[i]*L[i]; }
  var et = Math.sqrt(e2/n)*3 || 1;
  for(yy = 0; yy < h; yy++) for(xx = 0; xx < w; xx++){
    var gx = (L[yy*w + mx(xx + 1)] - L[yy*w + mx(xx - 1)])*0.5/et, gy = (L[my(yy + 1)*w + xx] - L[my(yy - 1)*w + xx])*0.5/et;
    var nx = -gx*force, ny = gy*force, l = Math.sqrt(nx*nx + ny*ny + 1); i = 4*(yy*w + xx);
    d[i] = (nx/l*0.5 + 0.5)*255; d[i+1] = (ny/l*0.5 + 0.5)*255; d[i+2] = (1/l*0.5 + 0.5)*255; d[i+3] = 255;
  }
  x.putImageData(px, 0, 0);
  var t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace;
  return t;
}
function relief(cle, img, force){
  if(NRM[cle]) return NRM[cle];
  if(!img || !(img.naturalWidth || img.width)) return null;
  try { NRM[cle] = deriverNormales(img, force); } catch(e){ NRM[cle] = null; }
  return NRM[cle];
}

/* ---------- Caisse du van (sur le contour du plancher de Willy) ----------
   Trafic : profil des parois du L1H1, passages de roue et marche relevés sur le plancher du kit.
   VW Combi : caisse plus basse et plus étroite, sans passage de roue (lot du 03/11). */
var CAISSE = new THREE.Group(); CAISSE.name = "caisse"; scene.add(CAISSE);
var PANS = [], MATS_PAROI = [];
var FEN = { droite:[], gauche:[], arriere:[], combi:[] }, MARCHE = null;   // vitres : visibles seulement si elles sont dans le devis (le marchepied n'a plus de 3D depuis le 06/11)
function matParoi(){
  var m = new THREE.MeshStandardMaterial({ color:0xc4c4bf, roughness:0.95, side:THREE.DoubleSide });
  m.userData = { u:1, v:1, zone:"paroi" }; MATS_PAROI.push(m); return m;
}
function viderCaisse(){
  CAISSE.traverse(function(o){ if(o.geometry) o.geometry.dispose(); if(o.material){ (Array.isArray(o.material) ? o.material : [o.material]).forEach(function(m){ m.dispose(); }); } });
  while(CAISSE.children.length) CAISSE.remove(CAISSE.children[0]);
  PANS.length = 0; MATS_PAROI.length = 0; FEN.droite.length = FEN.gauche.length = FEN.arriere.length = FEN.combi.length = 0; MARCHE = null;
}
function construireCaisse(K){
  viderCaisse();
  var vw = K.type === "vw";
  var HC = K.hc || (vw ? 1.30 : 1.387), ZC = (K.zg + K.zd)/2;
  var PROF = vw ? [[0,0],[0.82,0],[0.98,0.03],[1.12,0.08],[1.22,0.13],[HC,0.20]]
                : [[0,0],[1.00,0],[1.12,0.012],[1.22,0.035],[1.30,0.07],[1.35,0.11],[1.375,0.16],[HC,0.21]];
  function retrait(y){
    for(var i = 1; i < PROF.length; i++) if(y <= PROF[i][0]){ var a = PROF[i-1], b = PROF[i]; return a[1] + (b[1]-a[1])*(y-a[0])/(b[0]-a[0]); }
    return PROF[PROF.length-1][1];
  }
  var matVitre = function(){ return new THREE.MeshStandardMaterial({ color:0x1b2126, roughness:0.15, metalness:0.25, side:THREE.DoubleSide }); };
  var matJoint = function(){ return new THREE.MeshStandardMaterial({ color:0x252525, roughness:0.8, side:THREE.DoubleSide }); };
  var matTrait = function(){ return new THREE.LineBasicMaterial({ color:0x6f6d68, transparent:true, opacity:1 }); };
  function ruban(pts, x0, x1, mat){
    var pos = [], uv = [], idx = [], s = 0;
    for(var i = 0; i < pts.length; i++){
      if(i) s += Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1]);
      pos.push(x0, pts[i][0], pts[i][1], x1, pts[i][0], pts[i][1]); uv.push(x0, s, x1, s);
      if(i){ var a = 2*(i-1); idx.push(a, a+2, a+1, a+1, a+2, a+3); }
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  function rr(w, h, r){
    var s = new THREE.Shape(), x = -w/2, y = -h/2;
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    return s;
  }
  function fenetre(w, h, mats){
    var g = new THREE.Group();
    var j = new THREE.Mesh(new THREE.ShapeGeometry(rr(w + 0.05, h + 0.05, 0.06), 6), mats[0]);
    var v = new THREE.Mesh(new THREE.ShapeGeometry(rr(w, h, 0.045), 6), mats[1]); v.position.z = 0.002;
    g.add(j, v); return g;
  }
  function panneau(nom, p, n){
    var g = new THREE.Group(); g.name = nom; CAISSE.add(g);
    var e = { g:g, p:new THREE.Vector3().fromArray(p), n:new THREE.Vector3().fromArray(n), a:1, mats:[] };
    PANS.push(e); return e;
  }
  function enregistrer(e){ e.g.traverse(function(o){ if(o.material && e.mats.indexOf(o.material) < 0) e.mats.push(o.material); }); }
  var X0 = K.x0, X1 = K.x1 + 0.012;
  var M_ = K.marche || { x0:X0 + 0.23, x1:X0 + 0.93 };
  [["gauche", K.zg, 1], ["droite", K.zd, -1]].forEach(function(c){
    var z = c[1], sg = c[2];
    var e = panneau(c[0], [(X0 + X1)/2, 0.6, z], [0, 0, sg]);
    e.g.add(ruban(PROF.map(function(q){ return [q[0], z - sg*q[1]]; }), X0, X1, matParoi()));
    if(vw){
      // Combi T2 / T3 vitré (réunion du 20/11 : les habillages Kapam sont faits pour les versions vitrées) : vitres toujours là
      var yv = Math.min(0.90, HC - 0.48), hv = 0.38, x0v = X0 + 0.12, x1v = X1 - 0.10, nv = 3, gap = 0.10, lv = (x1v - x0v - gap*(nv - 1))/nv;
      var rv0 = retrait(yv - hv/2), rv1 = retrait(yv + hv/2), av = Math.atan2(rv1 - rv0, hv);   // la vitre suit le galbe de la paroi
      for(var iv = 0; iv < nv; iv++){
        var fv = fenetre(lv, hv, [matJoint(), matVitre()]);
        fv.position.set(x0v + lv/2 + iv*(lv + gap), yv, z - sg*((rv0 + rv1)/2 + 0.006));
        fv.rotation.set(-sg*av, sg < 0 ? Math.PI : 0, 0);
        fv.name = "vitre_combi"; e.g.add(fv); FEN.combi.push(fv);
      }
      if(c[0] === "droite"){
        var trv = matTrait(), tv = [], dxa = (M_.x0 + M_.x1)/2 - 0.50, dxb = dxa + 1.0, hpv = Math.min(1.25, HC - 0.12);
        function pzv(y){ return z + retrait(y) + 0.004; }
        for(var yy = 0; yy < hpv; yy += 0.05){ var y3 = Math.min(hpv, yy + 0.05); tv.push(dxa, yy, pzv(yy), dxa, y3, pzv(y3), dxb, yy, pzv(yy), dxb, y3, pzv(y3)); }
        var lgv = new THREE.BufferGeometry(); lgv.setAttribute("position", new THREE.Float32BufferAttribute(tv, 3));
        e.g.add(new THREE.LineSegments(lgv, trv));
      }
    } else if(c[0] === "droite"){
      var dx0 = (M_.x0 + M_.x1)/2 - 0.515, dx1 = dx0 + 1.03, hp = Math.min(1.284, HC - 0.1);
      var trait = matTrait(), tr = [];
      function pz(y){ return z + retrait(y) + 0.004; }
      for(var y = 0; y < hp; y += 0.05){ var y2 = Math.min(hp, y + 0.05); tr.push(dx0, y, pz(y), dx0, y2, pz(y2), dx1, y, pz(y), dx1, y2, pz(y2)); }
      tr.push(dx0, hp, pz(hp), dx1, hp, pz(hp));
      var lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.Float32BufferAttribute(tr, 3));
      e.g.add(new THREE.LineSegments(lg, trait));
      var f = fenetre(0.80, 0.36, [matJoint(), matVitre()]); f.position.set((dx0 + dx1)/2 + 0.04, Math.min(0.86, HC - 0.5), z + 0.006); e.g.add(f);
      f.name = "vitre_droite"; f.visible = false; FEN.droite.push(f);
    } else {
      var xg = (M_.x0 + M_.x1)/2 + 0.04;
      var fg = fenetre(0.80, 0.36, [matJoint(), matVitre()]); fg.position.set(xg, Math.min(0.86, HC - 0.5), z - 0.006); e.g.add(fg);
      fg.name = "vitre_gauche"; fg.visible = false; FEN.gauche.push(fg);
    }
    enregistrer(e);
  });
  var et = panneau("toit", [(X0 + X1)/2, HC, ZC], [0, 1, 0]), toit = [], N = 14, r0 = PROF[PROF.length-1][1];
  for(var i = 0; i <= N; i++){ var t = i/N, zz = (K.zg - r0) + ((K.zd + r0) - (K.zg - r0))*t, u = 2*t - 1; toit.push([HC + 0.012*(1 - u*u), zz]); }
  et.g.add(ruban(toit, X0, X1, matParoi())); enregistrer(et);
  var ea = panneau("arriere", [X1, 0.6, ZC], [1, 0, 0]), cont = [];
  PROF.forEach(function(q){ cont.push(new THREE.Vector2(K.zg - q[1], q[0])); });
  toit.forEach(function(q){ cont.push(new THREE.Vector2(q[1], q[0])); });
  PROF.slice().reverse().forEach(function(q){ cont.push(new THREE.Vector2(K.zd + q[1], q[0])); });
  var tris = THREE.ShapeUtils.triangulateShape(cont, []), pa = [], ua = [], ia = [];
  cont.forEach(function(v){ pa.push(X1, v.y, v.x); ua.push(v.x, v.y); });
  tris.forEach(function(t){ ia.push(t[0], t[1], t[2]); });
  var ga = new THREE.BufferGeometry();
  ga.setAttribute("position", new THREE.Float32BufferAttribute(pa, 3)); ga.setAttribute("uv", new THREE.Float32BufferAttribute(ua, 2));
  ga.setIndex(ia); ga.computeVertexNormals();
  ea.g.add(new THREE.Mesh(ga, matParoi()));
  var mj = matJoint(), mv = matVitre();
  if(vw){ var fa = fenetre(1.10, 0.38, [mj, mv]); fa.rotation.y = -Math.PI/2; fa.position.set(X1 - 0.006, Math.min(1.0, HC - 0.36), ZC); fa.name = "vitre_combi"; ea.g.add(fa); FEN.combi.push(fa); }
  else [ZC + 0.34, ZC - 0.34].forEach(function(zf){ var f = fenetre(0.50, 0.40, [mj, mv]); f.rotation.y = -Math.PI/2; f.position.set(X1 - 0.006, Math.min(0.93, HC - 0.42), zf); f.visible = false; ea.g.add(f); FEN.arriere.push(f); });
  var sep = new THREE.BufferGeometry(); sep.setAttribute("position", new THREE.Float32BufferAttribute([X1 - 0.004, 0.0, ZC, X1 - 0.004, HC - 0.02, ZC], 3));
  ea.g.add(new THREE.LineSegments(sep, matTrait())); enregistrer(ea);
  var ef = panneau("cabine", [X0, 0.6, ZC], [-1, 0, 0]);
  var mSiege = new THREE.MeshStandardMaterial({ color:0x3a3b3e, roughness:0.95 });
  function dossier(zc, w){
    var d = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(w, 0.62, 0.08), { depth:0.08, bevelEnabled:true, bevelThickness:0.03, bevelSize:0.03, bevelSegments:3, curveSegments:6 }), mSiege);
    d.rotation.y = Math.PI/2; d.position.set(X0 - 0.17, 0.66, zc); ef.g.add(d);
  }
  function appui(zc){
    var d = new THREE.Mesh(new THREE.ExtrudeGeometry(rr(0.24, 0.16, 0.06), { depth:0.06, bevelEnabled:true, bevelThickness:0.025, bevelSize:0.025, bevelSegments:3, curveSegments:6 }), mSiege);
    d.rotation.y = Math.PI/2; d.position.set(X0 - 0.16, 1.10, zc); ef.g.add(d);
  }
  var lgC = K.zg - K.zd;
  dossier(K.zg - 0.37*lgC/1.65, 0.50); appui(K.zg - 0.37*lgC/1.65); dossier(ZC - 0.33*lgC/1.65, 0.84*lgC/1.65); appui(ZC - 0.12*lgC/1.65); appui(ZC - 0.54*lgC/1.65);
  enregistrer(ef);
  var sol = new THREE.Group(); sol.name = "dessous"; CAISSE.add(sol);
  var fond = new THREE.Mesh(new THREE.BoxGeometry(X1 - X0, 0.02, K.zg - K.zd), new THREE.MeshStandardMaterial({ color:0x55524c, roughness:0.9 }));
  fond.position.set((X0 + X1)/2, -0.024, ZC); sol.add(fond);
  if(K.roue){
    var R = K.roue, lr = R.x1 - R.x0, hr = 0.27, sr = new THREE.Shape();
    sr.moveTo(0, 0); sr.lineTo(0, hr*0.55); sr.quadraticCurveTo(0, hr, lr*0.22, hr); sr.lineTo(lr*0.78, hr);
    sr.quadraticCurveTo(lr, hr, lr, hr*0.55); sr.lineTo(lr, 0); sr.lineTo(0, 0);
    var mRoue = matParoi();
    [[K.zg - R.prof, 1], [K.zd, -1]].forEach(function(c){
      var m = new THREE.Mesh(new THREE.ExtrudeGeometry(sr, { depth:R.prof, bevelEnabled:false, curveSegments:8 }), mRoue);
      m.position.set(R.x0, 0, c[0]); sol.add(m);
    });
  }
  // VW Combi : plateau au-dessus du moteur, à l'arrière (le meuble A et le coussin arrière y sont posés)
  if(K.plateau){
    var pl = K.plateau, mp = matParoi();
    var dk = new THREE.Mesh(new THREE.BoxGeometry(X1 - pl.x0, pl.h, K.zg - K.zd), mp);
    dk.position.set((pl.x0 + X1)/2, pl.h/2 - 0.012, ZC); sol.add(dk);
  }
  // marchepied latéral : présenté en photo réelle (retour de Willy du 05/11), la marche dessinée le 29/10 est retirée
  CAISSE.traverse(function(o){ if(o.isMesh){ indexer(o.geometry); o.castShadow = false; o.receiveShadow = true; } });   // lumière Fenêtre : les parois ne portent pas d'ombre
}
var vanVisible = true;
function majVan(dt){
  var cam = camera.position;
  PANS.forEach(function(e){
    var dehors = _v.copy(cam).sub(e.p).dot(e.n) > 0;
    // parois ouvertes dans un mode (contrat _anim.parois) : Madel en apéro, portes arrière ouvertes pour la tablette (24/11)
    var ouverte = !!(AN && AN.parois && (AN.parois[S.vers] || []).indexOf(e.g.name) >= 0);
    var c = vanVisible && !dehors && !ouverte ? 1 : 0;
    e.a = reduit ? c : e.a + (c - e.a)*Math.min(1, dt*7);
    if(Math.abs(e.a - c) < 0.004) e.a = c;
    e.g.visible = e.a > 0.01;
    e.mats.forEach(function(m){
      var tr = e.a < 0.999;
      if(m.transparent !== tr){ m.transparent = tr; m.depthWrite = !tr; m.needsUpdate = true; }
      m.opacity = e.a;
    });
  });
  var d = CAISSE.getObjectByName("dessous"); if(d) d.visible = vanVisible;
  fondusAjouts();
}
function basculerVan(v){
  vanVisible = v;
  bVan.setAttribute("aria-pressed", v ? "true" : "false");
  bVan.textContent = v ? "Masquer le van" : "Afficher le van";
}
bVan.onclick = function(){ basculerVan(!vanVisible); };

/* ---------- Matières : nuanciers du prototype (base Notion « Configurateur · Nuanciers ») ----------
   « orig » : matière du fichier de Willy ; « img » : visuel du décor posé à 40 cm ; « t » : texture de base (tex/), teintée si « hex ». */
var NU = {};
try { NU = JSON.parse(document.getElementById("nuanciers").textContent); } catch(e){ NU = {}; }
function decors(n){ return (NU[n] && NU[n].decors) || []; }
function urlD(d){ return typeof window.urlDecor === "function" ? window.urlDecor(d) : d.image; }
var WILLY = {
  c1:{ id:"noir_w", n:"Noir (fichier de Willy)", orig:"1er strat", r:0.6 },
  c2:{ id:"chene_w", n:"Chêne (fichier de Willy)", orig:"bois", r:0.65 },
  tissu:{ id:"creme_w", n:"Crème (fichier de Willy)", orig:"Fabric074_4K_Color", r:0.95 }
};
function nuance(d){
  var r = d.rendu || {}, sw = { id:d.id, n:d.nom, r:r.r != null ? r.r : 0.8, fam:d.famille, sup:d.sup, g:d.gamme, velours:!!r.velours, teinte:d.hex || null };
  if(r.orig) sw.orig = r.orig;
  if(r.t) sw.t = r.t;
  if(r.hex || d.hex) sw.hex = r.hex || (r.t ? null : d.hex);
  if(r.img && d.image) sw.img = urlD(d);
  if(sw.t && !r.hex) delete sw.hex;
  // Toile Vercors : tissage plus gros et mat ; velours : poil lisse qui accroche la lumière (retour du 29/10)
  if(d.gamme === "Toile Vercors"){ sw.echelle = 0.55; sw.relief = 1.9; sw.mat = true; sw.r = 1; }
  if(sw.velours){ sw.relief = 0.45; sw.r = 0.72; }
  return sw;
}
var STRAT = {}, TISSU = {}, SOL = {}, PAROI = {};
decors("Stratifié").forEach(function(d){ STRAT[d.id] = nuance(d); });
decors("Tissu").forEach(function(d){ TISSU[d.id] = nuance(d); });
decors("Sol").forEach(function(d){ SOL[d.id] = nuance(d); });
decors("Parois").forEach(function(d){ PAROI[d.id] = nuance(d); });
// Règle du 29/10 « la 3D montre ce qui est dans le devis » : sans plancher, la tôle du fourgon ; avec, le panneau bois brut
SOL.nu_tole = { id:"nu_tole", n:"Tôle du fourgon", hex:"#a3a4a6", r:0.55 };
// Plancher coché sans décoration : Superpan H-Deck (panneau filmé noir à motif alvéolé, retour de Willy du 05/11)
SOL.nu_bois = { id:"nu_bois", n:"Plancher Superpan H-Deck", t:"superpan", r:0.5 };
var FIN = {
  soft:   { n:"Faces okoumé", t:"okoume", hex:"#c3967b", r:0.75 },
  triply: { n:"Trois plis épicéa", t:"triply", r:0.7 }
};
var SOI = { soi:true };
var CH = { fin:"best", c1:"noir_w", c2:"chene_w", tissu:"creme_w", sol:"s_ciment", paroi:"p_tole", pose:false };
/* Dans les fichiers du 02-03/11, Willy a coloré certaines matières pour s'y retrouver (stratifié rouge, coussins verts) :
   une matière d'origine trop vive est remplacée par un neutre (noir pour le stratifié, crème pour les housses). */
var NEUTRE = { c1:{ id:"noir_w", n:"Noir", hex:"#1d1d1f", r:0.55 }, c2:{ id:"chene_w", n:"Chêne", t:"chene", r:0.65 }, tissu:{ id:"creme_w", n:"Crème", t:"feutre", hex:"#e3ddcb", r:0.95 } };
var VIF = {};
function vif(map){
  try {
    var im = map && map.image; if(!im || !(im.naturalWidth || im.width)) return false;
    var c = document.createElement("canvas"); c.width = c.height = 16; var x = c.getContext("2d", { willReadFrequently:true });
    x.drawImage(im, 0, 0, 16, 16); var d = x.getImageData(0, 0, 16, 16).data, r = 0, g = 0, b = 0;
    for(var i = 0; i < d.length; i += 4){ r += d[i]; g += d[i+1]; b += d[i+2]; }
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx > 0 && (mx - mn)/mx > 0.3;
  } catch(e){ return false; }
}
function defaut(z){ var w = WILLY[z], o = w && origDe(w.orig); return (o && VIF[w.orig]) ? NEUTRE[z] : w; }
function swC(id){ return STRAT[id] || (id === "chene_w" ? defaut("c2") : defaut("c1")); }

var ZM = { c1:[], c2:[], brut:[], tissu:[], sol:[], paroi:MATS_PAROI };
var ZONE_DE = null, ORIG = {}, REP = {};
function texRep(src, cle, ru, rv){
  var k = cle + "|" + ru.toFixed(4) + "|" + rv.toFixed(4);
  if(!REP[k]){
    var t = src.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ru, rv); t.anisotropy = aniso; REP[k] = t;
    if(t.image && t.image.complete === false) t.image.addEventListener("load", function(){ t.needsUpdate = true; });
  }
  return REP[k];
}
var TUILE_UNILIN = 0.40, TEXU = {};
function texUnilin(sw){
  if(!TEXU[sw.id]){ var c = texUrl(sw.img, true, function(){ reappliquer(); }); TEXU[sw.id] = { tex:c.tex, img:c.img, sx:TUILE_UNILIN, sy:TUILE_UNILIN }; }
  return TEXU[sw.id];
}
function origDe(nom){
  // matière de référence de Willy : celle du modèle chargé, ou une variante du même nom (« 1er strat1 »)
  if(ORIG[nom]) return ORIG[nom];
  var k = Object.keys(ORIG).filter(function(x){ return x.indexOf(nom) === 0; })[0];
  return k ? ORIG[k] : null;
}
function habiller(m, sw){
  var ud = m.userData, col = new THREE.Color(1, 1, 1), r = sw.r != null ? sw.r : 0.8;
  var src = null, nsrc = null, rsrc = null, cle = "", ru = 1, rv = 1, ns = 0, brut = false;
  if(sw.soi){ src = ud.orig.map; col.copy(ud.orig.color); r = ud.orig.r; brut = true;
    if(src){ nsrc = relief("o|" + MOD_ID + "|" + m.name, src.image, 0.9); ns = 0.3; } }
  else if(sw.orig){ var o = origDe(sw.orig);
    if(o){ src = o.map; cle = MOD_ID + "|" + sw.orig; ru = ud.u/o.sx; rv = ud.v/o.sy; nsrc = relief("o|" + MOD_ID + "|" + sw.orig, o.map.image, 0.9); ns = 0.3; } }
  else if(sw.img){ var tu = texUnilin(sw);
    // visuel pas encore décodé : teinte moyenne du décor en attendant (évite un aplat noir), le chargement relance appliquer()
    if(!tu.img.complete || !tu.img.naturalWidth){ if(sw.teinte) col.set(sw.teinte); }
    else { src = tu.tex; cle = sw.id; ru = ud.u/tu.sx; rv = ud.v/tu.sy; nsrc = relief("u|" + sw.id, tu.img, 1.0); ns = sw.fam === "Matière" ? 0.45 : 0.3; } }
  else if(sw.t && BASE[sw.t]){
    var b = BASE[sw.t], ech = sw.echelle || 1; src = b.tex; cle = sw.t + (ech !== 1 ? "|" + ech : ""); ru = ech*ud.u/b.sx; rv = ech*ud.v/b.sy; nsrc = b.nrm; rsrc = sw.mat || sw.velours ? null : b.rgh; ns = b.ns*(sw.relief || 1);
    if(sw.hex) col.set(sw.hex).multiplyScalar(1/(b.moy || 1));
  } else if(sw.hex) col.set(sw.hex);
  var map = src ? (brut ? src : texRep(src, cle, ru, rv)) : null;
  var nm = nsrc ? (brut ? nsrc : texRep(nsrc, cle + "|n", ru, rv)) : null;
  var rm = rsrc ? texRep(rsrc, cle + "|r", ru, rv) : null;
  if(!!m.map !== !!map || !!m.normalMap !== !!nm || !!m.roughnessMap !== !!rm) m.needsUpdate = true;
  m.map = map; m.normalMap = nm; m.roughnessMap = rm; m.color.copy(col); m.roughness = rm ? 1 : r;
  if(nm) m.normalScale.set(ns, -ns);
  if(m.isMeshPhysicalMaterial){
    var vel = !!sw.velours, sc = sw.hex ? new THREE.Color(sw.hex) : new THREE.Color(0.80, 0.78, 0.72);
    m.sheen = vel ? 1.0 : sw.mat ? 0.15 : 0.55; m.sheenRoughness = vel ? 0.28 : sw.mat ? 0.95 : 0.8;
    m.sheenColor.copy(sc).lerp(new THREE.Color(1, 1, 1), vel ? 0.55 : 0.1);
  }
}
function zone(z, sw){ ZM[z].forEach(function(m){ habiller(m, sw); }); }
var dernierOv = null;
function reappliquer(){ if(pret) appliquer(dernierOv); }
function appliquer(ov){
  dernierOv = ov || null;
  var c = {}; Object.keys(CH).forEach(function(k){ c[k] = CH[k]; });
  if(ov) Object.keys(ov).forEach(function(k){ c[k] = ov[k]; });
  if(c.fin === "best"){
    var s1 = swC(c.c1);
    zone("c1", s1); zone("c2", c.c2 === "meme" ? s1 : swC(c.c2)); zone("brut", SOI);
  } else { var sw = FIN[c.fin] || FIN.soft; zone("c1", sw); zone("c2", sw); zone("brut", sw); }
  zone("tissu", TISSU[c.tissu] || defaut("tissu"));
  zone("sol", SOL[c.sol] || SOL.s_ciment || { orig:"ceramic_53_basecolor-4K", r:0.6 });
  zone("paroi", PAROI[c.paroi] || PAROI.p_tole || { hex:"#e4e3de", r:0.45 });
}

/* ---------- Retouche du 25/11 (vidéo de Willy) : dos de la porte sous le tiroir de rangement ----------
   Dans les fichiers de Willy (Travel L1, Madel L1), la variante « tiroir de rangement » de la façade cuisine a la face
   arrière de la porte du bas restée sans matière (gris par défaut de SketchUp) : vue de l'arrière de la cuisine, elle
   tranchait sur les autres portes, qui portent le stratifié. On déplace ces faces vers la matière « 1er strat » du même
   groupe : elles suivent alors le décor choisi, comme le dos des portes de la façade sans tiroir. */
var NOEUDS_DOS = ["opt_tiroir_rangement"];
function dosDePortes(modele){
  var total = 0;
  NOEUDS_DOS.forEach(function(nom){
    var nd = modele.getObjectByName(nom); if(!nd) return;
    var ref = null, gris = [];
    nd.traverse(function(o){
      if(!o.isMesh) return;
      if(!ref && o.material.name === "1er strat") ref = o.material;
      if(!o.material.map && /^c[0-9a-f]+$/i.test(o.material.name) && !ZONE_DE[o.material.name]) gris.push(o);
    });
    if(!ref) return;
    var t = (META._mats || {})[ref.name] || [0.254, 0.254];
    gris.forEach(function(o){ total += dosDe(o, ref, t); });
  });
  return total;
}
function dosDe(o, ref, t){
  var g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, ix = g.index;
  if(!ix) return 0;
  o.updateMatrixWorld(true);
  var mw = o.matrixWorld, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  var n = ix.count/3, tri = [], bacs = {};
  for(var i = 0; i < n; i++){
    a.fromBufferAttribute(pos, ix.getX(3*i)).applyMatrix4(mw);
    b.fromBufferAttribute(pos, ix.getX(3*i + 1)).applyMatrix4(mw);
    c.fromBufferAttribute(pos, ix.getX(3*i + 2)).applyMatrix4(mw);
    u.subVectors(b, a).cross(v.subVectors(c, a));
    var ar = u.length()/2; if(ar < 1e-7){ tri.push(null); continue; }
    u.normalize();
    if(Math.abs(u.z) < 0.95){ tri.push(null); continue; }          // panneaux de porte : faces tournées vers l'avant ou l'arrière du van
    var z = (a.z + b.z + c.z)/3, sg = u.z > 0 ? 1 : -1, k = sg + "|" + Math.round(z*1000);
    tri.push({ z:z, sg:sg, ar:ar, x:(a.x + b.x + c.x)/3, y:(a.y + b.y + c.y)/3 });
    var B = bacs[k] || (bacs[k] = { sg:sg, ar:0, zs:0, x0:1e9, y0:1e9, x1:-1e9, y1:-1e9 });
    B.ar += ar; B.zs += z*ar;
    B.x0 = Math.min(B.x0, a.x, b.x, c.x); B.x1 = Math.max(B.x1, a.x, b.x, c.x);
    B.y0 = Math.min(B.y0, a.y, b.y, c.y); B.y1 = Math.max(B.y1, a.y, b.y, c.y);
  }
  // un plan de plus de 5 dm² dans une matière d'accessoire : c'est un panneau, pas une quincaillerie
  var plans = Object.keys(bacs).map(function(k){ return bacs[k]; }).filter(function(B){ return B.ar >= 0.05; });
  if(!plans.length) return 0;
  plans.forEach(function(B){ B.z = B.zs/B.ar; });
  var garde = [], pris = [];
  for(var j = 0; j < n; j++){
    var T = tri[j], ok = false;
    if(T) ok = plans.some(function(B){ return T.sg === B.sg && Math.abs(T.z - B.z) < 0.0025 && T.x > B.x0 - 0.005 && T.x < B.x1 + 0.005 && T.y > B.y0 - 0.005 && T.y < B.y1 + 0.005; });
    (ok ? pris : garde).push(j);
  }
  if(!pris.length) return 0;
  // nouvelle géométrie (repère local de la pièce), UV planes à l'échelle de la matière de Willy
  var P = [], N = [], UV = [], p = new THREE.Vector3();
  pris.forEach(function(j){
    for(var q = 0; q < 3; q++){
      var id = ix.getX(3*j + q);
      P.push(pos.getX(id), pos.getY(id), pos.getZ(id));
      if(nor) N.push(nor.getX(id), nor.getY(id), nor.getZ(id));
      p.fromBufferAttribute(pos, id).applyMatrix4(mw);
      UV.push(p.x/t[0], p.y/t[1]);
    }
  });
  var g2 = new THREE.BufferGeometry();
  g2.setAttribute("position", new THREE.Float32BufferAttribute(P, 3));
  if(N.length) g2.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); else g2.computeVertexNormals();
  g2.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2));
  var dos = new THREE.Mesh(g2, ref);
  dos.name = o.name + "_dos"; dos.castShadow = dos.receiveShadow = true;
  dos.position.copy(o.position); dos.quaternion.copy(o.quaternion); dos.scale.copy(o.scale);
  o.parent.add(dos);
  // le reste de la pièce garde sa matière (coulisses, joints, quincaillerie)
  var reste = [];
  garde.forEach(function(j){ reste.push(ix.getX(3*j), ix.getX(3*j + 1), ix.getX(3*j + 2)); });
  g.setIndex(reste);
  return pris.length;
}

/* ---------- Joints de porte refaits (Mado, 27/11) ----------
   Retour de Willy du 26/11 : joints « chelous » sur le Mado. Ses joints sont grossiers et découpés (100 à 450 faces, contre
   1 000 à 2 000 sur le Travel). Comme pour les rendus 3D, on retire les joints d'origine contenus dans chaque ouverture et on pose
   le joint de porte de cuisine du Travel (pieces.json, « gabarits/joint_porte »), recalé sur chaque bague. Le recalage translate
   chaque moitié du gabarit vers le bord correspondant de la cible : les arrondis gardent leur rayon. Contrat : _joints.cibles,
   une entrée par ouverture avec la boîte de la bague extérieure (ext) et de la bague intérieure (int) ; ouvert_bas pour une porte
   qui descend jusqu'au sol (joint ouvert en bas, montants prolongés jusqu'au sol). */
function jointsRefaits(modele){
  var J = META._joints, T = PX && PX[(J && J.gabarit) || "gabarits/joint_porte"];
  if(!J || !J.cibles || !T) return 0;
  modele.updateMatrixWorld(true);
  var noms = Object.keys(J.cibles), cib = J.cibles;
  var boites = noms.map(function(k){
    var c = cib[k];
    return { k:k, mn:[0, 1, 2].map(function(i){ return Math.min(c.ext[0][i], c.int[0][i]) - 0.003; }),
                  mx:[0, 1, 2].map(function(i){ return Math.max(c.ext[1][i], c.int[1][i]) + 0.003; }) };
  });
  // 1. joints d'origine : composantes de la matière des joints contenues tout entières dans une ouverture
  var source = {}, retires = 0, mailles = [];
  modele.traverse(function(o){ if(o.isMesh && o.material && o.material.name === "c707070" && o.geometry.index) mailles.push(o); });
  mailles.forEach(function(m){
    var oter = new Set();
    composantes(m).forEach(function(cp){
      var B = boites.filter(function(b){ return [0, 1, 2].every(function(i){ return b.mn[i] <= cp.min[i] && cp.max[i] <= b.mx[i]; }); })[0];
      if(!B) return;
      cp.tris.forEach(function(t){ oter.add(t); });
      if(!source[B.k]) source[B.k] = m;
    });
    if(!oter.size) return;
    var idx = m.geometry.index.array, reste = [];
    for(var t = 0; t < idx.length/3; t++) if(!oter.has(t)) reste.push(idx[3*t], idx[3*t + 1], idx[3*t + 2]);
    m.geometry.setIndex(reste); m.geometry.computeBoundingSphere(); retires += oter.size;
  });
  // 2. gabarit recalé sur chaque bague
  function bornesG(v){ var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for(var i = 0; i < v.length; i++){ var d = i % 3; if(v[i] < mn[d]) mn[d] = v[i]; if(v[i] > mx[d]) mx[d] = v[i]; } return { mn:mn, mx:mx }; }
  var TB = { ext:bornesG(T.ext.v), int:bornesG(T.int.v) };
  var tSens = ((TB.int.mn[2] + TB.int.mx[2]) - (TB.ext.mn[2] + TB.ext.mx[2])) > 0 ? 1 : -1;
  var poses = 0;
  noms.forEach(function(k){
    var c = cib[k], src = source[k]; if(!src) return;              // rien retiré : l'ouverture ne correspond pas, on n'ajoute rien
    var emn = c.ext[0], emx = c.ext[1];
    var gn = (emx[0] - emn[0]) < (emx[2] - emn[2]) ? 0 : 2, gw = 2 - gn;   // normale : axe horizontal le plus fin
    var ec = (emn[gn] + emx[gn])/2, ic = (c.int[0][gn] + c.int[1][gn])/2;
    var sgn = (ic - ec > 0 ? 1 : -1)*tSens;
    var P = [], F = [];
    ["ext", "int"].forEach(function(part){
      var tv = T[part].v, tf = T[part].f, pmn = TB[part].mn, pmx = TB[part].mx, bmn = c[part][0], bmx = c[part][1], off = P.length/3;
      var ptc = (pmn[2] + pmx[2])/2, bc = (bmn[gn] + bmx[gn])/2;
      function axe(p, ta, ga){ var mid = (pmn[ta] + pmx[ta])/2; return p <= mid ? bmn[ga] + (p - pmn[ta]) : bmx[ga] - (pmx[ta] - p); }
      for(var i = 0; i < tv.length; i += 3){
        var q = [0, 0, 0];
        q[gw] = axe(tv[i], 0, gw); q[1] = axe(tv[i + 1], 1, 1); q[gn] = bc + sgn*(tv[i + 2] - ptc);
        P.push(q[0], q[1], q[2]);
      }
      for(i = 0; i < tf.length; i++) F.push(off + tf[i]);
    });
    if((gw === 0 ? sgn : -sgn) < 0) for(var f = 0; f < F.length; f += 3){ var x = F[f + 1]; F[f + 1] = F[f + 2]; F[f + 2] = x; }
    if(c.ouvert_bas){ var r = ouvrirBas(P, F, Math.min(c.ext[0][1], c.int[0][1]), c.coupe_bas || 0.065); P = r.P; F = r.F; }
    var g = geoAretes(P, F, 35);
    g.applyMatrix4(new THREE.Matrix4().copy(src.parent.matrixWorld).invert());
    var j = new THREE.Mesh(g, src.material); j.name = "joint_refait_" + k; j.castShadow = src.castShadow; j.receiveShadow = src.receiveShadow;
    src.parent.add(j); poses++;
  });
  return { retires:retires, poses:poses };
}
/* porte jusqu'au sol : on coupe le bas de l'anneau au-dessus du plan y = yb + coupe et on prolonge les bords coupés jusqu'au sol */
function ouvrirBas(P, F, yb, coupe){
  var yc = yb + coupe, ys = yb - 0.003, V = [], cle = new Map(), Fo = [];
  function som(x, y, z){ var k = Math.round(x*1e5) + "," + Math.round(y*1e5) + "," + Math.round(z*1e5), r = cle.get(k); if(r === undefined){ r = V.length/3; V.push(x, y, z); cle.set(k, r); } return r; }
  for(var f = 0; f < F.length; f += 3){
    var pts = [0, 1, 2].map(function(q){ var i = F[f + q]; return [P[3*i], P[3*i + 1], P[3*i + 2]]; }), out = [];
    for(var a = 0; a < 3; a++){
      var A = pts[a], B = pts[(a + 1) % 3], inA = A[1] >= yc, inB = B[1] >= yc;
      if(inA) out.push(A);
      if(inA !== inB){ var t = (yc - A[1])/(B[1] - A[1]); out.push([A[0] + t*(B[0] - A[0]), yc, A[2] + t*(B[2] - A[2])]); }
    }
    if(out.length < 3) continue;
    var ids = out.map(function(p){ return som(p[0], p[1], p[2]); });
    for(var q = 1; q < ids.length - 1; q++) if(ids[0] !== ids[q] && ids[q] !== ids[q + 1] && ids[0] !== ids[q + 1]) Fo.push(ids[0], ids[q], ids[q + 1]);
  }
  // arêtes de bord posées sur le plan de coupe : extrudées jusqu'au sol, dans le sens de la face qui les porte
  var usage = new Map();
  for(f = 0; f < Fo.length; f += 3) for(a = 0; a < 3; a++){
    var i0 = Fo[f + a], i1 = Fo[f + (a + 1) % 3], kk = Math.min(i0, i1) + "," + Math.max(i0, i1), u = usage.get(kk);
    if(u) u.n++; else usage.set(kk, { n:1, a:i0, b:i1 });
  }
  usage.forEach(function(u){
    if(u.n !== 1 || Math.abs(V[3*u.a + 1] - yc) > 1e-6 || Math.abs(V[3*u.b + 1] - yc) > 1e-6) return;
    var a2 = som(V[3*u.a], ys, V[3*u.a + 2]), b2 = som(V[3*u.b], ys, V[3*u.b + 2]);
    Fo.push(u.b, u.a, a2, u.b, a2, b2);
  });
  return { P:V, F:Fo };
}
/* géométrie à normales lissées sous un angle (35° comme au rendu) : un sommet par coin de triangle */
function geoAretes(P, F, angle){
  var nt = F.length/3, N = new Float32Array(3*nt), co = Math.cos(angle*Math.PI/180), par = new Map(), t, q;
  var a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  function k(i){ return Math.round(P[3*i]*1e5) + "," + Math.round(P[3*i + 1]*1e5) + "," + Math.round(P[3*i + 2]*1e5); }
  for(t = 0; t < nt; t++){
    a.fromArray(P, 3*F[3*t]); b.fromArray(P, 3*F[3*t + 1]); c.fromArray(P, 3*F[3*t + 2]);
    b.sub(a); c.sub(a); b.cross(c); N[3*t] = b.x; N[3*t + 1] = b.y; N[3*t + 2] = b.z;     // non normalisée : pondérée par l'aire
    for(q = 0; q < 3; q++){ var kk = k(F[3*t + q]), l = par.get(kk); if(!l) par.set(kk, l = []); l.push(t); }
  }
  var unit = new Float32Array(3*nt);
  for(t = 0; t < nt; t++){ var L = Math.hypot(N[3*t], N[3*t + 1], N[3*t + 2]) || 1; unit[3*t] = N[3*t]/L; unit[3*t + 1] = N[3*t + 1]/L; unit[3*t + 2] = N[3*t + 2]/L; }
  var pos = new Float32Array(9*nt), nor = new Float32Array(9*nt);
  for(t = 0; t < nt; t++) for(q = 0; q < 3; q++){
    var i = F[3*t + q], o = 9*t + 3*q, sx = 0, sy = 0, sz = 0;
    pos[o] = P[3*i]; pos[o + 1] = P[3*i + 1]; pos[o + 2] = P[3*i + 2];
    par.get(k(i)).forEach(function(u){
      if(unit[3*u]*unit[3*t] + unit[3*u + 1]*unit[3*t + 1] + unit[3*u + 2]*unit[3*t + 2] >= co){ sx += N[3*u]; sy += N[3*u + 1]; sz += N[3*u + 2]; }
    });
    var l2 = Math.hypot(sx, sy, sz) || 1; nor[o] = sx/l2; nor[o + 1] = sy/l2; nor[o + 2] = sz/l2;
  }
  var g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  var ix = new Uint32Array(3*nt); for(t = 0; t < 3*nt; t++) ix[t] = t; g.setIndex(new THREE.BufferAttribute(ix, 1));
  return g;
}

/* ---------- Lecture de l'état du prototype ---------- */
var ID_BICOLORE = "3e370bd669cd81ca97bee98459905ce5";
function etatProto(){ try { return (typeof etat !== "undefined") ? etat : null; } catch(e){ return null; } }
function catalogue(){ try { return (typeof C !== "undefined") ? C : null; } catch(e){ return null; } }
function cochees(){
  var o = {};
  [].forEach.call(page.querySelectorAll("input[data-option]"), function(c){ o[c.dataset.option] = c.checked; });
  return o;
}
function lireEtat(){
  var e = etatProto(); if(!e) return;
  var a = e.attributs || {};
  CH.fin = e.finition === "Soft" ? "soft" : e.finition === "Triply" ? "triply" : "best";
  var bi = e.finition === "Best" && !!(e.options || {})[ID_BICOLORE];
  CH.c1 = STRAT[a.stratifie_decor] ? a.stratifie_decor : "noir_w";
  CH.c2 = bi && STRAT[a.stratifie2_decor] ? a.stratifie2_decor : (STRAT[a.stratifie_decor] ? "meme" : "chene_w");
  CH.tissu = TISSU[a.literie_decor] ? a.literie_decor : "creme_w";
  var e3 = null; try { e3 = (typeof etat3d === "function") ? etat3d() : null; } catch(err){ e3 = null; }
  if(e3){
    CH.sol = SOL[e3.sol] ? e3.sol : "nu_tole";
    CH.paroi = PAROI[e3.paroi] ? e3.paroi : "p_tole";
    CH.vitres = e3.vitres;
  } else {
    CH.sol = SOL[a.sol_decor] ? a.sol_decor : "s_ciment";
    CH.paroi = PAROI[a.paroi_decor] ? a.paroi_decor : (e.montage === "atelier" ? "p_gris_clair" : "p_tole");
  }
  CH.pose = e.montage === "atelier";
}
function majCaisse(){
  var v = CH.vitres || {};
  ["droite", "gauche", "arriere"].forEach(function(k){ FEN[k].forEach(function(f){ f.visible = !!v[k]; }); });
  if(CHANT) CHANT.visible = CH.sol !== "nu_tole";   // chant aggloméré du plancher Superpan, s'il est dans le devis
}

/* ---------- Nœuds d'options (contrat _kit) ↔ lignes du catalogue ---------- */
var NOEUD = {};            // nom de nœud -> Object3D
var LIEN = {};             // nom de nœud -> { libelle, id, ids }
var ID_RALLONGE = null, ID_PLAQUE = null, ID_EVIER = null, ID_TIROIR = null;
var NOEUDS_PAR_ID = {};    // id Notion -> [noms de nœuds]
var BOITE_PAR_ID = {};     // id Notion -> boîte (options sans pièce 3D propre : plaque, évier dans le plan de travail)
var OPTP = [];             // pièces mobiles liées à une option (rallonge 30×60)
var NOMS_PAR_ID = {};      // id Notion -> [noms de nœuds du contrat] (cadrages, options virtuelles comprises)
var DERNIER = {}, ORDRE_COCHE = 0;   // groupes exclusifs : la dernière option cochée l'emporte
function relier(){
  var cat = catalogue(); if(!cat || !KIT) return false;
  var parNom = {};
  cat.options.forEach(function(o){ parNom[sansAccents(o.nom)] = o.id; });
  NOEUDS_PAR_ID = {}; BOITE_PAR_ID = {}; LIEN = {};
  Object.keys(KIT.options).forEach(function(n){
    var L = KIT.options[n]; if(!L.option || L.sans3d) return;   // sans 3D : présentée en photo réelle
    var noms = [L.option].concat(L.aussi || []);
    var ids = noms.map(function(x){ return parNom[sansAccents(x)] || null; }).filter(Boolean);
    LIEN[n] = { libelle:L.option, id:ids[0] || null, ids:ids, statut:L.statut };
    if(!ids.length){ console.warn("Option introuvable au catalogue :", L.option); return; }
    ids.forEach(function(id){
      if(NOEUD[n]) (NOEUDS_PAR_ID[id] = NOEUDS_PAR_ID[id] || []).push(n);
      else if(L.bbox) BOITE_PAR_ID[id] = boiteJSON(L.bbox);
    });
  });
  OPTP = Object.keys(P).filter(function(n){ return P[n].cfg.option; });
  ID_RALLONGE = null;
  OPTP.forEach(function(n){
    var id = parNom[sansAccents(P[n].cfg.option)] || null; P[n].idOption = id;
    if(id){ ID_RALLONGE = ID_RALLONGE || id; (NOEUDS_PAR_ID[id] = NOEUDS_PAR_ID[id] || []).push(n); }
  });
  ID_PLAQUE = LIEN.opt_plaque_induction && LIEN.opt_plaque_induction.id;
  ID_EVIER = LIEN.opt_evier && LIEN.opt_evier.id;
  ID_TIROIR = LIEN.opt_tiroir_rangement && LIEN.opt_tiroir_rangement.id;
  ID_LED = LIEN.opt_eclairage_led && LIEN.opt_eclairage_led.id;
  NOM_LED = null; cat.options.forEach(function(o){ if(o.id === ID_LED) NOM_LED = o.nom; });
  NOMS_PAR_ID = {}; Object.keys(LIEN).forEach(function(n){ LIEN[n].ids.forEach(function(id){ (NOMS_PAR_ID[id] = NOMS_PAR_ID[id] || []).push(n); }); });
  return true;
}
function piecesDe(id){ return (NOEUDS_PAR_ID[id] || []).filter(function(n){ return !(P[n] && P[n].cfg.option); }).map(function(n){ return NOEUD[n]; }).filter(Boolean); }

/* Fantôme : la pièce masquée apparaît 3,5 s en ambre translucide */
var apercu = null;
function finFantome(){
  if(!apercu) return;
  clearTimeout(apercu.t);
  apercu.liste.forEach(function(o){ o.traverse(function(m){ if(m.isMesh && m.userData.matOrig){ m.material = m.userData.matOrig; m.renderOrder = m.userData.ordreOrig || 0; m.castShadow = m.userData.ombreOrig !== false; delete m.userData.matOrig; } }); o.visible = !!o.userData.voulu; });
  apercu = null;
}
var FANTOME_MS = 3500;
function fantome(liste, ms){
  finFantome();
  var caches = liste.filter(function(o){ return !o.visible; });
  if(!caches.length) return;
  caches.forEach(function(o){ o.traverse(function(m){ if(m.isMesh){ m.userData.matOrig = m.material; m.userData.ordreOrig = m.renderOrder; m.userData.ombreOrig = m.castShadow; m.material = FANTOME; m.renderOrder = 20; m.castShadow = false; } }); o.visible = true; });
  apercu = { liste:caches, t:setTimeout(finFantome, ms || FANTOME_MS) };
}
function boite(liste){ var b = new THREE.Box3(); liste.forEach(function(o){ var v = o.visible; o.visible = true; b.expandByObject(o); o.visible = v; }); return b; }
function versStage(){
  // mobile : la scène n'est pas collante, on la ramène à l'écran ; renvoie vrai si la page défile
  var r = cadre.getBoundingClientRect();
  if(r.bottom < 0 || r.top > innerHeight){
    // sous l'en-tête collant de la page, pas derrière
    var ent = document.querySelector(".entete"), haut = ent ? Math.max(0, ent.getBoundingClientRect().bottom) : 0;
    window.scrollTo({ top: Math.max(0, scrollY + bloc.getBoundingClientRect().top - haut - 8), behavior: reduit ? "auto" : "smooth" });
    return true;
  }
  return false;
}
function viserOption(id){
  if(!pret || !id) return;
  if(id === ID_RALLONGE){ versStage(); lancerApercu(4500); return; }
  var liste = piecesDe(id), cd = cadrageDe(NOMS_PAR_ID[id] || []);
  if(!liste.length){
    if(BOITE_PAR_ID[id]){ if(cd) viser(vueCadrage(cd)); else cadrerBoite(BOITE_PAR_ID[id]); S.dernierGeste = -1e9; versStage(); }
    return;
  }
  if(cd) viser(vueCadrage(cd)); else cadrerBoite(boite(liste));
  S.dernierGeste = -1e9;
  // retour du 05/11 : on reste dans le mode courant (la page appelle aussi viserOption quand une option est cochée de nuit)
  var loin = versStage();
  fantome(liste, loin ? FANTOME_MS + 1500 : FANTOME_MS);   // le temps du défilement ne mange pas l'aperçu
}

function montrer(n, v){ var o = NOEUD[n]; if(!o) return; o.userData.voulu = v; if(!(apercu && apercu.liste.indexOf(o) >= 0)) o.visible = v; }
function synchroPieces(){
  var c = cochees(), e = etatProto() || { attributs:{} };
  var vis = {};
  Object.keys(LIEN).forEach(function(n){
    vis[n] = LIEN[n].ids.some(function(id){ return !!c[id]; });
  });
  // tiroir « avec réchaud gaz » : le réchaud se pose dans le tiroir
  if(ID_TIROIR && c[ID_TIROIR]){
    var cle = Object.keys(e.attributs || {}).filter(function(k){ return k === "v_" + ID_TIROIR.slice(-8); })[0];
    if(cle && /avec/i.test(e.attributs[cle] || "") && !/sans/i.test(e.attributs[cle] || "")) vis.opt_rechaud_gaz = true;
  }
  // Mado et Combi : groupe A (sans rien), B (porte placard frigo), C (frigo) : un seul à la fois
  (KIT.exclusifs || []).forEach(function(g){
    if(vis[g.b] && vis[g.c]){ if((DERNIER[g.b] || 0) > (DERNIER[g.c] || 0)) vis[g.c] = false; else vis[g.b] = false; }
    if(g.a && NOEUD[g.a]) vis[g.a] = !vis[g.b] && !vis[g.c];
  });
  S.ledCible = !!(ID_LED && c[ID_LED]);
  Object.keys(vis).forEach(function(n){ montrer(n, vis[n]); });
  Object.keys(KIT.defauts).forEach(function(n){ montrer(n, !KIT.defauts[n].masque_si.some(function(x){ return vis[x]; })); });
  Object.keys(KIT.plans).forEach(function(n){ var s = KIT.plans[n].si; montrer(n, s.plaque === !!vis.opt_plaque_induction && s.evier === !!vis.opt_evier); });
  Object.keys(KIT.groupes || {}).forEach(function(n){ montrer(n, KIT.groupes[n].visible !== false); });
  S.coche = !!(ID_RALLONGE && c[ID_RALLONGE]);
  // lignes reliées : le nom devient cliquable
  [].forEach.call(page.querySelectorAll("input[data-option]"), function(inp){
    var id = inp.dataset.option, l = inp.closest(".ligne"), t = l && l.querySelector(".titre");
    var lie = !!(NOEUDS_PAR_ID[id] || BOITE_PAR_ID[id]);
    if(!t) return;
    if(!lie){ if(l.classList.contains("a-3d")){ l.classList.remove("a-3d"); delete l.dataset.option3d; t.removeAttribute("role"); t.removeAttribute("tabindex"); t.removeAttribute("title"); } return; }
    if(l.classList.contains("a-3d")) return;
    l.classList.add("a-3d"); l.dataset.option3d = id;
    t.setAttribute("role", "button"); t.tabIndex = 0; t.title = id === ID_RALLONGE ? "Voir le lit en mode nuit avec la rallonge" : "Voir dans la 3D";
  });
}
function synchro(){
  visible = !!page.querySelector(".col-scene");
  bloc.style.display = visible ? "" : "none";
  document.body.classList.toggle("avec-3d", visible);   // mobile : la page colle la 3D en haut (retour de Willy du 24/11)
  remesurer();
  if(!visible) return;
  taille();
  verifierModele();
  if(!pret) return;
  var ek = etatProto(), sansKit = !!(ek && ek.sansKit);   // aucun kit choisi : le van seul, sans le mobilier
  if(MOD) MOD.visible = !sansKit; bloc.classList.toggle("sans-kit", sansKit);
  if(!NOEUDS_PAR_ID || !Object.keys(NOEUDS_PAR_ID).length) relier();
  lireEtat(); majCaisse(); appliquer(dernierOv); synchroPieces();
  if(S.apercu && ligneRallonge()) ligneRallonge().classList.add("vise-3d");
}

/* ---------- Rallonge : aperçu de nuit ---------- */
var minuterieApercu = null, minuterieSortie = null;
function ligneRallonge(){ var i = ID_RALLONGE && page.querySelector('input[data-option="' + ID_RALLONGE + '"]'); return i ? i.closest(".ligne") : null; }
function versNuit(cadrer){ demanderMode("nuit"); if(cadrer && performance.now() - S.dernierGeste > 2500) viser(VUE_LIT); }
function lancerApercu(ms){
  if(!ID_RALLONGE) return;
  clearTimeout(minuterieSortie); clearTimeout(minuterieApercu);
  if(!S.apercu) versNuit(true);
  S.apercu = true; var l = ligneRallonge(); if(l) l.classList.add("vise-3d");
  if(ms) minuterieApercu = setTimeout(finApercu, ms + (1 - S.nuit)*S.duree*1000);
}
function finApercu(){
  clearTimeout(minuterieApercu); clearTimeout(minuterieSortie);
  S.apercu = false; var l = ligneRallonge(); if(l) l.classList.remove("vise-3d");
}

/* ---------- Écoute du prototype (délégation : la page est redessinée à chaque choix) ---------- */
function dansRallonge(el){ var l = el && el.closest && el.closest(".ligne"); return !!(l && ID_RALLONGE && l.querySelector('input[data-option="' + ID_RALLONGE + '"]')); }
if(survol){
  page.addEventListener("mouseover", function(e){
    if(dansRallonge(e.target) && !dansRallonge(e.relatedTarget)){ lancerApercu(0); }
    var d = e.target.closest && e.target.closest("[data-decor]");
    if(d && pret){ var ov = surcharge(d.dataset.decor, d.dataset.valeur); if(ov) appliquer(ov); }
    var f = e.target.closest && e.target.closest("[data-finition]");
    if(f && pret && !f.disabled){ appliquer({ fin:(f.dataset.finition || "").toLowerCase() }); }
  });
  page.addEventListener("mouseout", function(e){
    if(dansRallonge(e.target) && !dansRallonge(e.relatedTarget)){ clearTimeout(minuterieSortie); minuterieSortie = setTimeout(finApercu, 250); }
    var d = e.target.closest && (e.target.closest("[data-decor]") || e.target.closest("[data-finition]"));
    if(d && pret && !(e.relatedTarget && d.contains(e.relatedTarget))) appliquer();
  });
}
page.addEventListener("focusin", function(e){
  if(e.target.matches && e.target.matches("input[data-option]") && e.target.dataset.option === ID_RALLONGE && e.target.matches(":focus-visible")) lancerApercu(0);
});
page.addEventListener("focusout", function(e){
  if(e.target.matches && e.target.matches("input[data-option]") && e.target.dataset.option === ID_RALLONGE) finApercu();
});
var CADRE_ZONE = { stratifie_decor:0, stratifie2_decor:0, literie_decor:1, sol_decor:IV_PORTE, paroi_decor:IV_PORTE };
var ZONE_DE_CLE = { stratifie_decor:"c1", stratifie2_decor:"c2", literie_decor:"tissu", sol_decor:"sol", paroi_decor:"paroi" };
function surcharge(cle, id){
  var z = ZONE_DE_CLE[cle]; if(!z) return null;
  var o = {}; o[z] = id;
  if(z === "c1" && CH.c2 === "meme") o.c2 = "meme";
  if((z === "c1" || z === "c2") && CH.fin !== "best") o.fin = "best";
  return o;
}
var dernierCadre = null;
page.addEventListener("click", function(e){
  var t = e.target.closest && e.target.closest(".ligne.a-3d .titre");
  if(t){ var l = t.closest(".ligne"); viserOption(l.dataset.option3d); return; }
  var d = e.target.closest && e.target.closest("[data-decor]");
  if(d && CADRE_ZONE.hasOwnProperty(d.dataset.decor) && performance.now() - S.dernierGeste > 2500){
    var iv = CADRE_ZONE[d.dataset.decor];
    if(d.dataset.decor === "paroi_decor" && !vanVisible) basculerVan(true);
    if(dernierCadre !== d.dataset.decor){
      dernierCadre = d.dataset.decor; viser(VUES[iv], iv);
      if(d.dataset.decor === "literie_decor" && ZM.tissu.length){
        // ZM.tissu liste des matières : on cadre les coussins visibles qui les portent
        var bt = new THREE.Box3();
        scene.traverse(function(o){ if(o.isMesh && ZM.tissu.indexOf(o.material) >= 0 && o.visible && (!o.parent || o.parent.visible)) bt.expandByObject(o); });
        if(!bt.isEmpty()){ cadrerBoite(bt); diV = 2.1*ECH; if(reduit) di = diV; }   // au plus près du tissu
      }
    }
  }
});
page.addEventListener("keydown", function(e){
  if(e.key !== "Enter" && e.key !== " ") return;
  var t = e.target.closest && e.target.closest(".ligne.a-3d .titre"); if(!t) return;
  e.preventDefault(); viserOption(t.closest(".ligne").dataset.option3d);
});
document.addEventListener("change", function(e){
  var c = e.target;
  if(!c.matches || !c.matches("input[data-option]") || !pret) return;
  var id = c.dataset.option;
  if(id === ID_RALLONGE){ if(c.checked){ versNuit(true); S.flashA = true; } return; }
  finFantome();
  if(c.checked){
    (NOMS_PAR_ID[id] || []).forEach(function(n){ DERNIER[n] = ++ORDRE_COCHE; });
    if(KIT && (KIT.exclusifs || []).length) synchroPieces();
    var l = piecesDe(id), cd = cadrageDe(NOMS_PAR_ID[id] || []);
    if(l.length || BOITE_PAR_ID[id]){ if(cd) viser(vueCadrage(cd)); else if(l.length) cadrerBoite(boite(l)); else cadrerBoite(BOITE_PAR_ID[id]); }
    // retour du 05/11 : une option cochée de nuit ne fait plus repasser en jour
  }
});
new MutationObserver(function(){ synchro(); }).observe(page, { childList:true, subtree:false });

/* ==========================================================================
   Chargement des modèles
   ========================================================================== */
var BASE3D = window.KAPAM_3D_BASE || "";
function charger(url){ return fetch(BASE3D + url).then(function(r){ if(!r.ok) throw new Error(url + " : " + r.status); return r; }); }
var INDEX = null, MOD_ID = null, MOD = null, DEMANDE = null, JETON = 0, TEX_PRET = null;
TEX_PRET = charger("tex/textures.json").then(function(r){ return r.json(); }).then(function(tx){
  Object.keys(tx).forEach(function(k){
    var d = tx[k], b = null;   // chargée à la première utilisation (option ou décor choisi), pas toutes d'un coup
    Object.defineProperty(BASE, k, { enumerable:true, configurable:true, get:function(){
      if(!b){
        var c = texUrl(d.img, true, function(){ b.pret = true; reappliquer(); });
        b = { tex:c.tex, img:c.img, sx:d.sx, sy:d.sy, moy:d.moy, pret:false,
              nrm:d.nrm ? texUrl(d.nrm, false).tex : null, rgh:d.rgh ? texUrl(d.rgh, false).tex : null, ns:NS_BASE[k] || 0.6 };
      }
      return b;
    } });
  });
});
var INDEX_PRET = charger("modeles/index.json").then(function(r){ return r.json(); }).then(function(j){ INDEX = j; })
  .catch(function(err){ INDEX = { modeles:[] }; etatEl.textContent = "La liste des modèles 3D n'a pas pu être chargée. " + err.message; });
function dispo(id){ return !!(INDEX && INDEX.modeles.some(function(m){ return m.id === id; })); }
/* modèle voulu : kit et longueur du prototype (Combi : T2 ou T3 selon le véhicule) */
function modeleVoulu(){
  var e = etatProto(), cat = catalogue(); if(!e) return "travel_l1";
  var kit = e.kit || "Travel", v = null, lg = null;
  if(cat && cat.vehicules) v = cat.vehicules.filter(function(x){ return x.id === e.vehiculeId; })[0] || null;
  if(v && e.longueur){ var l = v.longueurs.filter(function(x){ return x.etiquette === e.longueur; })[0]; lg = l ? l.gabarit : null; }
  // finition Triply : modèles refaits par Clément sans joints, angles à 45° (fichiers du 18/11/2026)
  var suf = e.finition === "Triply" ? "_triply" : "";
  // modèle donné par la grille du CMS (champ « Modèle 3D », 14/12) : un agencement réellement vendu, ex. le Travel simple colonne en travel_l1
  if(e.modele){ var m = String(e.modele).toLowerCase(); if(m === "combi") m = (v && /T3/i.test(v.modele) ? "t3" : "t2"); return m + suf; }
  if(kit === "Combi") return (v && /T3/i.test(v.modele) ? "t3" : "t2") + suf;
  return kit.toLowerCase() + (lg === "long" ? "_l2" : "_l1") + suf;
}
function modeleAffichable(id){
  if(dispo(id)) return id;
  // pas de fichier Triply pour ce kit (Mado L2) : le modèle de base, habillé en Triply
  if(/_triply$/.test(id)) return modeleAffichable(id.replace(/_triply$/, ""));
  var autre = /_l2$/.test(id) ? id.replace(/_l2$/, "_l1") : id.replace(/_l1$/, "_l2");
  if(id === "t3" && dispo("t2")) return "t2";
  if(id === "t2" && dispo("t3")) return "t3";
  if(dispo(autre)) return autre;
  if(/_l2$/.test(id) && dispo("travel_l2")) return "travel_l2";
  return "travel_l1";
}
var TITRES = { travel_l1:"Travel L1", travel_l2:"Travel L2", mado_l1:"Mado L1", mado_l2:"Mado L2", madel_l1:"Madel L1", madel_l2:"Madel L2", t2:"Combi T2", t3:"Combi T3" };
["travel_l1", "travel_l2", "mado_l1", "madel_l1", "madel_l2", "t2", "t3"].forEach(function(k){ TITRES[k + "_triply"] = TITRES[k] + " · Triply"; });
function titreModele(id){ var m = INDEX && INDEX.modeles.filter(function(x){ return x.id === id; })[0]; return m ? m.titre : (TITRES[id] || id); }
function verifierModele(){
  if(!INDEX) return;
  var voulu = modeleVoulu(), id = modeleAffichable(voulu), vb = voulu.replace(/_triply$/, "");
  var manque = id !== voulu && id !== vb;
  var txt = "Modèle 3D : " + titreModele(id) + (manque ? " (" + titreModele(vb) + " à venir)" : "");
  if(modeleEl.textContent !== txt){ modeleEl.textContent = txt; modeleEl.title = manque ? "Le modèle 3D de ce kit n'est pas encore disponible : aperçu sur le modèle le plus proche." : ""; }
  if(id === MOD_ID || id === DEMANDE) return;
  chargerModele(id);
}
function lireGLB(id){
  // L'hébergement des artefacts ne sert pas les .glb : le même fichier y est publié en base64 (modeles/<id>.glb.b64.txt).
  // Ailleurs (serveur du site), modeles/<id>.glb est lu directement.
  return Promise.reject(new Error("glb direct")).then(function(r){ return r.text(); }).then(function(b64){
    var bin = atob(b64.trim()), n = bin.length, u = new Uint8Array(n);
    for(var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
    return u.buffer;
  }).catch(function(){ return charger("modeles/" + id + ".glb").then(function(r){ return r.arrayBuffer(); }); });
}
function chargerModele(id){
  DEMANDE = id; var jeton = ++JETON;
  if(pret){ chargeEl.hidden = false; chargeEl.textContent = "Chargement du kit " + titreModele(id) + "…"; }
  else etatEl.textContent = "Chargement du kit " + titreModele(id) + "…";
  Promise.all([charger("modeles/" + id + ".json").then(function(r){ return r.json(); }), lireGLB(id), TEX_PRET, chargerPiecesExt()]).then(function(res){
    if(jeton !== JETON) return;
    var L = new THREE.GLTFLoader(); L.setMeshoptDecoder(THREE.MeshoptDecoder);
    L.parse(res[1], "", function(gltf){ if(jeton !== JETON) return; installer(id, res[0], gltf); },
      function(err){ if(jeton === JETON){ DEMANDE = null; chargeEl.hidden = true; etatEl.style.display = ""; etatEl.textContent = "Le kit n'a pas pu être chargé. " + (err && err.message ? err.message : ""); } });
  }).catch(function(err){ if(jeton === JETON){ DEMANDE = null; chargeEl.hidden = true; if(!pret){ etatEl.textContent = "Le kit n'a pas pu être chargé. " + err.message; } } });
}
function jeter(o){
  o.traverse(function(m){
    if(m.geometry) m.geometry.dispose();
    if(m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(function(x){
      ["map", "normalMap", "roughnessMap"].forEach(function(k){ if(x[k] && x[k].userData && x[k].userData.duModele) x[k].dispose(); });
      x.dispose();
    });
  });
}
function oublierModele(){
  finFantome(); finApercu();
  if(MOD){ scene.remove(MOD); jeter(MOD); MOD = null; }
  Object.keys(NOEUD).forEach(function(n){ var o = NOEUD[n]; if(o && o.parent === scene){ scene.remove(o); jeter(o); } });
  LEDS.forEach(function(l){ scene.remove(l); }); LEDS.length = 0; matLed = null; CHANT = null;
  if(contour){ scene.remove(contour); contour.geometry.dispose(); contour = null; }
  Object.keys(REP).forEach(function(k){ REP[k].dispose(); delete REP[k]; });
  Object.keys(NRM).forEach(function(k){ if(k.indexOf("o|") === 0){ if(NRM[k]) NRM[k].dispose(); delete NRM[k]; } });
  P = {}; NOEUD = {}; LIEN = {}; NOEUDS_PAR_ID = {}; BOITE_PAR_ID = {}; NOMS_PAR_ID = {}; OPTP = []; ORIG = {}; OPAC = {}; DERNIER = {};
  ["c1", "c2", "brut", "tissu", "sol"].forEach(function(z){ ZM[z] = []; });
  matsOption.length = 0;
  [].forEach.call(page.querySelectorAll(".ligne.a-3d"), function(l){ l.classList.remove("a-3d"); });
}
function installer(id, meta, gltf){
  var premier = !pret;
  pret = false; oublierModele();
  META = meta; KIT = META._kit; AN = META._anim; ZONE_DE = META._zones || {}; MOD_ID = id; DEMANDE = null;
  AN.modes = AN.modes || ["jour", "nuit"];
  // le mode demandé reste s'il existe dans ce kit
  var m0 = AN.modes.indexOf(S.vers) >= 0 ? S.vers : "jour";
  S.de = S.vers = m0; S.t = 1; S.file = null; S.ral = 0;
  construireCaisse(META._caisse);
  regletVues(META._caisse, META._boite || [[META._caisse.x0, 0, META._caisse.zd], [META._caisse.x1, 1.4, META._caisse.zg]]);
  var modele = gltf.scene; scene.add(modele); MOD = modele;
  modele.updateMatrixWorld(true);
  var vus = new Set(), PHYS = {};
  modele.traverse(function(o){
    if(!o.isMesh) return;
    var m = o.material;
    if(!vus.has(m)){ vus.add(m); m.color.convertSRGBToLinear(); m.flatShading = false; m.needsUpdate = true; if(m.map){ m.map.anisotropy = aniso; m.map.userData.duModele = true; } }
    o.castShadow = o.receiveShadow = true;
    if(!m.map){ var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.computeVertexNormals(); o.geometry = indexer(g); }
    if(ZONE_DE[m.name] === "tissu"){
      if(!PHYS[m.uuid]){
        var p = new THREE.MeshPhysicalMaterial();
        THREE.MeshStandardMaterial.prototype.copy.call(p, m);
        p.defines = { STANDARD:"", PHYSICAL:"" };
        p.sheen = 0.55; p.sheenRoughness = 0.8; p.sheenColor = new THREE.Color(0.80, 0.78, 0.72);
        PHYS[m.uuid] = p;
      }
      o.material = PHYS[m.uuid];
    }
  });
  // retouches du 06/11 : boutons de porte en saillie (Mado), pièces et options taillées dans le kit (capots, support élastique du Mado)
  RETOUCHES = { boutons:0, plaques:0, eviers:0, prises230:0 };
  try { RETOUCHES.boutons = boutonsEnSaillie(modele); } catch(e){ console.warn("Boutons :", e); }
  try { RETOUCHES.dosPortes = dosDePortes(modele); } catch(e){ console.warn("Dos de portes :", e); }
  [AN.pieces || {}, KIT.options, KIT.defauts].forEach(function(liste){
    Object.keys(liste).forEach(function(n){ var x = liste[n].extrait; if(x && !modele.getObjectByName(n)) extraire(modele, n, x); });
  });
  Object.keys(AN.pieces || {}).forEach(function(n){ prendre(modele, n, AN.pieces[n]); });
  try { RETOUCHES.joints = jointsRefaits(modele); } catch(e){ console.warn("Joints refaits :", e); }
  try { ajouts25(modele, id); } catch(e){ console.warn("Ajouts du 25/11 :", e); }
  OPTP = Object.keys(P).filter(function(n){ return P[n].cfg.option; });
  OPTP.forEach(function(n){ P[n].mats.forEach(function(m){ matsOption.push(m); }); });
  // zones de matières : une par matière texturée de Willy (pièces d'option comprises)
  modele.traverse(function(o){
    if(!o.isMesh) return;
    var m = o.material, z = ZONE_DE[m.name]; if(!z) return;
    if(z === "sol" && haut(o) !== "kit"){ o.material = m.clone(); o.material.userData = {}; return; }   // la matière du sol sert aussi au dos du support élastique : on ne la décore pas
    var t = (META._mats || {})[m.name] || [0.254, 0.254];
    if(!m.userData.zone) m.userData = { zone:z, u:t[0], v:t[1], orig:{ map:m.map, color:m.color.clone(), r:m.roughness } };
    if(ZM[z].indexOf(m) < 0) ZM[z].push(m);
    if(!ORIG[m.name] && m.map) ORIG[m.name] = { map:m.map, sx:t[0], sy:t[1] };
  });
  if(!ZM.sol.length) solCaisse(META._caisse);   // Madel L2 : le fichier n'a pas de sol, on le pose sur le contour de la caisse
  VIF = {};
  ["1er strat", "bois", "Fabric074_4K_Color"].forEach(function(nm){
    var o = origDe(nm); if(!o) return;
    var im = o.map.image;
    if(im && (im.naturalWidth || im.width)) VIF[nm] = vif(o.map);
    else if(im && im.addEventListener) im.addEventListener("load", function(){ VIF[nm] = vif(o.map); reappliquer(); });
  });
  // nœuds d'options, variantes et groupes : masqués jusqu'à la synchronisation
  [KIT.options, KIT.defauts, KIT.plans, KIT.groupes || {}].forEach(function(liste){
    Object.keys(liste).forEach(function(n){
      var o = modele.getObjectByName(n); if(!o){ if(!liste[n].virtuel) console.warn("Nœud introuvable :", n); return; }
      NOEUD[n] = o; o.visible = false; o.userData.voulu = false;
    });
  });
  // rallonge (pièces d'option) : contour de mise en avant
  if(OPTP.length){
    var bo = new THREE.Box3();
    OPTP.forEach(function(n){ if(AN.pieces[n].boite) bo.union(boiteJSON(AN.pieces[n].boite)); });
    var rem = []; OPTP.forEach(function(n){ (P[n].cfg.remplace || []).forEach(function(x){ rem.push(x); }); });
    rem.forEach(function(x){ var bx = AN.pieces[x] && (AN.pieces[x].boites || {}).nuit; if(bx) bo.min.x = Math.max(bo.min.x, bx[1][0] - 0.005); });
    if(!bo.isEmpty()){
      zmin = bo.min.toArray(); zmax = bo.max.toArray();
      contour = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(zmax[0]-zmin[0]+0.016, zmax[1]-zmin[1]+0.02, zmax[2]-zmin[2]+0.016)), matContour);
      contour.position.set((zmin[0]+zmax[0])/2, (zmin[1]+zmax[1])/2, (zmin[2]+zmax[2])/2);
      contour.renderOrder = 10; contour.visible = false; scene.add(contour);
    }
  } else { zmin = zmax = null; }
  lireCouleurs();
  ajouterPieces();
  placerZonesModele();
  majBascule();
  appliquerPoses();
  pret = true;
  etatEl.style.display = "none"; chargeEl.hidden = true;
  if(premier){ viser(VUES[0], 0); th = thV; ph = phV; di = diV; cible.copy(cibleV); }
  else viser(VUES[0], 0);
  relier(); synchro();
  window.dispatchEvent(new CustomEvent("kapam3d:pret", { detail:{ modele:id } }));
}

/* ==========================================================================
   Retours de Willy du 05/11 : retouches des modèles au chargement
   Les GLB ne sont pas reconvertis : les retouches se font ici, à partir de la géométrie de Willy
   (mêmes noms de nœuds, même repère). Chaque retouche est décrite dans le contrat du modèle quand elle en dépend.
   ========================================================================== */
var RETOUCHES = {};   // bilan des retouches du modèle chargé (tests)
function haut(o){ while(o.parent && o.parent !== MOD && o.parent.parent) o = o.parent; return o.name; }
/* composantes connexes d'un mesh (sommets soudés au 1/2 mm), boîtes en coordonnées monde */
function composantes(m){
  var g = m.geometry, p = g.attributes.position, idx = g.index ? g.index.array : null, n = p.count, M = m.matrixWorld;
  var W = new Float32Array(3*n), v = new THREE.Vector3(), cle = new Map(), rep = new Int32Array(n), i, t;
  for(i = 0; i < n; i++){
    v.fromBufferAttribute(p, i).applyMatrix4(M); W[3*i] = v.x; W[3*i+1] = v.y; W[3*i+2] = v.z;
    var k = Math.round(v.x*2000) + "," + Math.round(v.y*2000) + "," + Math.round(v.z*2000), r = cle.get(k);
    if(r === undefined){ cle.set(k, i); r = i; } rep[i] = r;
  }
  var par = new Int32Array(n); for(i = 0; i < n; i++) par[i] = i;
  function f(x){ while(par[x] !== x){ par[x] = par[par[x]]; x = par[x]; } return x; }
  function s(t, k){ return idx ? idx[3*t + k] : 3*t + k; }
  var nt = (idx ? idx.length : n)/3;
  for(t = 0; t < nt; t++){
    var a = f(rep[s(t, 0)]), b = f(rep[s(t, 1)]); if(a !== b) par[a] = b;
    var c = f(rep[s(t, 2)]); b = f(b); if(c !== b) par[c] = b;
  }
  var comps = new Map();
  for(t = 0; t < nt; t++){
    var rt = f(rep[s(t, 0)]), cp = comps.get(rt);
    if(!cp){ cp = { m:m, tris:[], som:[], min:[1e9, 1e9, 1e9], max:[-1e9, -1e9, -1e9] }; comps.set(rt, cp); }
    cp.tris.push(t);
    for(var q = 0; q < 3; q++){ var j = s(t, q); cp.som.push(j); for(var d = 0; d < 3; d++){ var x = W[3*j + d]; if(x < cp.min[d]) cp.min[d] = x; if(x > cp.max[d]) cp.max[d] = x; } }
  }
  var out = []; comps.forEach(function(cp){ cp.W = W; cp.dim = [0, 1, 2].map(function(d){ return cp.max[d] - cp.min[d]; }); cp.ctr = [0, 1, 2].map(function(d){ return (cp.max[d] + cp.min[d])/2; }); out.push(cp); });
  return out;
}
/* bornes d'une géométrie indexée calculées sur les seuls sommets utilisés (les attributs sont partagés après un tri) */
function bornes(g){
  var p = g.attributes.position, idx = g.index.array, b = new THREE.Box3(), v = new THREE.Vector3(), r = 0;
  for(var i = 0; i < idx.length; i++) b.expandByPoint(v.fromBufferAttribute(p, idx[i]));
  if(b.isEmpty()) b.set(v.set(0, 0, 0), v.clone());
  var c = b.getCenter(new THREE.Vector3());
  for(i = 0; i < idx.length; i++) r = Math.max(r, c.distanceToSquared(v.fromBufferAttribute(p, idx[i])));
  g.boundingBox = b; g.boundingSphere = new THREE.Sphere(c, Math.sqrt(r));
}
/* sort des triangles d'un mesh dans un nouveau mesh (mêmes attributs, même matière, même place) */
function separer(m, tris){
  var g = m.geometry; indexer(g);
  var idx = g.index.array, pris = new Uint8Array(idx.length/3), garde = [], sortis = [];
  tris.forEach(function(t){ pris[t] = 1; });
  for(var t = 0; t < pris.length; t++) (pris[t] ? sortis : garde).push(idx[3*t], idx[3*t+1], idx[3*t+2]);
  g.setIndex(garde); bornes(g);
  var g2 = new THREE.BufferGeometry();
  Object.keys(g.attributes).forEach(function(k){ g2.setAttribute(k, g.attributes[k]); });
  g2.setIndex(sortis); bornes(g2);
  var m2 = new THREE.Mesh(g2, m.material); m2.name = m.name + "_x"; m2.castShadow = m.castShadow; m2.receiveShadow = m.receiveShadow;
  m.parent.add(m2); m2.position.copy(m.position); m2.quaternion.copy(m.quaternion); m2.scale.copy(m.scale); m2.updateMatrixWorld(true);
  return m2;
}
function oter(m2){ if(m2 && m2.parent) m2.parent.remove(m2); }   // géométrie partagée : pas de dispose ici
/* nouveau nœud (pièce mobile ou option) taillé dans un nœud existant : triangles dont le centre est dans une des boîtes */
function extraire(modele, nom, spec){
  var src = modele.getObjectByName(spec.noeud || "kit"); if(!src) return null;
  // une boîte : [[min], [max]] ; ou { boite:[[min], [max]], matieres:[…] } pour ne prendre que ces matières dans cette boîte (24/11)
  var mats = spec.matieres || null;
  // « entier » (26/11) : le triangle doit tenir tout entier dans la boîte, pas seulement son centre (support élastique du Mado,
  // posé sur la façade : sans ça, de grands triangles de la façade partaient avec lui et laissaient des trous)
  var boites = (spec.boites || [spec.boite]).map(function(x){ return Array.isArray(x) ? { b:boiteJSON(x), m:null } : { b:boiteJSON(x.boite), m:x.matieres || null, e:!!x.entier }; });
  var pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3();
  var grp = new THREE.Group(); grp.name = nom; modele.add(grp); grp.updateMatrixWorld(true);
  var liste = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = 0;
  src.traverse(function(o){ if(o.isMesh) liste.push(o); });
  liste.forEach(function(m){
    if(mats && mats.indexOf(m.material.name) < 0) return;
    var g = m.geometry; indexer(g);
    var idx = g.index.array, p = g.attributes.position, tris = [];
    for(var t = 0; t < idx.length/3; t++){
      a.fromBufferAttribute(p, idx[3*t]); b.fromBufferAttribute(p, idx[3*t+1]); c.fromBufferAttribute(p, idx[3*t+2]);
      pa.copy(a).applyMatrix4(m.matrixWorld); pb.copy(b).applyMatrix4(m.matrixWorld); pc.copy(c).applyMatrix4(m.matrixWorld);
      a.add(b).add(c).multiplyScalar(1/3).applyMatrix4(m.matrixWorld);
      if(boites.some(function(bx){
        if(bx.m && bx.m.indexOf(m.material.name) < 0) return false;
        return bx.e ? bx.b.containsPoint(pa) && bx.b.containsPoint(pb) && bx.b.containsPoint(pc) : bx.b.containsPoint(a);
      })) tris.push(t);
    }
    if(!tris.length) return;
    grp.attach(separer(m, tris)); n += tris.length;
  });
  if(!n) console.warn("Extraction vide :", nom);
  return grp;
}
/* Boutons de porte (Mado) : le 06/11, on les sortait de leur propre hauteur, côté dôme, pensant qu'ils étaient noyés dans la porte.
   Le 26/11, Willy les voit ouverts : dans son fichier, ils sont fermés, le dôme dépasse d'environ 7 mm et le corps est dans l'épaisseur.
   Contrat : _boutons.matieres, _boutons.decalage (0 pour le Mado : position du fichier). */
function boutonsEnSaillie(modele){
  var B = META._boutons; if(!B || !B.matieres) return 0;
  // 26/11 (retour de Willy sur les rendus du Mado : « les boutons sont ouverts ») : « decalage » en mètres dans le contrat.
  // Absent : toute la profondeur du bouton (réglage du 06/11, bouton ressorti, donc ouvert). 0 : position du fichier de Willy,
  // bouton fermé (le dôme dépasse d'environ 7 mm de la porte, le corps est dans l'épaisseur).
  var dec = typeof B.decalage === "number" ? B.decalage : null;
  if(dec === 0) return 0;
  var n = 0, v = new THREE.Vector3(), inv = new THREE.Matrix4();
  modele.traverse(function(m){
    if(!m.isMesh || B.matieres.indexOf(m.material.name) < 0) return;
    var p = m.geometry.attributes.position, maj = false;
    inv.copy(m.matrixWorld).invert();
    composantes(m).forEach(function(cp){
      var d = cp.dim, tri = d.slice().sort(function(x, y){ return x - y; });
      if(tri[0] < 0.012 || tri[0] > 0.024 || tri[1] < 0.018 || tri[2] > 0.032 || cp.tris.length < 300) return;   // bouton : environ 23 x 23 x 18 mm
      var ax = d.indexOf(tri[0]), W = cp.W, rMin = [1, 1];
      cp.som.forEach(function(j){
        var h = W[3*j + ax], r = 0;
        for(var q = 0; q < 3; q++) if(q !== ax){ var e = W[3*j + q] - cp.ctr[q]; r += e*e; }
        r = Math.sqrt(r);
        if(h < cp.min[ax] + 0.0015) rMin[0] = Math.min(rMin[0], r);
        if(h > cp.max[ax] - 0.0015) rMin[1] = Math.min(rMin[1], r);
      });
      var dome = rMin[1] < 0.005 && rMin[0] > 0.006 ? 1 : rMin[0] < 0.005 && rMin[1] > 0.006 ? -1 : 0;
      if(!dome) return;
      var vu = {};
      cp.som.forEach(function(j){
        if(vu[j]) return; vu[j] = 1;
        v.set(W[3*j], W[3*j+1], W[3*j+2]); v.setComponent(ax, v.getComponent(ax) + dome*(dec == null ? d[ax] : dec)); v.applyMatrix4(inv);
        p.setXYZ(j, v.x, v.y, v.z);
      });
      maj = true; n++;
    });
    if(maj){ p.needsUpdate = true; m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); }
  });
  return n;
}
/* face du meuble qui porte une pièce : rayons lancés depuis la pièce de vie autour de la pièce (hors de son empreinte) */
function faceSurface(b, exclus){
  var c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3());
  var ax = t.x <= t.z ? "x" : "z", aut = ax === "x" ? "z" : "x", centre = new THREE.Vector3().fromArray(CENTRE);
  var sg = (c[ax] > centre[ax]) ? 1 : -1, dir = new THREE.Vector3(); dir[ax] = sg;
  var etats = Object.keys(NOEUD).map(function(k){ var o = NOEUD[k], v = o.visible; o.visible = true; return [o, v]; });
  var hits = [];
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function(o){
    var dep = c.clone(); dep[ax] -= sg*0.5; dep[aut] += o[0]*(t[aut]/2 + 0.012); dep.y += o[1]*(t.y/2 + 0.012);
    var h = new THREE.Raycaster(dep, dir, 0, 1.0).intersectObjects(MOD ? [MOD] : [], true).filter(function(x){ return x.object.isMesh && exclus.indexOf(x.object) < 0; })[0];
    if(h) hits.push(h.point[ax]);
  });
  etats.forEach(function(e){ e[0].visible = e[1]; });
  hits.sort(function(x, y){ return sg*(x - y); });
  var face = hits.length >= 2 ? hits[Math.floor(hits.length/2)] : (sg > 0 ? b.min[ax] : b.max[ax]);
  // le dessin est fait face à -x : rotation pour regarder vers -sg sur l'axe choisi
  var p = c.clone(); p[ax] = face;
  return { p:p, rot:ax === "x" ? (sg > 0 ? 0 : Math.PI) : (sg > 0 ? -Math.PI/2 : Math.PI/2) };
}
function maillesDe(n){ var l = []; if(NOEUD[n]) NOEUD[n].traverse(function(o){ if(o.isMesh) l.push(o); }); return l; }
function sansTexture(o){ return o.isMesh && !o.material.map; }
/* Prises 230 V (pack prise EXT, convertisseur) : la plaque de la conversion est remplacée par une prise française standard */
function prise230(clair){
  var g = new THREE.Group(); g.name = "prise_230v";
  var mp = mat(clair ? 0xecebe7 : 0x2a2a2c, 0.45), mf = mat(clair ? 0xdcdad5 : 0x1f1f21, 0.55);
  var s = new THREE.Shape(), w = 0.084, r = 0.011, x0 = -w/2, y0 = -w/2;
  s.moveTo(x0 + r, y0); s.lineTo(x0 + w - r, y0); s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r); s.lineTo(x0 + w, y0 + w - r);
  s.quadraticCurveTo(x0 + w, y0 + w, x0 + w - r, y0 + w); s.lineTo(x0 + r, y0 + w); s.quadraticCurveTo(x0, y0 + w, x0, y0 + w - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  var pl = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth:0.006, bevelEnabled:true, bevelThickness:0.002, bevelSize:0.002, bevelSegments:3, curveSegments:8 }), mp);
  pl.rotation.y = -Math.PI/2; pl.position.x = -0.002; g.add(pl);                                   // plaque : épaisseur vers -x
  var puits = disque(0.021, 0.002, mf); puits.position.x = -0.0101; g.add(puits);                 // alvéole ronde
  var fond = disque(0.0185, 0.002, mat(clair ? 0xc9c7c1 : 0x161617, 0.6)); fond.position.x = -0.0104; g.add(fond);
  [-0.0095, 0.0095].forEach(function(dz){ var t = disque(0.0026, 0.002, mat(0x050505, 0.9)); t.position.set(-0.0108, -0.0015, dz); g.add(t); });
  var terre = disque(0.0024, 0.007, mat(0xb8b8b8, 0.3, 0.85)); terre.position.set(-0.0135, 0.0105, 0); g.add(terre);   // broche de terre
  g.traverse(function(o){ if(o.isMesh){ o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function prises230(){
  ["opt_prise_ext_230v", "opt_convertisseur"].forEach(function(nom){
    var n = NOEUD[nom]; if(!n) return;
    var mailles = maillesDe(nom), plaques = [];
    mailles.filter(sansTexture).forEach(function(m){
      composantes(m).forEach(function(cp){
        var t = cp.dim.slice().sort(function(x, y){ return x - y; });
        if(t[0] <= 0.025 && t[1] >= 0.065 && t[2] <= 0.1 && t[1] / t[2] > 0.8) plaques.push(cp);
      });
    });
    plaques.forEach(function(pq){
      var b = new THREE.Box3(new THREE.Vector3().fromArray(pq.min), new THREE.Vector3().fromArray(pq.max)), bx = b.clone().expandByScalar(0.004);
      // la plaque et ce qui est dedans (alvéoles, broche) disparaissent
      mailles.filter(sansTexture).forEach(function(m){
        var tris = []; composantes(m).forEach(function(cp){ if(bx.containsBox(new THREE.Box3(new THREE.Vector3().fromArray(cp.min), new THREE.Vector3().fromArray(cp.max)))) tris = tris.concat(cp.tris); });
        if(tris.length) oter(separer(m, tris));
      });
      var f = faceSurface(b, maillesDe(nom)), g = prise230(false);   // 20/11 : prises noires partout
      g.position.copy(f.p); g.rotation.y = f.rot; scene.add(g); g.updateMatrixWorld(true); n.attach(g); RETOUCHES.prises230++;
    });
  });
}
/* Plaque induction : vitrocéramique noire, avec le cercle du foyer */
function plaqueNoire(){
  var verre = new THREE.MeshStandardMaterial({ color:0x09090a, roughness:0.12, metalness:0.0 });
  var trait = new THREE.MeshStandardMaterial({ color:0x77777a, roughness:0.45, polygonOffset:true, polygonOffsetFactor:-2, polygonOffsetUnits:-2 });
  ["plan_plaque", "plan_plaque_evier"].forEach(function(nom){
    var n = NOEUD[nom]; if(!n) return;
    maillesDe(nom).filter(sansTexture).forEach(function(m){
      composantes(m).forEach(function(cp){
        var d = cp.dim; if(d[0] < 0.2 || d[0] > 0.45 || d[2] < 0.2 || d[2] > 0.45 || d[1] < 0.015 || d[1] > 0.07) return;
        var m2 = separer(m, cp.tris); m2.material = verre; RETOUCHES.plaques++;
        var y = cp.max[1] + 0.0004, r = Math.min(d[0], d[2]);
        [[0.30, 0.312], [0.17, 0.176]].forEach(function(k){
          var ring = new THREE.Mesh(new THREE.RingGeometry(r*k[0], r*k[1], 72), trait);
          ring.rotation.x = -Math.PI/2; ring.position.set(cp.ctr[0], y, cp.ctr[2]); scene.add(ring); ring.updateMatrixWorld(true); n.attach(ring);
        });
      });
    });
  });
}
/* Évier bol rond : la cuve facettée de la conversion est remplacée par un bol tourné en inox, avec sa bonde, au même endroit */
function evierBol(){
  var inox = new THREE.MeshStandardMaterial({ color:0xd9dadc, metalness:0.9, roughness:0.3, side:THREE.DoubleSide });
  var grille = new THREE.MeshStandardMaterial({ color:0x2c2d2f, metalness:0.6, roughness:0.5 });
  ["plan_evier", "plan_plaque_evier"].forEach(function(nom){
    var n = NOEUD[nom]; if(!n) return;
    var mailles = maillesDe(nom).filter(sansTexture), tout = [];
    mailles.forEach(function(m){ composantes(m).forEach(function(cp){ tout.push(cp); }); });
    var bol = tout.filter(function(cp){ var d = cp.dim; return d[0] >= 0.18 && d[0] <= 0.45 && d[2] >= 0.18 && d[2] <= 0.45 && d[1] >= 0.07 && d[1] <= 0.25; })
      .sort(function(a, b){ return b.tris.length - a.tris.length; })[0];
    if(!bol) return;
    var R = (bol.dim[0] + bol.dim[2])/4, y0 = bol.max[1], D = bol.dim[1], cx = bol.ctr[0], cz = bol.ctr[2];
    // cuve et bonde d'origine : ce qui est dans l'empreinte du bol, jusqu'à 5 cm sous son fond
    var bonde = null, parMaille = new Map();
    tout.forEach(function(cp){
      var dans = Math.hypot(cp.ctr[0] - cx, cp.ctr[2] - cz) < R && cp.max[1] <= y0 + 0.004 && cp.min[1] >= bol.min[1] - 0.05 && Math.max(cp.dim[0], cp.dim[2]) <= 2*R + 0.01;
      if(!dans) return;
      if(cp !== bol && cp.max[1] < bol.min[1] + 0.04 && (!bonde || cp.tris.length > bonde.tris.length)) bonde = cp;
      parMaille.set(cp.m, (parMaille.get(cp.m) || []).concat(cp.tris));
    });
    parMaille.forEach(function(tris, m){ oter(separer(m, tris)); });
    // bol : demi-ellipsoïde dans la boîte de la cuve d'origine (même encombrement), rebord posé sur le plan de travail
    var yb = y0 - D, pts = [];
    for(var i = 0; i <= 24; i++){ var a = i/24*Math.PI/2; pts.push(new THREE.Vector2(Math.max(0.0005, R*Math.sin(a)), yb + (D - 0.004)*(1 - Math.cos(a)))); }
    pts.push(new THREE.Vector2(R, y0 - 0.002), new THREE.Vector2(R + 0.0015, y0 + 0.0006), new THREE.Vector2(R + 0.012, y0 + 0.0012), new THREE.Vector2(R + 0.0145, y0 - 0.0004));
    var cuve = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), inox); cuve.name = "evier_bol";
    cuve.position.set(cx, 0, cz); cuve.castShadow = false; cuve.receiveShadow = true;
    var g = new THREE.Group(); g.name = "evier_bonde";
    var bx = bonde ? bonde.ctr[0] : cx, bz = bonde ? bonde.ctr[2] : cz;
    var col = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.036, 0.003, 48), inox); col.position.y = yb + 0.0015;
    var fd = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.002, 40), grille); fd.position.y = yb + 0.0026;
    var bouchon = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.010, 0.004, 32), inox); bouchon.position.y = yb + 0.0035;
    g.add(col, fd, bouchon);
    for(var k = 0; k < 8; k++){ var fente = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.001, 0.010), inox), an = k*Math.PI/4; fente.position.set(0.0165*Math.cos(an), yb + 0.0032, 0.0165*Math.sin(an)); fente.rotation.y = -an; g.add(fente); }
    g.position.set(bx, 0, bz);
    [cuve, g].forEach(function(o){ scene.add(o); o.updateMatrixWorld(true); n.attach(o); }); RETOUCHES.eviers++;
  });
}
/* Sol de repli (modèle sans sol dans le fichier : Madel L2) : contour de la caisse, passages de roue déduits */
function solCaisse(K){
  if(!MOD || !K) return;
  var R = K.roue, pts = [[K.x0, K.zg]];
  if(R) pts.push([R.x0, K.zg], [R.x0, K.zg - R.prof], [R.x1, K.zg - R.prof], [R.x1, K.zg]);
  pts.push([K.x1, K.zg], [K.x1, K.zd]);
  if(R) pts.push([R.x1, K.zd], [R.x1, K.zd + R.prof], [R.x0, K.zd + R.prof], [R.x0, K.zd]);
  pts.push([K.x0, K.zd]);
  var sh = new THREE.Shape(pts.map(function(q){ return new THREE.Vector2(q[0], -q[1]); }));
  var g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI/2);            // (x, -z) -> plan horizontal, y = 0
  var uv = g.attributes.uv; for(var i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)/0.254, uv.getY(i)/0.254);
  // la dalle de plancher du fichier (12 mm) affleure à y = 0 : léger décalage de profondeur pour ne pas scintiller avec elle
  var m = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:0.6, polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 }); m.name = "sol_caisse";
  m.userData = { zone:"sol", u:0.254, v:0.254, orig:{ map:null, color:new THREE.Color(0xa3a4a6), r:0.6 } };
  var sol = new THREE.Mesh(g, m); sol.name = "sol_caisse"; sol.receiveShadow = true; MOD.add(sol);
  ZONE_DE.sol_caisse = "sol"; ZM.sol.push(m);
}
/* Chant du plancher Superpan (aggloméré) : bande de 12 mm sous le contour du sol du kit, visible si le plancher est dans le devis */
var CHANT = null;
function chantPlancher(){
  var b = BASE.agglo; if(!MOD) return;
  var sols = []; MOD.traverse(function(o){ if(o.isMesh && ZONE_DE[o.material.name] === "sol" && (haut(o) === "kit" || o.name === "sol_caisse")) sols.push(o); });
  if(!sols.length) return;
  var pos = [], uv = [], E = 0.012, T = b ? b.sx : 0.06;
  sols.forEach(function(m){
    var g = m.geometry, p = g.attributes.position, idx = g.index ? g.index.array : null, nt = (idx ? idx.length : p.count)/3;
    var v = new THREE.Vector3(), cle = new Map(), P = [], aretes = new Map();
    function id(i){ v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); var k = Math.round(v.x*2000) + "," + Math.round(v.z*2000), r = cle.get(k); if(r === undefined){ r = P.length; cle.set(k, r); P.push(v.clone()); } return r; }
    for(var t = 0; t < nt; t++){
      var s = [0, 1, 2].map(function(q){ return id(idx ? idx[3*t + q] : 3*t + q); });
      for(var q = 0; q < 3; q++){ var a = s[q], c = s[(q + 1)%3], k = a < c ? a + "_" + c : c + "_" + a; aretes.set(k, (aretes.get(k) || 0) + 1); }
    }
    aretes.forEach(function(nb, k){
      if(nb !== 1) return;
      var ab = k.split("_"), A = P[+ab[0]], B = P[+ab[1]], L = A.distanceTo(B);
      if(Math.abs(A.y) > 0.01 || Math.abs(B.y) > 0.01 || L < 0.002) return;   // seul le contour du sol posé au plancher
      pos.push(A.x, 0, A.z, B.x, 0, B.z, B.x, -E, B.z, A.x, 0, A.z, B.x, -E, B.z, A.x, -E, A.z);
      uv.push(0, 0, L/T, 0, L/T, -E/T, 0, 0, L/T, -E/T, 0, -E/T);
    });
  });
  if(!pos.length) return;
  var geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
  var mc = new THREE.MeshStandardMaterial({ color:0xffffff, roughness:0.9, side:THREE.DoubleSide, map:b ? b.tex : null, normalMap:b ? b.nrm : null,
    polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-2 });   // certains fichiers (L2) ont déjà une dalle de 12 mm au même endroit
  if(!b) mc.color.set(0x9a8366);
  CHANT = new THREE.Mesh(geo, mc); CHANT.name = "chant_plancher"; CHANT.receiveShadow = true; MOD.add(CHANT);
  CHANT.visible = CH.sol !== "nu_tole";
}
/* Nœuds sans 3D (contrat : "sans3d") : l'option est présentée en photo réelle, la pièce reste masquée */
function sans3d(n){ var L = KIT && KIT.options[n]; return !!(L && L.sans3d); }
/* Cadrage d'une option (contrat _cadrages, calculé par modèle : la face visible de l'option, depuis l'intérieur ou la porte latérale) */
function cadrageDe(noms){ var C = (META && META._cadrages) || {}; for(var i = 0; i < noms.length; i++) if(C[noms[i]]) return C[noms[i]]; return null; }
function vueCadrage(cd){ return { t:cd.t, p:cd.p, d:cd.d, c:cd.c, f:cd.f || 36, fixe:true, lampe:!!cd.lampe }; }

/* ---------- Pièces ajoutées (retour du 29/10) ----------
   Prise allume-cigare et prise USB + voltmètre redessinées pour être reconnaissables ;
   éclairage LED : les spots du fichier de Willy s'allument et éclairent la pièce, plus fort en mode nuit.
   06/11 : le téléviseur n'a plus de 3D (photo réelle, retour de Willy) ; les supports muraux restent visibles s'ils sont cochés. */
var ID_LED = null, NOM_LED = null, LEDS = [], matLed = null;
var LUM = { envJour:1.0, envNuit:0.2, keyJour:3.6, keyNuit:0.5, expoNuit:1.12, ledJour:0.22, ledNuit:1.4, emJour:1.2, emNuit:3.2, ciel:0.88 };
var COUL_JOUR = new THREE.Color(0xffecd8), COUL_NUIT = new THREE.Color(0x8fa6ff);
function mat(c, r, m){ return new THREE.MeshStandardMaterial({ color:c, roughness:r == null ? 0.5 : r, metalness:m || 0 }); }
function boiteMonde(o){ var v = o.visible; o.visible = true; var b = new THREE.Box3().expandByObject(o); o.visible = v; return b; }
function remplacer(nom, objet){
  var n = NOEUD[nom]; if(!n) return;
  n.traverse(function(m){ if(m.isMesh) m.visible = false; });
  scene.add(objet); objet.updateMatrixWorld(true); n.attach(objet);
}
function disque(r, ep, m){ var g = new THREE.CylinderGeometry(r, r, ep, 40); g.rotateZ(Math.PI/2); return new THREE.Mesh(g, m); }   // axe le long de x
/* face du meuble qui porte la prise ; renvoie { point, rotation }.
   06/11 : la prise est noyée dans un panneau. On cherche ce panneau autour de son centre (±x, ±z) ; la face avant est
   celle où la prise dépasse le moins (la collerette), l'arrière (le corps) dépassant dans le meuble.
   (v7 : axe le plus mince, ce qui envoyait la prise allume-cigare sur la mauvaise face.) */
function faceDevant(n, b){
  var c = b.getCenter(new THREE.Vector3()), ex = [];
  ["opt_allume_cigare", "opt_prise_usb_voltmetre"].forEach(function(k){ if(NOEUD[k]) NOEUD[k].traverse(function(o){ ex.push(o); }); });
  function tir(dir){ return new THREE.Raycaster(c, dir, 0, 0.03).intersectObjects(MOD ? [MOD] : [], true).filter(function(h){ return h.object.isMesh && ex.indexOf(h.object) < 0; }); }
  var choix = null;
  ["x", "z"].forEach(function(ax){
    var faces = [];
    [1, -1].forEach(function(sg){ var d = new THREE.Vector3(); d[ax] = sg; tir(d).forEach(function(h){ faces.push(h.point[ax]); }); });
    if(!faces.length) return;
    var f1 = Math.min.apply(null, faces), f2 = Math.max.apply(null, faces), proche = Math.min.apply(null, faces.map(function(f){ return Math.abs(f - c[ax]); }));
    if(!choix || proche < choix.proche) choix = { ax:ax, f1:f1, f2:f2, proche:proche };
  });
  if(choix){
    var ax = choix.ax, bas = choix.f1 - b.min[ax], haut = b.max[ax] - choix.f2, avant = bas <= haut ? -1 : 1;
    var p = c.clone(); p[ax] = avant < 0 ? choix.f1 : choix.f2;
    var rot = ax === "x" ? (avant < 0 ? 0 : Math.PI) : (avant > 0 ? Math.PI/2 : -Math.PI/2);
    return { p:p, rot:rot };
  }
  // repli (v7) : axe le plus mince, côté centre du van
  var t = b.getSize(new THREE.Vector3()), axe = t.x <= t.z ? "x" : "z", centre = new THREE.Vector3().fromArray(CENTRE);
  var sg = (c[axe] > centre[axe]) ? 1 : -1, dir2 = new THREE.Vector3(); dir2[axe] = sg;
  var depart = c.clone(); depart[axe] -= sg*0.6;
  var h2 = new THREE.Raycaster(depart, dir2, 0, 1.2).intersectObjects(MOD ? [MOD] : [], true).filter(function(h){ return h.object.isMesh && ex.indexOf(h.object) < 0; });
  var p2 = c.clone(); if(h2.length) p2[axe] = h2[0].point[axe];
  return { p:p2, rot:axe === "x" ? (sg > 0 ? 0 : Math.PI) : (sg > 0 ? -Math.PI/2 : Math.PI/2) };
}
function prisesLisibles(){
  // allume-cigare : collerette noire, bague métal, fond noir, clapet ouvert
  var a = NOEUD.opt_allume_cigare;
  if(a){
    var f = faceDevant(a, boiteMonde(a)), g = new THREE.Group(); g.name = "prise_12v";
    var col = disque(0.019, 0.006, mat(0x161616, 0.55)); col.position.x = -0.003;
    var bague = disque(0.0128, 0.006, mat(0xb9b9b9, 0.3, 0.85)); bague.position.x = -0.0045;
    var fond = disque(0.0105, 0.006, mat(0x060606, 0.9)); fond.position.x = -0.0052;
    var clapet = disque(0.0165, 0.004, mat(0x1d1d1d, 0.6)); clapet.position.set(-0.012, 0.024, 0); clapet.rotation.z = -1.1;
    var croix = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.006, 0.0015), mat(0xd23a2a, 0.5)); croix.position.set(-0.0215, 0.026, 0);
    g.add(col, bague, fond, clapet, croix); g.position.copy(f.p); g.rotation.y = f.rot; remplacer("opt_allume_cigare", g);
  }
  // prise USB + voltmètre : collerette ronde, afficheur « 12.8 V » et deux ports USB
  var u = NOEUD.opt_prise_usb_voltmetre;
  if(u){
    var fu = faceDevant(u, boiteMonde(u)), gu = new THREE.Group(); gu.name = "prise_usb";
    gu.add((function(){ var d = disque(0.019, 0.006, mat(0x161616, 0.55)); d.position.x = -0.003; return d; })());
    var cv2 = document.createElement("canvas"); cv2.width = 128; cv2.height = 64;
    var x2 = cv2.getContext("2d"); x2.fillStyle = "#03080c"; x2.fillRect(0, 0, 128, 64);
    x2.fillStyle = "#5fd0ff"; x2.font = "bold 44px monospace"; x2.textAlign = "center"; x2.textBaseline = "middle"; x2.fillText("12.8", 64, 34);
    var tx = new THREE.CanvasTexture(cv2); tx.colorSpace = THREE.SRGBColorSpace;
    var ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.018, 0.009), new THREE.MeshStandardMaterial({ map:tx, emissiveMap:tx, emissive:0xffffff, emissiveIntensity:0.9, roughness:0.3 }));
    ecran.rotation.y = -Math.PI/2; ecran.position.set(-0.0062, 0.0075, 0); gu.add(ecran);
    [-0.0065, 0.0065].forEach(function(dz){
      var port = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.0045, 0.0105), mat(0x050505, 0.9)); port.position.set(-0.0058, -0.0065, dz);
      var langue = new THREE.Mesh(new THREE.BoxGeometry(0.0022, 0.0015, 0.008), mat(0x2b6cd6, 0.5)); langue.position.set(-0.0062, -0.0058, dz);
      gu.add(port, langue);
    });
    gu.position.copy(fu.p); gu.rotation.y = fu.rot; remplacer("opt_prise_usb_voltmetre", gu);
  }
}
function eclairageLed(){
  var n = NOEUD.opt_eclairage_led; if(!n) return;
  // les spots du fichier de Willy : une matière propre (la matière grise est partagée par d'autres pièces), qui s'allume
  matLed = new THREE.MeshStandardMaterial({ color:0xf3efe6, roughness:0.35, emissive:0xffc27a, emissiveIntensity:0 });
  var pts = [], spots = n.getObjectByName("led_spots");
  if(spots){
    spots.traverse(function(m){
      if(!m.isMesh) return; m.castShadow = false; m.material = matLed;
      var p = m.geometry.attributes.position, v = new THREE.Vector3();
      for(var i = 0; i < p.count; i += Math.max(1, Math.floor(p.count/400))){ v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); pts.push(v.clone()); }
    });
  } else {
    // ancien découpage : seuls les spots en hauteur s'allument, l'interrupteur garde sa matière
    var matInter = new THREE.MeshStandardMaterial({ color:0xd9d6cf, roughness:0.5 }), HAUT = 0.95;
    n.traverse(function(m){
      if(!m.isMesh) return; m.castShadow = false;
      var g = m.geometry, p = g.attributes.position, v = new THREE.Vector3(), idx = g.index ? g.index.array : null;
      var nt = (idx ? idx.length : p.count)/3, hauts = [], bas = [];
      for(var t = 0; t < nt; t++){
        var y = 0, ids = [];
        for(var k = 0; k < 3; k++){ var i = idx ? idx[3*t + k] : 3*t + k; ids.push(i); v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld); y += v.y/3; }
        v.fromBufferAttribute(p, ids[0]).applyMatrix4(m.matrixWorld);
        (y > HAUT ? hauts : bas).push(ids[0], ids[1], ids[2]);
        if(y > HAUT) pts.push(v.clone());
      }
      g.setIndex(hauts.concat(bas)); g.clearGroups(); g.addGroup(0, hauts.length, 0); g.addGroup(hauts.length, bas.length, 1);
      m.material = [matLed, matInter];
    });
  }
  // regroupe les sommets en spots (cases de 12 cm), garde les plus fournis
  var cases = {};
  pts.forEach(function(v){ var k = [Math.round(v.x/0.12), Math.round(v.y/0.12), Math.round(v.z/0.12)].join(","); (cases[k] = cases[k] || []).push(v); });
  var liste = Object.keys(cases).map(function(k){ var l = cases[k], c = new THREE.Vector3(); l.forEach(function(v){ c.add(v); }); return { c:c.multiplyScalar(1/l.length), n:l.length }; })
    .sort(function(a, b){ return b.n - a.n; });
  var gardes = [];
  liste.forEach(function(sp){ if(gardes.length < 4 && gardes.every(function(g){ return g.c.distanceTo(sp.c) > 0.35; })) gardes.push(sp); });
  var centre = new THREE.Vector3(CENTRE[0], 0.6, CENTRE[2]);
  gardes.forEach(function(sp){
    var l = new THREE.PointLight(0xffd3a3, 0, 0, 2);
    l.position.copy(sp.c).lerp(centre, 0.06);   // juste devant le spot, côté pièce
    l.castShadow = false; scene.add(l); LEDS.push(l);
  });
  // la lumière ne s'ajoute pas au chargement : intensité nulle, mêmes programmes de rendu (pas de recompilation)
  while(LEDS.length < 4){ var l0 = new THREE.PointLight(0xffd3a3, 0, 0, 2); l0.position.set(CENTRE[0], 1.2, CENTRE[2]); scene.add(l0); LEDS.push(l0); }
}
/* Interrupteurs noirs (réunion du 20/11) : plaques d'interrupteur des packs (éclairage, douchette, prise extérieure, convertisseur) */
var NOIR_PLASTIQUE = null;
function interrupteursNoirs(){
  NOIR_PLASTIQUE = NOIR_PLASTIQUE || new THREE.MeshStandardMaterial({ color:0x1c1c1e, roughness:0.45 });
  var n = 0, led = NOEUD.opt_eclairage_led && NOEUD.opt_eclairage_led.getObjectByName("led_autres");
  if(led) led.traverse(function(m){ if(m.isMesh){ m.material = NOIR_PLASTIQUE; n++; } });
  ["opt_douchette", "opt_prise_ext_230v", "opt_convertisseur", "opt_eclairage_led"].forEach(function(nom){
    if(!NOEUD[nom]) return;
    maillesDe(nom).filter(sansTexture).forEach(function(m){
      if(Array.isArray(m.material) || m.material === NOIR_PLASTIQUE || m.material === matLed) return;
      var tris = [];
      composantes(m).forEach(function(cp){
        var t = cp.dim.slice().sort(function(x, y){ return x - y; });
        if(t[0] >= 0.006 && t[0] <= 0.03 && t[1] >= 0.055 && t[1] <= 0.10 && t[2] >= 0.065 && t[2] <= 0.11) tris = tris.concat(cp.tris);
      });
      if(tris.length){ separer(m, tris).material = NOIR_PLASTIQUE; n++; }
    });
  });
  RETOUCHES.interrupteurs = n;
  RETOUCHES.noirs = [];
  ["opt_douchette", "opt_prise_ext_230v", "opt_convertisseur", "opt_eclairage_led"].forEach(function(nom){ if(NOEUD[nom]) NOEUD[nom].traverse(function(m){ if(m.isMesh && m.material === NOIR_PLASTIQUE){ var b = new THREE.Box3().setFromObject(m), t = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()); RETOUCHES.noirs.push(nom + " " + [c.x, c.y, c.z].map(function(x){ return x.toFixed(2); }).join(",") + " / " + [t.x, t.y, t.z].map(function(x){ return x.toFixed(3); }).join("×")); } }); });
}
/* ==========================================================================
   Options ajoutées à la 3D le 25/11 (test demandé par Thomas, à valider par Willy : emplacements et tailles)
   1. pièces de Willy reprises d'un autre kit (modeles/pieces.json : géométrie extraite des GLB, en coordonnées monde) ;
   2. formes simples (toilette sèche, grilles, store, panneau solaire, aérateur, rideaux, marchepied, téléviseur) ;
      le chauffage, d'abord ajouté, est retiré le 25/11 (Willy) : il se présente en photo ;
   3. options que Willy avait dessinées mais qui n'étaient pas reliées (miroir rond, téléviseur, water pack).
   Chaque ajout devient un nœud du contrat (KIT.options) : il s'affiche quand l'option est cochée, comme les autres.
   ========================================================================== */
/* grille d'aération ronde à lamelles, tournée vers +z : collerette de rayon rf, ouverture de rayon ro */
function grilleRonde(rf, ro, couleur){
  var g = new THREE.Group(), m = matA(couleur, 0.55), fond = matA(0x0b0b0b, 0.9);
  var col = new THREE.Mesh(new THREE.RingGeometry(ro, rf, 40), m); col.position.z = 0.003; g.add(col);
  var bord = new THREE.Mesh(new THREE.CylinderGeometry(rf, rf, 0.003, 40, 1, true), m); bord.rotation.x = Math.PI/2; bord.position.z = 0.0015; g.add(bord);
  var trou = new THREE.Mesh(new THREE.CircleGeometry(ro, 32), fond); trou.position.z = 0.0005; g.add(trou);
  var n = 6, pas = 2*ro/(n + 1);
  for(var i = 1; i <= n; i++){
    var y = -ro + i*pas, l = 2*Math.sqrt(Math.max(0, ro*ro - y*y));
    var la = boiteM(l, pas*0.5, 0.003, m); la.position.set(0, y, 0.002); la.rotation.x = -0.5; g.add(la);
  }
  return g;
}
var PX = null, PX_PRET = null, FONDUS = [];
function chargerPiecesExt(){
  if(!PX_PRET) PX_PRET = charger("modeles/pieces.json").then(function(r){ return r.json(); }).then(function(j){ PX = j; return j; }).catch(function(){ PX = {}; return {}; });
  return PX_PRET;
}
function b64(s, T){ var bin = atob(s), u = new Uint8Array(bin.length); for(var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); }
function pieceExt(cle, mats){
  var d = PX && PX[cle]; if(!d) return null;
  var mn = d.min, sp = [d.max[0] - mn[0], d.max[1] - mn[1], d.max[2] - mn[2]], g0 = new THREE.Group();
  d.meshes.forEach(function(e){
    var p = b64(e.p, Uint16Array), n = b64(e.n, Int8Array), I = b64(e.i, e.i32 ? Uint32Array : Uint16Array), i;
    var pos = new Float32Array(p.length); for(i = 0; i < p.length; i++){ var k = i % 3; pos[i] = mn[k] + p[i]/65535*sp[k]; }
    var nor = new Float32Array(n.length); for(i = 0; i < n.length; i++) nor[i] = n[i]/127;
    var g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if(e.u){ var u = b64(e.u, Uint16Array), uv = new Float32Array(u.length); for(i = 0; i < u.length; i++){ var c = i % 2; uv[i] = e.uo[c] + u[i]/65535*e.us[c]; } g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); }
    g.setIndex(new THREE.BufferAttribute(I, 1));
    var mat = mats[e.mat];
    if(!mat){ mat = new THREE.MeshStandardMaterial({ color:new THREE.Color(e.col[0], e.col[1], e.col[2]), roughness:e.r, metalness:e.me }); mat.name = e.mat; mats[e.mat] = mat; }
    g0.add(new THREE.Mesh(g, mat));
  });
  return g0;
}
/* pose un objet dessiné en coordonnées monde : rotation autour de Y, centre (cx, cz) et dessous à y0 */
function poserA(obj, rot, cx, y0, cz){
  obj.updateMatrixWorld(true);
  var b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), w = new THREE.Group();
  obj.position.set(-c.x, -b.min.y, -c.z); w.add(obj); w.rotation.y = rot || 0; w.position.set(cx, y0, cz); return w;
}
function decaler(obj, d){ var w = new THREE.Group(); obj.position.set(d[0], d[1], d[2]); w.add(obj); return w; }
function matA(c, r, m, o){ var x = new THREE.MeshStandardMaterial({ color:c, roughness:r == null ? 0.7 : r, metalness:m || 0 }); if(o) Object.keys(o).forEach(function(k){ x[k] = o[k]; }); return x; }
function boiteM(w, h, p, mat){ return new THREE.Mesh(new THREE.BoxGeometry(w, h, p), mat); }
function arrondi(w, h, p, r, mat){
  var s = new THREE.Shape(), x = -w/2, y = -h/2; r = Math.min(r, w/2, h/2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  var g = new THREE.ExtrudeGeometry(s, { depth:p, bevelEnabled:false, curveSegments:6 }); g.translate(0, 0, -p/2);
  return new THREE.Mesh(g, mat);
}
/* rayon sur les meubles du kit (hors pièces d'options) : point et normale de la première face touchée */
function ancre(modele, o, d, exclus){
  var liste = [];
  modele.traverse(function(m){ if(!m.isMesh) return; var p = m, ok = true; while(p && p !== modele){ if(exclus[p.name]){ ok = false; break; } p = p.parent; } if(ok) liste.push(m); });
  var rc = new THREE.Raycaster(new THREE.Vector3().fromArray(o), new THREE.Vector3().fromArray(d).normalize(), 0, 2.5);
  var h = rc.intersectObjects(liste, false)[0]; if(!h) return null;
  var n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3().fromArray(d).negate();
  if(n.dot(rc.ray.direction) > 0) n.negate();
  return { p:h.point, n:n };
}
/* objet plat posé contre une face : son axe +Z suit la normale */
function contre(obj, a, ecart){
  var w = new THREE.Group(); w.add(obj);
  w.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), a.n);
  w.position.copy(a.p).addScaledVector(a.n, ecart || 0); return w;
}
function retraitCaisse(K, y){
  var HC = K.hc || (K.type === "vw" ? 1.30 : 1.387);
  var P = K.type === "vw" ? [[0,0],[0.82,0],[0.98,0.03],[1.12,0.08],[1.22,0.13],[HC,0.20]] : [[0,0],[1.00,0],[1.12,0.012],[1.22,0.035],[1.30,0.07],[1.35,0.11],[1.375,0.16],[HC,0.21]];
  for(var i = 1; i < P.length; i++) if(y <= P[i][0]){ var a = P[i-1], b = P[i]; return a[1] + (b[1]-a[1])*(y-a[0])/(b[0]-a[0]); }
  return P[P.length-1][1];
}
function texSolaire(){
  var c = document.createElement("canvas"); c.width = 256; c.height = 128; var x = c.getContext("2d");
  x.fillStyle = "#1a1f2b"; x.fillRect(0, 0, 256, 128);
  for(var i = 0; i < 8; i++) for(var j = 0; j < 4; j++){ x.fillStyle = (i + j) % 2 ? "#232c3d" : "#202939"; x.fillRect(4 + i*31, 4 + j*30, 28, 27); }
  x.strokeStyle = "rgba(190,200,215,.35)"; x.lineWidth = 1;
  for(i = 0; i < 8; i++) for(j = 0; j < 4; j++){ x.beginPath(); x.moveTo(4 + i*31 + 14, 4 + j*30); x.lineTo(4 + i*31 + 14, 31 + j*30); x.stroke(); }
  var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t;
}
function ajouts25(modele, id){
  FONDUS = [];
  var K = META._caisse, O = KIT.options, base = id.replace(/_triply$/, ""), vw = K.type === "vw";
  var travel = /^travel/.test(base), madel = /^madel/.test(base), mado = /^mado/.test(base);
  var HC = K.hc || (vw ? 1.30 : 1.387), ZC = (K.zg + K.zd)/2;
  // 3. options dessinées par Willy mais non reliées (photo seule jusqu'ici)
  ["opt_tv", "opt_water_pack", "opt_water_pack_40"].forEach(function(n){ if(O[n] && O[n].sans3d){ O[n].sans3dAvant = O[n].sans3d; delete O[n].sans3d; } });
  if(O.opt_miroir_rond && !O.opt_miroir_rond.option) O.opt_miroir_rond.option = "Miroir rond 30 cm";
  var exclus = {}; Object.keys(O).forEach(function(n){ exclus[n] = 1; });
  var mats = {}; modele.traverse(function(o){ if(o.isMesh && o.material.name && !mats[o.material.name]) mats[o.material.name] = o.material; });
  var inv = new THREE.Matrix4().copy(modele.matrixWorld).invert();
  function ajouter(n, obj, option, aussi, ombre){
    if(!obj || O[n]) return null;
    obj.name = n; obj.applyMatrix4(inv); modele.add(obj); obj.updateMatrixWorld(true);
    obj.traverse(function(m){ if(m.isMesh){ m.castShadow = ombre !== false; m.receiveShadow = true; } });
    var b = new THREE.Box3().setFromObject(obj);
    O[n] = { option:option, aussi:aussi, statut:"ajout du 25/11 (Claude), à valider par Willy", bbox:[b.min.toArray(), b.max.toArray()] };
    exclus[n] = 1;
    return obj;
  }
  function bb(n){ var e = O[n]; return e && e.bbox ? boiteJSON(e.bbox) : null; }
  function cadrer(n, v){ META._cadrages = META._cadrages || {}; META._cadrages[n] = v; }
  var frigo = bb("opt_frigo_waeco"), bat = bb("opt_batterie");

  /* ---- 1. Pièces de Willy reprises d'un autre kit ---- */
  // WC chimique (Travel L2) : sous le frigo de la colonne (Travel L1, Madel) ; debout dans l'allée (Mado, Combi)
  var wcC = null, wcRot = 0;   // centre au sol du WC, repris par la toilette sèche
  if(!O.opt_wc_chimique){
    if((travel || madel) && frigo){ var dx = frigo.min.x - 2.4319, dz = frigo.max.z + 0.3106; ajouter("ajout_wc_chimique", decaler(pieceExt("travel_l2/opt_wc_chimique", mats), [dx, 0, dz]), "WC Chimique"); wcC = [2.621 + dx, -0.555 + dz]; }
    else if(mado){ wcC = [K.x1 - 0.32, -1.225]; wcRot = Math.PI/2; }
    else if(vw){ wcC = [0.78, -0.93]; }
    if(!wcC) wcC = null;
    if((mado || vw) && wcC) ajouter("ajout_wc_chimique", poserA(pieceExt("travel_l2/opt_wc_chimique", mats), wcRot, wcC[0], 0, wcC[1]), "WC Chimique");
  } else { var bw = bb("opt_wc_chimique"); if(bw){ var cw = bw.getCenter(new THREE.Vector3()); wcC = [cw.x, cw.z]; } }
  // tablette console frigo (Travel) : sur la colonne du Madel
  if(madel && frigo && !O.opt_tablette_console_frigo) ajouter("ajout_tablette_console_frigo", decaler(pieceExt("travel_l1/opt_tablette_console_frigo", mats), [frigo.min.x - 2.0249 + (/_l2$/.test(base) ? 0 : 0), 0, frigo.max.z + 0.3116]), "Tablette console frigo");
  // grand support élastique de crédence (Madel L2) : sur la crédence du Travel L2
  if(base === "travel_l2" && !modele.getObjectByName("opt_grand_support_elastique")){
    delete O.opt_grand_support_elastique;
    ajouter("ajout_grand_support_elastique", decaler(pieceExt("madel_l2/opt_grand_support_elastique", mats), [0.001, 0, 0]), "Grand support élastique (crédence)");
  }
  // Combi : batterie, convertisseur (pièces du Travel), prise extérieure 230 V
  if(vw){
    if(!O.opt_batterie){ var dzb = (K.zg - 0.033) + 0.209; ajouter("ajout_batterie", decaler(pieceExt("travel_l1/opt_batterie", mats), [1.12 - 0.774, 0.003, dzb]), "Batterie Lithium 100Ah BT", ["Pack Lithium 100Ah BT"]); bat = bb("ajout_batterie"); }
    if(!O.opt_convertisseur) ajouter("ajout_convertisseur", decaler(pieceExt("travel_l1/opt_convertisseur", mats), [0.26 - 1.366, 0, -1.19 + 1.457]), "Pack Convertisseur 12v→220v");
    if(!O.opt_prise_ext_230v){
      var gp = new THREE.Group(), mb = matA(0xf1f0ec, 0.5), mn = matA(0x1c1c1c, 0.6);
      var pl = arrondi(0.08, 0.08, 0.012, 0.012, mb); gp.add(pl);
      var tr = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.006, 20), mn); tr.rotation.x = Math.PI/2; tr.position.z = 0.008; gp.add(tr);
      var ai = ancre(modele, [0.30, 0.55, -0.95], [0, 0, -1], exclus);
      var pi = ai ? contre(gp, ai, 0.006) : (function(){ gp.position.set(0.30, 0.55, -1.185); return gp; })();
      var ge = new THREE.Group(), ext = arrondi(0.09, 0.11, 0.02, 0.015, matA(0x6e6e6e, 0.5)); ge.add(ext);
      ge.position.set(0.40, 0.42, K.zd - 0.012); ge.rotation.y = Math.PI;
      var tout = new THREE.Group(); tout.add(pi, ge);
      ajouter("ajout_prise_ext_230v", tout, "Pack Prise EXT 230V");
    }
  }
  // coffret électrique (Mado, Combi) : coffret gris posé sur la batterie, comme sur le Travel
  if(bat && !O.opt_coffret){
    var gq = new THREE.Group(), caq = boiteM(0.42, 0.20, 0.22, matA(0x8c8f93, 0.55, 0.1)); caq.position.y = 0.10; gq.add(caq);
    var fa = boiteM(0.30, 0.09, 0.004, matA(0x1b1b1b, 0.6)); fa.position.set(0, 0.12, 0.111); gq.add(fa);
    for(var ib = 0; ib < 6; ib++){ var dj = boiteM(0.018, 0.045, 0.012, matA(0xe8e8e8, 0.5)); dj.position.set(-0.12 + ib*0.045, 0.12, 0.116); gq.add(dj); }
    gq.position.set((bat.min.x + bat.max.x)/2, bat.max.y + 0.002, bat.max.z - 0.115);
    ajouter("ajout_coffret", gq, "Coffret électrique");
  }
  // chargeur de batterie : boîtier posé à côté de la batterie
  if(bat){
    var gc = new THREE.Group(), cc = boiteM(0.19, 0.065, 0.13, matA(0x2b2d30, 0.55)); cc.position.y = 0.0325; gc.add(cc);
    var ec = boiteM(0.05, 0.012, 0.004, matA(0x18a84a, 0.4, 0, { emissive:new THREE.Color(0x0c5a26), emissiveIntensity:0.6 })); ec.position.set(-0.05, 0.05, 0.067); gc.add(ec);
    gc.position.set(bat.max.x + 0.13, Math.max(0, bat.min.y), bat.max.z - 0.07);
    ajouter("ajout_chargeur", gc, "Chargeur de batterie");
  }

  /* ---- 2. Formes simples ---- */
  // toilette sèche Boxio : caisson en bouleau, même place que le WC chimique (l'un ou l'autre)
  if(wcC){
    var gx = new THREE.Group(), mbx = matA(0xd8c29c, 0.75), mlid = matA(0xcdb48a, 0.7);
    var caisse = boiteM(0.40, 0.40, 0.42, mbx); caisse.position.y = 0.20; gx.add(caisse);
    var cou = boiteM(0.40, 0.02, 0.42, mlid); cou.position.y = 0.41; gx.add(cou);
    var lu = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 8, 32), matA(0x8a7a5e, 0.6)); lu.rotation.x = Math.PI/2; lu.position.y = 0.421; gx.add(lu);
    var poi = boiteM(0.012, 0.03, 0.12, matA(0x6b5a40, 0.6)); poi.position.set(0.18, 0.30, 0); gx.add(poi);
    gx.rotation.y = wcRot; gx.position.set(wcC[0], 0, wcC[1]);
    if(ajouter("ajout_boxio", gx, "Toilette sèche BOXIO")){
      KIT.exclusifs = (KIT.exclusifs || []).concat([{ a:null, b:O.opt_wc_chimique && !O.ajout_wc_chimique ? "opt_wc_chimique" : "ajout_wc_chimique", c:"ajout_boxio" }]);
    }
  }
  // réchaud gaz portable (pièce du Travel) : sur le plan de travail du Mado
  if(mado && !O.opt_rechaud_gaz) ajouter("ajout_rechaud_gaz", poserA(pieceExt("travel_l1/opt_rechaud_gaz", mats), Math.PI/2, 0.36, 0.686, -0.42), "Réchaud gaz portable seul");
  // chauffage stationnaire : retiré de la 3D le 25/11 (Willy : l'emplacement change selon le véhicule) ; l'option se présente en photo
  // grilles d'aération 74 mm (photos et réponse de Willy du 25/11) : deux grilles rondes à lamelles sur la même porte,
  // la porte arrière gauche, en bas côté charnières : une dehors (noire) et une en face dans l'habillage de la porte (blanche).
  // Avec le champignon du toit et sa grille au plafond, ce sont les « Aérations stationnaire ×4 » du montage atelier.
  (function(){
    var gg = new THREE.Group(), X1 = K.x1 + 0.012, zg = K.zg - 0.24;
    var ext = grilleRonde(0.047, 0.035, 0x1c1c1c); ext.rotation.y = Math.PI/2; ext.position.set(X1 + 0.002, 0.16, zg); gg.add(ext);
    var int = grilleRonde(0.047, 0.035, 0xeeeeea); int.rotation.y = -Math.PI/2; int.position.set(X1 - 0.002, 0.16, zg); gg.add(int);
    if(ajouter("ajout_grilles_aeration", gg, "Grilles aération 74mm", ["Aérations stationnaire ×4"], false)){
      // dehors, la grille reste lisible quand les portes s'effacent ; dedans, elle s'efface avec elles
      FONDUS.push({ o:ext, pan:"arriere", min:0.7 }); FONDUS.push({ o:int, pan:"arriere" });
      cadrer("ajout_grilles_aeration", { t:Math.PI/2 - 0.35, p:1.22, d:1.8, c:[X1, 0.3, zg - 0.15], f:36 });
    }
  })();
  // store latéral Fiamma F45s : coffre le long du haut de la paroi droite, à l'extérieur
  (function(){
    var L = Math.min(2.6, K.x1 - K.x0 - 0.20), y = HC - 0.07, z = K.zd + retraitCaisse(K, y) - 0.05;
    var s = new THREE.Shape(); s.moveTo(-0.045, -0.055); s.lineTo(0.03, -0.055); s.quadraticCurveTo(0.05, -0.055, 0.05, -0.02); s.lineTo(0.045, 0.045); s.quadraticCurveTo(0.04, 0.06, 0.02, 0.06); s.lineTo(-0.045, 0.06); s.lineTo(-0.045, -0.055);
    var g = new THREE.ExtrudeGeometry(s, { depth:L, bevelEnabled:false, curveSegments:8 }); g.rotateY(Math.PI/2); g.translate(-L/2, 0, 0);
    var st = new THREE.Group(), co = new THREE.Mesh(g, matA(0xe9e8e4, 0.35, 0.2)); st.add(co);
    [-L/2 + 0.02, L/2 - 0.03].forEach(function(xx){ var e = boiteM(0.012, 0.11, 0.10, matA(0x9a9a98, 0.4, 0.4)); e.position.set(xx, 0, 0); st.add(e); });
    st.rotation.y = Math.PI; st.position.set((K.x0 + K.x1)/2 + 0.05, y, z);
    ajouter("ajout_store", st, "Store latéral Fiamma F45s");
  })();
  // panneau solaire souple 210 W et aérateur de toit : sur le toit ; en vue de dessus, le toit s'efface et eux deviennent translucides
  (function(){
    var ps = new THREE.Group(), w = 1.45, p = 0.68, map = texSolaire();
    var dalle = boiteM(w, 0.004, p, new THREE.MeshStandardMaterial({ map:map, roughness:0.25, metalness:0.15 })); ps.add(dalle);
    var bord = boiteM(w + 0.02, 0.002, p + 0.02, matA(0xdedede, 0.6)); bord.position.y = -0.002; ps.add(bord);
    ps.position.set(K.x1 - 0.90, HC + 0.016, ZC);
    if(ajouter("ajout_solaire", ps, "Pack Solaire souple 210W", undefined, false)) FONDUS.push({ o:ps, pan:"toit", min:0.22 });
    // aérateur de toit inox (photos de Willy du 25/11) : champignon chromé sur le toit, juste derrière la cabine,
    // et sa grille ronde blanche au plafond ; compté dans les « Aérations stationnaire ×4 » du montage atelier
    var ae = new THREE.Group(), xa = K.x0 + 0.36, yt = HC + 0.012;
    var prof = [[0.0005, 0.050], [0.03, 0.049], [0.052, 0.046], [0.064, 0.041], [0.068, 0.034], [0.068, 0.026], [0.063, 0.022], [0.055, 0.021],
                [0.054, 0.011], [0.060, 0.009], [0.063, 0.006], [0.0005, 0.006]].map(function(q){ return new THREE.Vector2(q[0], q[1]); });
    var chrome = new THREE.MeshStandardMaterial({ color:0xdedede, metalness:1, roughness:0.12 });
    var champ = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), chrome); ae.add(champ);
    var joint = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.071, 0.006, 40), matA(0x111111, 0.7)); joint.position.y = 0.003; ae.add(joint);
    ae.position.set(xa, yt, ZC);
    var gp = grilleRonde(0.072, 0.056, 0xf2f2ef); gp.rotation.x = Math.PI/2; gp.position.set(xa, yt - 0.003, ZC);
    var aer = new THREE.Group(); aer.add(ae, gp);
    if(ajouter("ajout_aerateur_toit", aer, "Aérateur de toit inox", ["Aérations stationnaire ×4"], false)){
      // vu d'au-dessus, le toit s'efface : le champignon reste presque opaque, la grille du plafond s'efface avec le toit
      FONDUS.push({ o:ae, pan:"toit", min:0.85 }); FONDUS.push({ o:gp, pan:"toit" });
      cadrer("ajout_aerateur_toit", { t:0.75, p:0.95, d:1.8, c:[xa + 0.12, HC - 0.02, ZC], f:36 });
    }
  })();
  // rideaux isolants derrière les sièges avant et rail de fixation (s'effacent avec la paroi de la cabine)
  (function(){
    var zg = K.zg - 0.05, zd = K.zd + 0.05, h = HC - 0.14, n = 64, pos = [], idx = [];
    for(var i = 0; i <= n; i++){ var t = i/n, z = zd + (zg - zd)*t, x = 0.012*Math.sin(t*Math.PI*2*15); pos.push(x, 0.04, z, x, 0.04 + h, z); if(i){ var a = 2*(i-1); idx.push(a, a+2, a+1, a+1, a+2, a+3); } }
    var g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    var mr = matA(0x45474a, 0.95, 0, { side:THREE.DoubleSide });
    var ri = new THREE.Group(); ri.add(new THREE.Mesh(g, mr)); ri.position.set(K.x0 + 0.04, 0, 0);
    if(ajouter("ajout_rideaux", ri, "Kit rideaux isolants (accessoire)", ["Kit rideaux isolants"], false)) FONDUS.push({ o:ri, pan:"cabine" });
    var rail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, (zg - zd) + 0.04, 12), matA(0x3a3a3a, 0.4, 0.5)); rail.rotation.x = Math.PI/2;
    var gr = new THREE.Group(); gr.add(rail); gr.position.set(K.x0 + 0.04, 0.04 + h + 0.012, (zg + zd)/2);
    if(ajouter("ajout_rail_rideaux", gr, "Kit fixation rideaux", ["Kit fixation rideaux (accessoire)", "Kit rideaux isolants (accessoire)", "Kit rideaux isolants"], false)) FONDUS.push({ o:gr, pan:"cabine" });
  })();
  // marchepied latéral : marche noire sous la porte latérale
  (function(){
    var M_ = K.marche || { x0:K.x0 + 0.23, x1:K.x0 + 0.93 }, l = M_.x1 - M_.x0, gm = new THREE.Group();
    var pl = boiteM(l, 0.02, 0.17, matA(0x1d1d1d, 0.7, 0.3)); gm.add(pl);
    for(var i = -3; i <= 3; i++){ var nv = boiteM(l - 0.04, 0.006, 0.008, matA(0x3a3a3a, 0.5, 0.4)); nv.position.set(0, 0.012, i*0.022); gm.add(nv); }
    gm.position.set((M_.x0 + M_.x1)/2, -0.17, K.zd - 0.09);
    ajouter("ajout_marchepied", gm, "Marchepied latéral", ["Marchepied latéral (accessoire)"]);
  })();
  // téléviseur : écran au mur, au-dessus du couchage (Mado, Combi ; Travel et Madel ont celui de Willy)
  if(!O.opt_tv){
    var xt = vw ? 1.45 : 1.55, yt = vw ? 0.98 : 1.02, gt = new THREE.Group();
    var ec2 = arrondi(0.42, 0.26, 0.025, 0.008, matA(0x151515, 0.4)); gt.add(ec2);
    var dal = boiteM(0.40, 0.235, 0.002, matA(0x0b0d10, 0.15, 0.1)); dal.position.z = 0.0135; gt.add(dal);
    var br = boiteM(0.10, 0.10, 0.04, matA(0x2a2a2a, 0.5)); br.position.z = -0.03; gt.add(br);
    gt.rotation.y = Math.PI; gt.position.set(xt, yt, K.zg - retraitCaisse(K, yt) - 0.055);
    ajouter("ajout_tv", gt, "Téléviseur LED 12V");
  }
}
function fondusAjouts(){
  FONDUS.forEach(function(f){
    var e = null; for(var i = 0; i < PANS.length; i++) if(PANS[i].g.name === f.pan){ e = PANS[i]; break; }
    var a = Math.max(f.min || 0, e ? (e.g.visible ? e.a : 0) : 1);
    f.o.traverse(function(m){ if(!m.isMesh) return; var x = m.material, tr = a < 0.999; if(x.transparent !== tr){ x.transparent = tr; x.depthWrite = !tr; x.needsUpdate = true; } x.opacity = a; });
  });
}

function ajouterPieces(){
  try { prisesLisibles(); } catch(e){ console.warn("Prises :", e); }
  try { prises230(); } catch(e){ console.warn("Prises 230 V :", e); }
  try { plaqueNoire(); } catch(e){ console.warn("Plaque :", e); }
  try { evierBol(); } catch(e){ console.warn("Évier :", e); }
  try { eclairageLed(); } catch(e){ console.warn("Éclairage :", e); }
  try { interrupteursNoirs(); } catch(e){ console.warn("Interrupteurs :", e); }
  try { chantPlancher(); } catch(e){ console.warn("Chant du plancher :", e); }
}
/* Lumière du jour et de la nuit : la scène suit le mode ; l'éclairage LED s'allume s'il est dans le devis */
var _cl = new THREE.Color();
function lumiere(dt){
  var A = eio(clamp(S.nuit, 0, 1));
  S.led += ((S.ledCible ? 1 : 0) - S.led)*(reduit ? 1 : Math.min(1, dt*3.5));
  if(Math.abs(S.led - (S.ledCible ? 1 : 0)) < 0.002) S.led = S.ledCible ? 1 : 0;
  var L = S.led;
  scene.environmentIntensity = LUM.envJour + (LUM.envNuit - LUM.envJour)*A;
  k1.intensity = LUM.keyJour + (LUM.keyNuit - LUM.keyJour)*A;
  k1.color.copy(_cl.copy(COUL_JOUR).lerp(COUL_NUIT, A));
  rend.toneMappingExposure = 1 + (LUM.expoNuit - 1)*A;
  var iLed = L*(LUM.ledJour + (LUM.ledNuit - LUM.ledJour)*A);
  LEDS.forEach(function(l){ l.intensity = iLed; });
  if(matLed) matLed.emissiveIntensity = L*(LUM.emJour + (LUM.emNuit - LUM.emJour)*A);
  if(cielEl) cielEl.style.opacity = (A*LUM.ciel).toFixed(3);
}

/* ---------- Boucle ---------- */
var avant = performance.now(), dernierStatut = "", ENPAUSE = false;
function boucle(now){
  requestAnimationFrame(boucle);
  if(!ENPAUSE) etape(now);
}
function etape(now, sansRendu){
  var dtr = Math.min(0.5, (now - avant)/1000), dt = Math.min(0.05, dtr); avant = now;
  if(!pret || !visible) return;
  // la rallonge rentre avant de quitter la nuit
  if(S.t < 1 && !(S.de === "nuit" && S.ral > 0.001)) S.t = Math.min(1, S.t + dt/S.duree);
  if(S.t >= 1 && S.file){ var f = S.file; S.file = null; demanderMode(f); }
  S.nuit = facteurNuit();
  var nuitPosee = S.t >= 1 && S.vers === "nuit";
  var veut = (S.coche || S.apercu) && nuitPosee, vR = 4.5*0.3;
  if(veut) S.ral = Math.min(1, S.ral + dt/vR); else S.ral = Math.max(0, S.ral - dt/(vR*0.75));
  appliquerPoses();
  var e = eio(S.ral);
  Object.keys(OPAC).forEach(function(n){ opacite(P[n], OPAC[n]); });
  OPTP.forEach(function(n){
    var q = P[n], r0 = q.cfg.retard || 0, k = r0 ? eo(seg(S.ral, r0, 1)) : e, d = q.cfg.entree || [0, 0, 0];
    opacite(q, k);
    poserTRS(q, _v.copy(q.j.p).add(_v2.set(d[0]*(1 - k), d[1]*(1 - k), d[2]*(1 - k))), q.j.q, q.j.s);
    (q.cfg.remplace || []).forEach(function(x){ if(P[x]) opacite(P[x], (OPAC[x] == null ? 1 : OPAC[x])*(1 - e)); });
  });
  // mise en avant de la rallonge : pulsation tant qu'elle n'est qu'en aperçu, flash à l'ajout
  if(S.flashA && S.ral >= 1){ S.flashA = false; S.flashT = now; }
  var flash = clamp(1 - (now - S.flashT)/1100, 0, 1);
  var pulse = (!S.coche && S.apercu) ? (reduit ? 0.8 : 0.5 + 0.5*Math.sin(now*0.0065)) : 0;
  var lueur = Math.max(pulse, flash)*e;
  matsOption.forEach(function(m){ m.emissiveIntensity = 0.65*lueur; });
  if(contour){ contour.visible = lueur > 0.02; matContour.opacity = 0.25 + 0.75*lueur; }
  // caméra
  var kc = reduit ? 1 : 0.08;
  th += (thV - th)*kc; ph += (phV - ph)*kc; di += (diV - di)*kc; cible.lerp(cibleV, kc);
  var fovC = fovEcran(fovV);
  if(Math.abs(fovC - camera.fov) > 0.01){ camera.fov += (fovC - camera.fov)*kc; camera.updateProjectionMatrix(); }
  else if(camera.fov !== fovC){ camera.fov = fovC; camera.updateProjectionMatrix(); }
  place(); majVan(dtr); lumiere(dtr);
  LAMPE.position.copy(camera.position); LAMPE.intensity += ((vueLampe && di < 0.6 ? 0.9 : 0) - LAMPE.intensity)*(reduit ? 1 : Math.min(1, dtr*4));
  scene.updateMatrixWorld();
  // étiquette
  var montre = (!S.coche && S.apercu) ? e : 0, ajoutee = flash > 0 && S.coche ? Math.min(1, flash*1.6) : 0;
  var html = montre > 0 ? "Rallonge · <b>option " + prixRallonge() + "</b>" : (ajoutee > 0 ? "Rallonge <b>ajoutée</b>" : null);
  if(html && labOption.innerHTML !== html) labOption.innerHTML = html;
  if(zmin) placer(labOption, (zmin[0] + zmax[0])/2 + 0.15, zmax[1] + 0.12, (zmin[2] + zmax[2])/2, Math.max(montre, ajoutee));
  placerZones();
  if(!sansRendu) rendre3d();
  // contrôles
  [].forEach.call(basculeEl.children, function(b){ var v = b.dataset.mode === S.vers ? "true" : "false"; if(b.getAttribute("aria-pressed") !== v) b.setAttribute("aria-pressed", v); });
  var LIT = META._lit, txt;
  if(S.t >= 1){
    if(S.vers === "nuit") txt = "Mode nuit" + (LIT ? " · lit ≈ " + fmtM((S.ral > 0.5 && LIT.x1_option ? LIT.x1_option : LIT.x1) - LIT.x0) : "") + (S.coche && S.ral > 0.5 ? " avec la rallonge" : "") + (S.ledCible ? " · éclairage LED" : "");
    else if(S.vers === "repas") txt = "Mode repas · table dressée" + (S.ledCible ? " · éclairage LED" : "");
    else if(S.vers === "apero") txt = "Mode terrasse · plateau tourné vers l'extérieur" + (P.tablette_coulissante ? " · tablette sortie" : "");
    else if(S.vers === "videpoche") txt = "Vide-poche · capot de l'îlot ouvert";
    else txt = S.coche ? "Mode jour · rallonge rangée" : "Mode jour";
  } else txt = S.vers === "nuit" ? "Passage en mode nuit…" : S.vers === "repas" ? "Passage en mode repas…" : S.vers === "apero" ? "Passage en mode terrasse…" : S.vers === "videpoche" ? "Ouverture du vide-poche…" : "Retour en mode jour…";
  var lum = !!(NOM_LED && S.vers === "nuit" && S.t >= 1 && !S.ledCible);
  if(bLumiere.hidden === lum) bLumiere.hidden = !lum;
  if(txt !== dernierStatut){ statutEl.textContent = txt; dernierStatut = txt; statutEl.classList.toggle("nuit", S.nuit > 0.98); }
}
function prixRallonge(){
  try { var o = ID_RALLONGE && typeof parId !== "undefined" ? parId.get(ID_RALLONGE) : null;
    if(o && typeof prixOption === "function"){ var p = prixOption(o); if(typeof p === "number") return "+ " + p.toLocaleString("fr-FR") + " €"; } } catch(e){}
  return "";
}
place();
requestAnimationFrame(boucle);
INDEX_PRET.then(function(){ synchro(); verifierModele(); });

/* API lue par la page (refonte UX du 28/10) : vues, zones, cadrage d'une option ; modes et modèle (03/11) */
var minuterieDecor = null;
function apercuDecor(cle, id, ms){
  if(!pret) return;
  var ov = surcharge(cle, id); if(!ov) return;
  if(cle === "paroi_decor" && !vanVisible) basculerVan(true);
  appliquer(ov); clearTimeout(minuterieDecor);
  minuterieDecor = setTimeout(function(){ appliquer(); }, ms || 2500);
}
window.kapam3d = {
  apercu:apercuDecor,
  vue:function(i){ if(VUES[i]){ viser(VUES[i], i); S.dernierGeste = -1e9; } },
  zone:viserZone,
  zones:function(on, active){ zonesOn = !!on; zoneActive = active || null; },
  viserOption:function(id){ viserOption(id); },
  lie:function(id){ return !!(NOEUDS_PAR_ID && (NOEUDS_PAR_ID[id] || BOITE_PAR_ID[id])); },
  pret:function(){ return pret; },
  mode:function(m){ if(m !== "nuit") finApercu(); demanderMode(m); vueMode(m); },
  modes:function(){ return AN ? AN.modes.slice() : []; },
  modele:function(){ return MOD_ID; }
};

/* Accès pour les tests automatiques */
window.__k3d = { S:S, P:function(){ return P; }, NOEUD:function(){ return NOEUD; }, LIEN:function(){ return LIEN; }, CH:CH, ZM:ZM, viser:viser, VUES:VUES, VUE_LIT:VUE_LIT, viserOption:viserOption,
  lancerApercu:lancerApercu, finApercu:finApercu, basculerVan:basculerVan, appliquer:appliquer, synchro:synchro, META:function(){ return META; },
  pret:function(){ return pret; }, fantomeMs:function(ms){ FANTOME_MS = ms; }, finFantome:finFantome, ids:function(){ return { rallonge:ID_RALLONGE, plaque:ID_PLAQUE, evier:ID_EVIER, tiroir:ID_TIROIR, parId:NOEUDS_PAR_ID, boites:BOITE_PAR_ID }; },
  zonesListe:ZONES3D, zonesEtat:function(){ return { on:zonesOn, active:zoneActive }; }, FEN:FEN, chant:function(){ return CHANT; }, apercu:apercuDecor, LUM:LUM, LEDS:LEDS,
  nuit:function(v){ var m = v ? "nuit" : "jour"; S.de = S.vers = m; S.t = 1; S.nuit = v ? 1 : 0; }, mode:function(m){ S.de = S.vers = m; S.t = 1; S.file = null; },
  demander:demanderMode, charger:chargerModele, modele:function(){ return MOD_ID; },
  sauter:function(){ th = thV; ph = phV; di = diV; cible.copy(cibleV); camera.fov = fovEcran(fovV); camera.updateProjectionMatrix(); },
  // captures des tests : boucle suspendue, une image calculée à la demande (rendu logiciel lent)
  pause:function(v){ ENPAUSE = !!v; },
  poser:function(de, vers, t){ S.de = de; S.vers = vers; S.t = t; appliquerPoses(); Object.keys(OPAC).forEach(function(n){ opacite(P[n], OPAC[n]); }); scene.updateMatrixWorld(); },
  image:function(n, pas){ var t = performance.now(), k = n || 1; for(var i = 0; i < k; i++){ t += (pas || 16); etape(t, i < k - 1); } avant = performance.now(); var c2 = document.createElement("canvas"); c2.width = cv.width; c2.height = cv.height; var x2 = c2.getContext("2d"); x2.fillStyle = "#e9e7e1"; x2.fillRect(0, 0, c2.width, c2.height); x2.drawImage(cv, 0, 0); return c2.toDataURL("image/jpeg", 0.88); },
  camera:function(){ return { th:th, ph:ph, di:di, cible:cible.toArray(), fov:camera.fov, pos:camera.position.toArray() }; },
  retouches:function(){ return RETOUCHES; } };
})();
