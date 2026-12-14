import type { Parcours } from "../server/models/Parcours"

// M2 en présentiel. Intitulés de la présentation MIAGE Amiens 2026–2027.
// https://miage-amiens.fr/wp-content/uploads/2026/01/Presentation-MIAGE-2026_27.pdf
// Les codes sont ceux des ressources UPJV. Leur regroupement en UE au choix,
// les crédits individuels, capacités et horaires sont propres à la simulation.
export const parcoursM2 = [
  {
    id: 1,
    nomParcours: "IDD",
    intituleParcours: "Ingénierie des données et de la décision",
    maquetteUrl:
      "https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-ingenierie-donnees-decision-m2",
    specialite: 4,
    options: [10, 12, 8, 9],
  },
  {
    id: 2,
    nomParcours: "ITD",
    intituleParcours: "Ingénierie de la transformation digitale",
    maquetteUrl:
      "https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-ingenierie-transformation-digitale-m2",
    specialite: 5,
    options: [6, 7, 8, 9],
  },
  {
    id: 3,
    nomParcours: "OSIE",
    intituleParcours: "Organisation des systèmes d’information de l’entreprise",
    maquetteUrl:
      "https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-organisation-systemes-dinformation-lentreprise-m2",
    specialite: 11,
    options: [13, 7, 14, 9],
  },
] as const

export function decrire<T extends Parcours>(p: T) {
  const fiche = parcoursM2.find((f) => f.id === p.id)
  if (!fiche) throw Error("Fiche MIAGE manquante")
  return {
    ...p,
    intituleParcours: fiche.intituleParcours,
    maquetteUrl: fiche.maquetteUrl,
  }
}

export const troncCommun = [1, 2, 3] as const

// Une ressource partagée entre parcours conserve le même identifiant.
// Chaque entrée contient son code, son intitulé et les paramètres fictifs du TD.
export const ressources: Record<
  number,
  [string, string, number, string, number?]
> = {
  1: ["BC04_C04_R01_MIAGE2", "Conduite de projet agile", 6, "Lun 08h"],
  2: ["BC04_C06_R01_MIAGE2", "Normes de qualité et Green IT", 6, "Mar 08h"],
  3: ["BC03_C04_R01_MIAGE2", "Stratégie d’entreprise", 3, "Mer 08h"],
  4: ["BC06_C02_R01_IDD", "Analyse et fouille de données", 6, "Jeu 08h"],
  5: ["BC05_C02_R05_ITD", "Architectures microservices", 6, "Jeu 08h"],
  6: [
    "BC05_C05_R04_ITD",
    "Développer des applications 3D et VR",
    6,
    "Lun 14h",
    1,
  ],
  7: ["BC05_C02_R04_OSIE_ITD", "Architectures en couches", 6, "Mar 14h"],
  8: [
    "BC05_C07_R03_ITD_IDD",
    "Intégrer des API d’IA dans une application",
    3,
    "Mer 14h",
  ],
  9: ["BC03_C02_R01_MIAGE2", "Outils de gestion", 3, "Lun 14h"],
  10: ["BC06_C03_R01_IDD", "Machine Learning", 6, "Ven 14h"],
  11: ["BC03_C03_R01_OSIE", "Audit des SI", 6, "Jeu 08h"],
  12: ["BC03_C05_R02_IDD", "Outils pour la BI", 6, "Mar 14h"],
  13: ["BC04_C03_R02_OSIE", "Conduite du changement", 6, "Jeu 14h"],
  14: ["BC05_C01_R02_OSIE", "Workflows", 3, "Ven 08h"],
}
