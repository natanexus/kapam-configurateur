/* « Télécharger (PDF) » : feuille d'impression du récapitulatif.
 * La feuille reprend le tableau du récapitulatif tel qu'il est rendu dans la page (mêmes gabarits, mêmes classes Webflow),
 * sans ses boutons. À l'écran elle reste cachée ; à l'impression, elle est la seule chose visible.
 * Le navigateur propose « Enregistrer au format PDF » dans sa fenêtre d'impression.
 */
const CSS = `
[data-impression]{display:none}
@media print{
  @page{margin:16mm}
  html,body{background:#fff !important;height:auto !important;overflow:visible !important}
  body > *:not([data-impression]){display:none !important}
  [data-impression]{display:block;color:#111;font-size:11pt;line-height:1.45}
  [data-impression] [data-imp="tete"]{display:flex;justify-content:space-between;align-items:baseline;gap:16px;padding-bottom:10px;margin-bottom:14px;border-bottom:1px solid #111}
  [data-impression] [data-imp="marque"]{font-size:16pt;font-weight:600}
  [data-impression] [data-imp="titre"]{font-size:13pt;font-weight:600;margin:0 0 2px}
  [data-impression] [data-imp="sous"]{font-size:9pt;color:#555}
  [data-impression] [data-imp="table"]{margin:14px 0}
  [data-impression] [data-imp="pied"]{margin-top:14px;padding-top:10px;border-top:1px solid #ccc;font-size:9pt;color:#555;overflow-wrap:anywhere}
  [data-impression] *{box-shadow:none !important}
}`

const el = (doc, role, texte) => { const d = doc.createElement('div'); d.dataset.imp = role; if (texte != null) d.textContent = texte; return d }

/**
 * Prépare la feuille dans le document (sans imprimer). Rend l'élément posé, ou null si le tableau est vide.
 * @param {{ doc: Document, table: Element|null, vehicule?: string, lien?: string, date?: Date }} p
 */
export function preparerFeuille({ doc, table, vehicule = '', lien = '', date = new Date() }) {
  if (!table || !table.children.length) return null
  if (!doc.querySelector('style[data-impression-style]')) {
    const st = doc.createElement('style'); st.dataset.impressionStyle = ''; st.textContent = CSS; doc.head.append(st)
  }
  doc.querySelector('[data-impression]')?.remove()
  const f = doc.createElement('div'); f.dataset.impression = ''; f.setAttribute('aria-hidden', 'true')
  const tete = el(doc, 'tete')
  tete.append(el(doc, 'marque', 'Kapam'), el(doc, 'sous', 'Simulation du ' + date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })))
  const copie = table.cloneNode(true)
  copie.dataset.imp = 'table'; copie.removeAttribute('data-liste')
  for (const t of copie.querySelectorAll('[data-terme]')) t.replaceWith(doc.createTextNode(t.textContent))      // termes du lexique : on garde le mot
  for (const b of copie.querySelectorAll('a, button, [role="button"], [data-action], [data-aller-groupe], .masque')) b.remove()
  for (const x of copie.querySelectorAll('[id]')) x.removeAttribute('id')
  f.append(tete, el(doc, 'titre', 'Votre configuration'))
  if (vehicule) f.append(el(doc, 'sous', vehicule))
  f.append(copie)
  const pied = el(doc, 'pied')
  pied.append(el(doc, 'mention', 'Prix indicatif. Devis personnalisé sous 48h.'))
  if (lien) pied.append(el(doc, 'lien', 'Retrouver cette configuration : ' + lien))
  f.append(pied)
  doc.body.append(f)
  return f
}

/** Prépare la feuille puis ouvre la fenêtre d'impression. Le titre de la page donne son nom au fichier PDF. */
export function imprimerRecap(p) {
  const win = p.doc.defaultView
  const f = preparerFeuille(p)
  if (!f || typeof win?.print !== 'function') return false
  const titre = p.doc.title
  p.doc.title = ['Kapam', 'configuration', p.vehicule].filter(Boolean).join(' - ')
  const remettre = () => { p.doc.title = titre; win.removeEventListener('afterprint', remettre) }
  win.addEventListener('afterprint', remettre)
  win.print()
  return true
}
