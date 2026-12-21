/* Stockage de session : le véhicule choisi est partagé entre les fiches kit, la boutique, les landings et le configurateur. */
export function stockageSession(win = globalThis) {
  const s = () => { try { return win.sessionStorage } catch { return null } }
  return {
    lire: (cle) => { try { const v = s()?.getItem(cle); if (v == null) return null; try { return JSON.parse(v) } catch { return v } } catch { return null } },
    ecrire: (cle, v) => { try { if (v == null) s()?.removeItem(cle); else s()?.setItem(cle, typeof v === 'string' ? v : JSON.stringify(v)) } catch { /* indisponible */ } },
  }
}
