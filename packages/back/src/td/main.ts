import { reglageInitial } from "./reseau"

let reglage
try {
  reglage = reglageInitial(Bun.argv.slice(2))
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
}

// Initialiser la variable AVANT l'import du singleton SQLite du dépôt.
process.env.DATABASE_PATH = ":memory:"
const { seed } = await import("./seed")
const { start } = await import("./server")
seed()
const server = start(Number(process.env.PORT ?? 3001), reglage)
console.log("TD en mémoire · documentation " + server.url + "docs")
if (reglage.actif)
  console.log(
    reglage.decale
      ? "API · délais variables selon le parcours"
      : `API · +${reglage.delaiMs / 1000} s par requête`,
  )
console.log("Réglage du réseau · " + server.url + "reseau")
