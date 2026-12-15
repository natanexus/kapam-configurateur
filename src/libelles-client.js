/* Noms d'options propres à l'affichage : le CMS garde le nom complet (utile à l'atelier et à la 3D), le client lit le nom court.
 * Remplace le texte affiché sur toutes les pages, sans toucher aux données (listes CMS, gabarits, champs de formulaire).
 * Reprise du script de site « KapamLibellesClient ». */
export const LIBELLES_CLIENT = [
  ['Tiroir de rangement (avec ou sans réchaud gaz)', 'Tiroir de rangement'],
  ['Kit rideaux isolants (accessoire)', 'Kit rideaux isolants'],
  ['Rallonge de lit 30×60', 'Rallonge de lit +30 cm'],
]
const EXCLUS = 'script,style,textarea,[data-cms-donnees],[data-devis-donnees],[data-gabarits],[data-item]'
const A_VOIR = /\(avec ou sans réchaud gaz\)|\(accessoire\)|30×60/

export function libelleClient(texte) {
  let t = String(texte ?? '')
  for (const [long, court] of LIBELLES_CLIENT) if (t.includes(long)) t = t.split(long).join(court)
  return t
}

export function poserLibellesClient(doc) {
  const win = doc?.defaultView
  if (!doc?.body || !win?.MutationObserver || !doc.createTreeWalker) return
  const F = win.NodeFilter
  function passe() {
    const w = doc.createTreeWalker(doc.body, F.SHOW_TEXT, {
      acceptNode: (t) => (!t.parentElement || !A_VOIR.test(t.nodeValue) || t.parentElement.closest(EXCLUS) ? F.FILTER_SKIP : F.FILTER_ACCEPT),
    })
    const noeuds = []
    for (let t = w.nextNode(); t; t = w.nextNode()) noeuds.push(t)
    for (const t of noeuds) { const n = libelleClient(t.nodeValue); if (n !== t.nodeValue) t.nodeValue = n }
  }
  let prevu = false
  const plan = () => { if (prevu) return; prevu = true; (win.requestAnimationFrame ?? win.setTimeout)(() => { prevu = false; passe() }) }
  passe()
  new win.MutationObserver(plan).observe(doc.body, { childList: true, subtree: true, characterData: true })
  return { passe }
}
