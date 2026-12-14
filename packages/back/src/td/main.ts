// Initialiser la variable AVANT l'import du singleton SQLite du dépôt.
process.env.DATABASE_PATH = ":memory:"
const { seed } = await import("./seed")
const { start } = await import("./server")
seed()
const server = start(
  Number(process.env.PORT ?? 3001),
  Bun.argv.includes("--lent"),
)
console.log("TD en mémoire · documentation " + server.url + "docs")
