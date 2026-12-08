/* Petit lexique : le premier emploi de chaque terme technique devient un mot cliquable, qui ouvre la bulle d'explication.
 * Définitions du prototype du 24/11, à valider par Willy.
 */
export const LEXIQUE = {
  VASP: "Véhicule automoteur spécialisé : la mention « autocaravane » de la carte grise. Un aménagement fixé au véhicule, comme un réchaud fixe, peut l'imposer.",
  Triply: "Bois massif d'épicéa en 3 plis de 19 mm, aux chants laissés bruts.",
  Superpan: 'Panneau de plancher en particules haute densité, à face noire antidérapante.',
  Dibond: "Panneau composite : deux fines tôles d'aluminium autour d'un cœur en plastique. Léger, rigide et lavable.",
  Bultex: 'Mousse demi-ferme (37 kg/m³) qui garde sa forme longtemps.',
  'Haute résilience': 'Mousse ferme (40 kg/m³) qui reprend vite sa forme.',
  'pur sinus': "Le convertisseur fournit un 230 V aussi propre que celui de la maison : sans risque pour l'électronique.",
  thermocouple: "Sécurité qui coupe le gaz si la flamme s'éteint.",
  Schuko: 'Prise électrique domestique, comme à la maison.',
  CEE: 'Prise bleue des bornes de camping.',
  Unilin: 'Fabricant des panneaux stratifiés de la finition Best.',
  PEFC: 'Label qui certifie que le bois vient de forêts gérées durablement.',
  okoumé: 'Bois léger, en face du contreplaqué de la finition Soft.',
}

const CLES = Object.keys(LEXIQUE)
const RX = new RegExp(`(^|[^\\p{L}])(${CLES.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}])`, 'iu')
const cleDe = (mot) => CLES.find((k) => k.toLowerCase() === mot.toLowerCase())

/**
 * Dans `zone`, entoure le premier emploi de chaque terme d'un <span data-terme> cliquable.
 * Les titres, les champs de saisie et les termes déjà posés sont laissés tels quels.
 * @param {Set<string>} [vus] termes déjà posés ailleurs dans le même rendu
 */
export function poserLexique(zone, vus = new Set()) {
  const doc = zone?.ownerDocument; if (!doc) return vus
  const NF = doc.defaultView.NodeFilter
  for (const t of zone.querySelectorAll('[data-terme]')) vus.add(t.dataset.terme)      // déjà posés lors d'un rendu précédent
  const marche = doc.createTreeWalker(zone, NF.SHOW_TEXT, {
    acceptNode: (n) => (!n.nodeValue.trim() || n.parentElement.closest('[data-terme], h1, h2, h3, input, select, textarea, option, label, .masque, [data-sans-lexique], [data-champ="nom"], [data-champ="titre"], [data-champ="choisi"], [data-resume], [data-onglet], [data-ouvrir-groupe], [data-recap], [data-liste="recap"]') ? NF.FILTER_REJECT : NF.FILTER_ACCEPT),
  })
  const noeuds = []
  while (marche.nextNode()) noeuds.push(marche.currentNode)
  for (let n of noeuds) {
    for (let garde = 0; n && garde < 6; garde++) {
      const m = RX.exec(n.nodeValue); if (!m) break
      const cle = cleDe(m[2]), debut = m.index + m[1].length
      const suite = n.splitText(debut + m[2].length)
      if (cle && !vus.has(cle)) {
        vus.add(cle)
        const mot = n.splitText(debut), s = doc.createElement('span')
        s.dataset.terme = cle; s.setAttribute('role', 'button'); s.tabIndex = 0
        s.className = 'cfg_terme'; s.style.cssText = 'text-decoration: underline dotted; text-underline-offset: 3px; cursor: help;'
        s.textContent = mot.nodeValue
        mot.replaceWith(s)
      }
      n = suite
    }
  }
  return vus
}
