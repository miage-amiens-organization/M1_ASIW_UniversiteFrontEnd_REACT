import { decrire } from "./maquette"
import { db } from "../server/db"
import { getEtudiantById } from "../server/services/etudiant/etudiants.service"
import { getParcoursById } from "../server/services/parcours/parcours.service"

export class Refus extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public ueIds: number[] = [],
  ) {
    super(message)
  }
}
type Unite = {
  id: number
  numeroUe: string
  intitule: string
  ects: number
  obligatoire: boolean
  creneau: string
  capacite: number | null
  placesRestantes: number | null
}
export type Choix = { parcoursId: number; optionIds: number[]; version: number }
function entier(x: unknown): x is number {
  return typeof x === "number" && Number.isSafeInteger(x) && x > 0
}
export function verifier(data: unknown): Choix {
  const x = data as Partial<Choix>
  if (
    !x ||
    !entier(x.parcoursId) ||
    !entier(x.version) ||
    !Array.isArray(x.optionIds) ||
    !x.optionIds.every(entier) ||
    new Set(x.optionIds).size !== x.optionIds.length ||
    Object.keys(x).length !== 3
  )
    throw new Refus(
      400,
      "FORMAT",
      "Envoyez parcoursId, version et optionIds sans doublons.",
    )
  return x as Choix
}
export function programme(id: number) {
  const parcours = getParcoursById(id)
  if (!parcours)
    throw new Refus(404, "PARCOURS_INCONNU", "Parcours introuvable.")
  const ues = db
    .query<Unite, [number]>(
      `SELECT u.id,u.numeroUe,u.intitule,c.ects,o.obligatoire,o.creneau,o.capacite,
 o.capacite-(SELECT count(*) FROM choix x WHERE x.parcours_id=o.parcours_id AND x.ue_id=u.id) AS placesRestantes
 FROM offre o JOIN ues u ON u.id=o.ue_id JOIN credits c ON c.ue_id=u.id
 WHERE o.parcours_id=? ORDER BY u.id`,
    )
    .all(id)
    .map((u) => ({ ...u, obligatoire: Boolean(u.obligatoire) }))
  return { parcours: decrire(parcours), ectsRequis: 30, ues }
}
export function inscription(id: number) {
  const etudiant = getEtudiantById(id)
  const dossier = db
    .query<{ version: number }, [number]>(
      "SELECT version FROM dossiers WHERE etudiant_id=?",
    )
    .get(id)
  if (!etudiant?.parcours_id || !dossier)
    throw new Refus(404, "DOSSIER_INCONNU", "Inscription introuvable.")
  const optionIds = db
    .query<{ ue_id: number }, [number]>(
      "SELECT ue_id FROM choix WHERE etudiant_id=? ORDER BY ue_id",
    )
    .all(id)
    .map((x) => x.ue_id)
  const parcoursId = etudiant.parcours_id
  const ues = programme(parcoursId).ues.filter(
    (u) => u.obligatoire || optionIds.includes(u.id),
  )
  return { etudiant, parcoursId, version: dossier.version, optionIds, ues }
}
// Aucune attente entre la relecture des places et la validation de la transaction.
const enregistrer = db.transaction((id: number, choix: Choix) => {
  const actuel = inscription(id)
  if (actuel.version !== choix.version)
    throw new Refus(
      409,
      "VERSION_OBSOLETE",
      "Cette inscription a été modifiée. Relisez le dossier.",
    )
  const { parcoursId, optionIds } = choix
  const { ues, ectsRequis } = programme(parcoursId)
  const invalides = optionIds.filter(
    (key) => !ues.some((u) => u.id === key && !u.obligatoire),
  )
  if (invalides.length)
    throw new Refus(
      422,
      "OPTION_INVALIDE",
      "Option hors programme ou obligatoire.",
      invalides,
    )
  const selection = ues.filter((u) => u.obligatoire || optionIds.includes(u.id))
  const total = selection.reduce((s, u) => s + u.ects, 0)
  if (total !== ectsRequis)
    throw new Refus(
      422,
      "ECTS",
      "Total obtenu " + total + " ECTS sur " + ectsRequis + " requis.",
    )
  const conflits = selection.filter((u) =>
    selection.some((v) => v.id !== u.id && v.creneau === u.creneau),
  )
  if (conflits.length)
    throw new Refus(
      422,
      "HORAIRE",
      "Deux UE occupent le même créneau.",
      conflits.map((u) => u.id),
    )
  const completes = selection.filter(
    (u) =>
      u.placesRestantes === 0 &&
      !(actuel.parcoursId === parcoursId && actuel.optionIds.includes(u.id)),
  )
  if (completes.length)
    throw new Refus(
      409,
      "OPTION_COMPLETE",
      "Il ne reste plus de place pour cette option.",
      completes.map((u) => u.id),
    )
  db.run("UPDATE etudiants SET parcours_id=? WHERE id=?", [parcoursId, id])
  db.run("DELETE FROM choix WHERE etudiant_id=?", [id])
  for (const ue of optionIds)
    db.run("INSERT INTO choix VALUES (?,?,?)", [id, parcoursId, ue])
  db.run("UPDATE dossiers SET version=version+1 WHERE etudiant_id=?", [id])
  return inscription(id)
})
export function confirmer(id: number, body: unknown) {
  return enregistrer.immediate(id, verifier(body))
}
