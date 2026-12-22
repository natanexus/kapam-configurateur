/* Accès au stockage du navigateur (recette du 22/12/2026, KAP-119).
 * Certains navigateurs refusent localStorage (cookies bloqués) ou n'ont plus de place : l'ajout au devis ne faisait
 * alors rien, sans message. Ici, la valeur reste en mémoire pour la page en cours, et le visiteur est prévenu une fois. */

const memoire = new Map()
let prevenu = false

function prevenir() {
  if (prevenu) return
  prevenu = true
  const doc = globalThis.document
  if (!doc?.body) return
  const p = doc.createElement('div')
  p.setAttribute('role', 'status')
  p.dataset.stockageIndisponible = ''
  p.style.cssText = 'position:fixed;left:16px;right:16px;bottom:16px;z-index:100000;max-width:520px;margin:0 auto;padding:14px 18px;border-radius:12px;background:#0c0a09;color:#fff;font-size:15px;line-height:1.45'
  p.textContent = 'Votre navigateur bloque l’enregistrement\u00a0: votre sélection sera perdue si vous changez de page. Autorisez les cookies pour la garder.'
  doc.body.append(p)
  globalThis.setTimeout?.(() => p.remove(), 9000)
}

const natif = () => { try { return globalThis.localStorage ?? null } catch { return null } }

export const stockage = () => ({
  getItem(cle) {
    if (memoire.has(cle)) return memoire.get(cle)
    try { return natif()?.getItem(cle) ?? null } catch { return null }
  },
  setItem(cle, valeur) {
    try {
      const s = natif()
      if (!s) throw new Error('stockage indisponible')
      s.setItem(cle, valeur)
      memoire.delete(cle)
    } catch { memoire.set(cle, String(valeur)); prevenir() }
  },
  removeItem(cle) {
    memoire.delete(cle)
    try { natif()?.removeItem(cle) } catch { /* indisponible */ }
  },
})
