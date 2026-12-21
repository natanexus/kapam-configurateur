/* Styles posés par le script : états et comportement mobile repris du prototype v11 (ancien bloc « Ajout Claude du 11/12 »
 * du code de la page), et affichage de la capture 3D. Ce qui tient dans une classe Webflow reste dans Webflow. */
export const CSS_V11 = `
/* « Partir d'un exemple » : la carte chargée reste marquée tant que la configuration n'a pas changé */
[data-config="v11"] .cfg_carte-ex{position:relative}
[data-config="v11"] .cfg_carte-ex.selectionne{border-color:#0c0a09;box-shadow:inset 0 0 0 1px #0c0a09}
[data-config="v11"] .cfg_carte-ex.selectionne::after{content:"";position:absolute;top:8px;right:8px;width:18px;height:18px;border-radius:50%;background:#0c0a09 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.6 6.2l2.2 2.2 4.6-4.8' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 11px no-repeat}
/* Capture 3D de la configuration à la place du rendu du kit */
[data-config="v11"] .cfg_resume-visuel[data-k3]{background:#e9e7e1}
[data-config="v11"] .cfg_resume-visuel[data-k3] img{inset:0!important;width:100%!important;height:100%!important;object-fit:contain!important}
/* En-tête (15/12) : logo vers l'accueil, étapes sur ordinateur, « Une question ? » vers le contact */
.config_header .cfgh{width:100%;height:100%;box-sizing:border-box;padding:0 2rem;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:1.5rem;font-family:Geist,Arial,sans-serif;color:#0c0a09}
.cfgh_logo{justify-self:start;display:flex;align-items:center;color:#0c0a09}
.cfgh_logo svg{width:77px;height:36px;display:block}
.cfgh_etapes{display:flex;align-items:center;gap:.875rem;white-space:nowrap}
.cfgh_etape{display:flex;align-items:center;gap:.5rem;margin:0;padding:.375rem .25rem;border:0;background:none;font:inherit;font-size:.875rem;line-height:1.2;color:#78716c;cursor:pointer}
.cfgh_etape:disabled{cursor:default}
.cfgh_etape:not(:disabled):hover .cfgh_lib{text-decoration:underline;text-underline-offset:3px}
.cfgh_rond{width:22px;height:22px;flex:none;border-radius:50%;box-sizing:border-box;border:1px solid #d6d3d1;display:flex;align-items:center;justify-content:center;font-size:.75rem;font-weight:500;line-height:1}
.cfgh_etape.en-cours,.cfgh_etape.fait{color:#0c0a09}
.cfgh_etape.en-cours .cfgh_lib{font-weight:600}
.cfgh_etape.en-cours .cfgh_rond{border:1.5px solid #0c0a09}
.cfgh_etape.fait .cfgh_rond{font-size:0;border-color:#0c0a09;background:#0c0a09 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.6 6.2l2.2 2.2 4.6-4.8' fill='none' stroke='white' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center / 12px no-repeat}
.cfgh_trait{width:28px;height:1px;background:#d6d3d1;flex:none}
.cfgh_aide{justify-self:end;display:flex;align-items:center;gap:.5rem;font-size:.875rem;line-height:1.2;color:#44403c;text-decoration:none}
.cfgh_aide:hover{color:#0c0a09}
/* Lien de retour au-dessus du titre (15/12) */
[data-config="v11"] .cfg_retour-etape{align-self:flex-start;display:inline-flex;align-items:center;gap:.375rem;font-size:.8125rem;line-height:1.4;color:#44403c;text-decoration:none;cursor:pointer}
[data-config="v11"] .cfg_retour-etape:hover{color:#0c0a09;text-decoration:underline;text-underline-offset:3px}
[data-config="v11"] .config_step_head .cfg_retour-etape{margin-bottom:.75rem}
/* « Détail du devis » sur ordinateur, « Détail » sur téléphone */
[data-config="v11"] .cfg-lib-court{display:none}
/* Ordinateur (15/12, piste 3B) : la barre devient le pied de la colonne de droite, la 3D prend toute la hauteur */
@media screen and (min-width:992px){
  /* 21/12 : la racine EST .cfg_app (l'ancien sélecteur « [data-config] .cfg_app » ne la visait pas : 86 px de Webflow
     contre 150 px de barre, le dernier groupe passait dessous). La place de la barre est réservée en bas de la colonne
     de droite, à sa hauteur réelle (--cfg-barre-h, main.js), et la 3D descend jusqu'en bas. */
  [data-config="v11"].cfg_app{padding-bottom:0}
  [data-config="v11"] .cfg_panneau{padding-bottom:calc(var(--cfg-barre-h,10.5rem) + 1.5rem)}
  /* Les 7 onglets tiennent sur la largeur de la colonne (« Récap » était coupé, Thomas 21/12) ; au-delà, défilement. */
  [data-config="v11"] .cfg_onglets{justify-content:space-between;gap:2px}
  [data-config="v11"] .cfg_onglet{padding-left:5px;padding-right:5px}
  [data-config="v11"] .cfg_visuel{height:calc(100vh - 4rem)}
  [data-config="v11"] .cfg_barre{left:auto;width:33.75rem;max-width:100%;box-sizing:border-box;padding:1rem 2rem 1.25rem;box-shadow:0 -6px 16px rgba(12,10,9,.05)}
  [data-config="v11"] .cfg_barre-dedans{display:grid;grid-template-columns:auto minmax(0,1fr);grid-template-areas:"infos infos" "prec suiv";column-gap:.5rem;row-gap:.875rem}
  [data-config="v11"] .cfg_barre-infos{grid-area:infos;padding:0}
  [data-config="v11"] .cfg_barre-config{display:none}
  [data-config="v11"] .cfg_barre-total{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-areas:"montant detail" "mention mention";align-items:baseline;column-gap:.75rem;row-gap:.125rem}
  [data-config="v11"] .cfg_barre-total .cfg_montant{grid-area:montant;font-size:1.375rem;line-height:1.3}
  [data-config="v11"] .cfg_barre-total .cfg_barre-decompo{grid-area:mention;white-space:normal;overflow:visible}
  [data-config="v11"] .cfg_barre-total [data-action="detail"]{grid-area:detail;justify-self:end;font-size:.8125rem}
  [data-config="v11"] .cfg_barre [data-action="precedent"]{grid-area:prec}
  [data-config="v11"] .cfg_barre .barre-suivant{grid-area:suiv;justify-content:center;min-width:0}
  [data-config="v11"] .cfg_volet{bottom:0}
  [data-config="v11"] .cfg_toast{left:calc((100% - 33.75rem) / 2);bottom:1.5rem}
}
@media screen and (max-width:991px){
  /* En-tête : logo et « Une question ? » seulement */
  .config_header .cfgh{grid-template-columns:1fr auto;padding:0 16px}
  .cfgh_etapes{display:none}
  .cfgh_logo svg{width:64px;height:30px}
  /* L'en-tête part avec la page ; la 3D colle tout en haut */
  .config_header{position:relative!important;top:auto!important}
}
@media screen and (max-width:991px) and (min-height:561px){
  /* Onglets collés sous la petite 3D, sur une ligne qui défile ; la recherche s'ouvre avec la loupe */
  [data-config="v11"] .cfg_nav{display:flex!important;top:clamp(150px,27svh,230px)!important;z-index:11;border-bottom:1px solid #e7e5e4}
  [data-config="v11"] .cfg_onglets{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
  [data-config="v11"] .cfg_onglets::-webkit-scrollbar{display:none}
  [data-config="v11"] .cfg_onglet{flex-shrink:0;white-space:nowrap}
  /* Audit mobile du 15/12 : la barre défile jusqu'au bord de l'écran (pas jusqu'à la marge de 16 px de .cfg_nav),
     et un fondu montre le côté où il reste des onglets (data-fondu posé par onglets.js) */
  [data-config="v11"] .cfg_onglets{margin-left:-16px;margin-right:-16px;padding-left:16px;padding-right:16px;scroll-padding-inline:16px}
  [data-config="v11"] .cfg_onglets[data-fondu=d]{-webkit-mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(90deg,#000 calc(100% - 48px),transparent)}
  [data-config="v11"] .cfg_onglets[data-fondu=g]{-webkit-mask-image:linear-gradient(90deg,transparent,#000 48px);mask-image:linear-gradient(90deg,transparent,#000 48px)}
  [data-config="v11"] .cfg_onglets[data-fondu=gd]{-webkit-mask-image:linear-gradient(90deg,transparent,#000 48px,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(90deg,transparent,#000 48px,#000 calc(100% - 48px),transparent)}
  [data-config="v11"] .cfg_onglet-loupe{order:-1}
  [data-config="v11"] .cfg_nav:not(.cherche) .cfg_recherche{display:none}
  [data-config="v11"] .cfg_nav.cherche .cfg_recherche{margin-top:6px}
  /* Une section ouverte s'arrête sous la 3D et les onglets */
  [data-config="v11"] .cfg_groupe{scroll-margin-top:calc(clamp(150px,27svh,230px) + 56px)}
  /* 3D en plein écran (bouton ou toucher de la petite 3D) */
  body.scene-plein{overflow:hidden}
  body.scene-plein .cfg_visuel{position:fixed!important;inset:0!important;top:0!important;width:100%!important;height:auto!important;margin:0!important;z-index:1000!important}
  body.scene-plein .cfg_scene{height:100%!important}
  body.scene-plein .scene3d .haut,body.scene-plein .scene3d .taille3d{top:28px}
}
/* Véhicule hors liste (15/12) : libellés lisibles, un peu d'air entre les deux rangées ; barre masquée tant que le formulaire est ouvert */
[data-config="v11"] [data-bloc="hors-liste"] .form_field-label{font-size:14px;line-height:20px;margin-bottom:6px;color:#44403c}
[data-config="v11"] [data-bloc="hors-liste"] .cfg_deux + .cfg_deux{margin-top:16px}
[data-config="v11"] .cfg_barre.cfg_barre--vide{display:none!important}
[data-config="v11"] [data-bloc="hors-liste"]{scroll-margin-top:16px}
/* « Votre projet » (étape Coordonnées) : une valeur longue passe à la ligne au lieu de recouvrir son libellé (15/12) */
[data-config="v11"] [data-liste="resume-demande"] .cfg_recap-lib{flex:0 0 auto;max-width:45%}
[data-config="v11"] [data-liste="resume-demande"] .cfg_recap-montant{flex:1 1 0;min-width:0;white-space:normal}
@media screen and (max-width:991px) and (max-height:560px){
  /* Téléphone en paysage : rien ne colle */
  .cfg_visuel,[data-config="v11"] .cfg_nav{position:relative!important;top:auto!important}
  /* viewport-fit=cover (main.js) : en paysage, le contenu s'écarte de l'encoche et des coins */
  .config_header,[data-config="v11"] .cfg_app{padding-left:env(safe-area-inset-left,0px);padding-right:env(safe-area-inset-right,0px)}
}
@media screen and (max-width:767px),screen and (max-width:991px) and (max-height:560px){
  /* Véhicule hors liste : une colonne sur téléphone (15/12) */
  [data-config="v11"] [data-bloc="hors-liste"] .cfg_deux{grid-template-columns:minmax(0,1fr);row-gap:16px}
  /* Barre du bas compacte : flèche retour, montant et Résumé, bouton suivant */
  /* 15/12, retour de Thomas sur iPhone : la barre était dans l'arrondi de l'écran et collée au bord.
     Marges de 20 px sur les côtés et 16 px en bas au minimum ; la zone de l'indicateur d'accueil (safe-area,
     lue grâce à viewport-fit=cover posé par main.js) est ajoutée quand la page descend jusqu'en bas de l'écran. */
  [data-config="v11"] .cfg_app{padding-bottom:calc(78px + env(safe-area-inset-bottom,0px))}
  [data-config="v11"] .cfg_barre{min-height:0;padding:10px max(20px,env(safe-area-inset-right,0px)) max(16px,env(safe-area-inset-bottom,0px)) max(20px,env(safe-area-inset-left,0px))}
  [data-config="v11"] .cfg_barre-dedans{flex-wrap:nowrap;align-items:center;gap:12px}
  [data-config="v11"] .cfg_barre [data-action="precedent"]{flex:none;width:44px;height:44px;min-height:0;padding:0;justify-content:center;align-items:center}
  [data-config="v11"] .cfg_barre [data-action="precedent"] .cfg_barre-lib{display:none}
  [data-config="v11"] .cfg_barre-infos{flex:1 1 auto;min-width:0}
  [data-config="v11"] .cfg_barre-config,[data-config="v11"] .cfg_barre-decompo{display:none}
  [data-config="v11"] .cfg_barre-total{flex-direction:column;flex-wrap:nowrap;align-items:flex-start;gap:0}
  [data-config="v11"] .cfg_barre-total .cfg_montant{line-height:22px}
  [data-config="v11"] .cfg_barre-total [data-action="detail"]{font-size:13px;line-height:18px;position:relative}
  /* Audit mobile du 15/12 : « Détail » ne fait que 18 px de haut ; sa zone de toucher passe à 44 px sans changer le dessin */
  [data-config="v11"] .cfg_barre-total [data-action="detail"]::after{content:"";position:absolute;left:-10px;right:-16px;top:-13px;bottom:-13px}
  [data-config="v11"] .cfg-lib-long{display:none}
  [data-config="v11"] .cfg-lib-court{display:inline}
  [data-config="v11"] .cfg_barre .barre-suivant{flex:none;flex-basis:auto;order:0;width:auto;height:44px;min-height:0;padding:0 16px;font-size:15px;white-space:nowrap}
  /* Pied du volet « Résumé » : ses boutons restent au-dessus de l'indicateur d'accueil de l'iPhone (15/12) */
  [data-config="v11"] .cfg_resume-pied{padding-bottom:max(16px,env(safe-area-inset-bottom,0px))}
  /* Message de confirmation : juste au-dessus de la barre, sur deux lignes si besoin plutôt que coupé */
  [data-config="v11"] .cfg_toast{bottom:calc(82px + env(safe-area-inset-bottom,0px))!important;width:max-content;max-width:calc(100% - 32px);white-space:normal!important;border-radius:20px;padding-top:10px;padding-bottom:10px}
}
`

/** Pose la feuille une seule fois dans la page. */
export function poserStyles(doc) {
  if (!doc?.head || doc.querySelector('style[data-kapam-styles="v11"]')) return
  const s = doc.createElement('style'); s.dataset.kapamStyles = 'v11'; s.textContent = CSS_V11
  doc.head.appendChild(s)
}
