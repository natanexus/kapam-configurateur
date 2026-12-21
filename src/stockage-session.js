/* Stockage de session : le véhicule choisi est partagé entre les fiches kit, la boutique, les landings et le configurateur. */
export const CLE_CHOIX = 'kapam.compat.choix'           // { m: marque, v: modèle, a: années }, partagé avec les fiches kit
export const CLE_COMPAT = 'kapam.compat.vehicule'       // « Renault Trafic 3 », partagé avec les landings
export const CLE_LONGUEUR = 'kapam.compat.longueur'     // { vehicule: slug, longueur: slug }

export function stockageSession(win = globalThis) {
  const s = () => { try { return win.sessionStorage } catch { return null } }
  return {
    lire: (cle) => { try { const v = s()?.getItem(cle); if (v == null) return null; try { return JSON.parse(v) } catch { return v } } catch { return null } },
    ecrire: (cle, v) => { try { if (v == null) s()?.removeItem(cle); else s()?.setItem(cle, typeof v === 'string' ? v : JSON.stringify(v)) } catch { /* indisponible */ } },
  }
}
