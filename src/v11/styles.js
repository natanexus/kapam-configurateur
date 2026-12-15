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
@media screen and (max-width:991px){
  /* L'en-tête « Configurateur | Quitter » part avec la page ; la 3D colle tout en haut */
  .config_header{position:relative!important;top:auto!important}
}
@media screen and (max-width:991px) and (min-height:561px){
  /* Onglets collés sous la petite 3D, sur une ligne qui défile ; la recherche s'ouvre avec la loupe */
  [data-config="v11"] .cfg_nav{display:flex!important;top:clamp(150px,27svh,230px)!important;z-index:11;border-bottom:1px solid #e7e5e4}
  [data-config="v11"] .cfg_onglets{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
  [data-config="v11"] .cfg_onglets::-webkit-scrollbar{display:none}
  [data-config="v11"] .cfg_onglet{flex-shrink:0;white-space:nowrap}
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
@media screen and (max-width:991px) and (max-height:560px){
  /* Téléphone en paysage : rien ne colle */
  .cfg_visuel,[data-config="v11"] .cfg_nav{position:relative!important;top:auto!important}
}
@media screen and (max-width:767px),screen and (max-width:991px) and (max-height:560px){
  /* Barre du bas compacte : flèche retour, montant et Résumé, bouton suivant */
  [data-config="v11"] .cfg_app{padding-bottom:72px}
  [data-config="v11"] .cfg_barre{min-height:0;padding:6px 16px calc(6px + env(safe-area-inset-bottom,0px))}
  [data-config="v11"] .cfg_barre-dedans{flex-wrap:nowrap;align-items:center;gap:12px}
  [data-config="v11"] .cfg_barre [data-action="precedent"]{flex:none;width:40px;height:40px;min-height:0;padding:0;justify-content:center;align-items:center}
  [data-config="v11"] .cfg_barre [data-action="precedent"] .cfg_barre-lib{display:none}
  [data-config="v11"] .cfg_barre-infos{flex:1 1 auto;min-width:0}
  [data-config="v11"] .cfg_barre-config,[data-config="v11"] .cfg_barre-decompo{display:none}
  [data-config="v11"] .cfg_barre-total{flex-direction:column;flex-wrap:nowrap;align-items:flex-start;gap:0}
  [data-config="v11"] .cfg_barre-total .cfg_montant{line-height:22px}
  [data-config="v11"] .cfg_barre-total [data-action="detail"]{font-size:13px;line-height:18px}
  [data-config="v11"] .cfg_barre .barre-suivant{flex:none;flex-basis:auto;order:0;width:auto;height:40px;min-height:0;padding:0 14px;font-size:14px;white-space:nowrap}
  /* Message de confirmation : juste au-dessus de la barre, sur deux lignes si besoin plutôt que coupé */
  [data-config="v11"] .cfg_toast{bottom:calc(69px + env(safe-area-inset-bottom,0px))!important;width:max-content;max-width:calc(100% - 32px);white-space:normal!important;border-radius:20px;padding-top:10px;padding-bottom:10px}
}
`

/** Pose la feuille une seule fois dans la page. */
export function poserStyles(doc) {
  if (!doc?.head || doc.querySelector('style[data-kapam-styles="v11"]')) return
  const s = doc.createElement('style'); s.dataset.kapamStyles = 'v11'; s.textContent = CSS_V11
  doc.head.appendChild(s)
}
