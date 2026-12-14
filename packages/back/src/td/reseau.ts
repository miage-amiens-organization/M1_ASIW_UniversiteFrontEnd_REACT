export type Reglage = { actif: boolean; delaiMs: number; decale: boolean }

function valide(value: unknown): value is Reglage {
  const r = value as Partial<Reglage> | null
  return (
    typeof r?.actif === "boolean" &&
    typeof r.decale === "boolean" &&
    typeof r.delaiMs === "number" &&
    Number.isInteger(r.delaiMs) &&
    r.delaiMs >= 100 &&
    r.delaiMs <= 5000 &&
    r.delaiMs % 100 === 0
  )
}

export function reglageInitial(args: string[]): Reglage {
  const index = args.findIndex((a) => a === "--lent" || a.startsWith("--lent="))
  const option = args[index]
  if (!option) return { actif: false, delaiMs: 2800, decale: false }
  const duree =
    option === "--lent" ? args[index + 1] : option.slice("--lent=".length)
  // Sans durée, conserver le scénario historique des réponses décalées.
  if (duree === undefined) return { actif: true, delaiMs: 2800, decale: true }
  const delaiMs = Number(duree.replace(",", ".")) * 1000
  const fixe = { actif: true, delaiMs, decale: false }
  if (!/^\d+(?:[.,]\d+)?$/.test(duree) || !valide(fixe))
    throw new Error(
      "Durée attendue entre 0,1 et 5 secondes par pas de 0,1 s. Exemple : bun run td:back --lent 3",
    )
  return fixe
}

// Un réglage par serveur. Seules les requêtes à venir sont concernées.
export function creerReseau(initial: Reglage) {
  let reglage = initial
  function delais() {
    const { actif, delaiMs, decale } = reglage
    const ms = actif ? delaiMs : 0
    return {
      ITD: ms,
      IDD: decale ? ms / 2 : ms,
      OSIE: decale ? Math.round((ms * 150) / 2800) : ms,
      autres: decale ? Math.round((ms * 1200) / 2800) : ms,
    }
  }
  function attendre(programmeId?: number) {
    const d = delais()
    const ms = [d.autres, d.IDD, d.ITD, d.OSIE][programmeId ?? 0] ?? d.autres
    if (ms > 0) return Bun.sleep(ms)
  }
  function config() {
    return { ...reglage, delais: delais() }
  }
  async function modifier(req: Request) {
    const r: unknown = await req.json().catch(() => null)
    if (!valide(r)) return false
    reglage = { actif: r.actif, delaiMs: r.delaiMs, decale: r.decale }
    return true
  }
  return { attendre, config, modifier }
}
