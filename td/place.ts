// Jouer Sam avec les mêmes routes HTTP que le front.
const base = "http://127.0.0.1:" + (process.env.PORT || 3001)
const url = base + "/api/etudiants/2/inscription"
const r = await fetch(url)
if (!r.ok) throw Error("Lancez le serveur du TD avec bun run td:back.")
const sam = await r.json()
if (sam.etudiant?.email !== "sam@example.test")
  throw Error("Jeu de données du TD absent.")
const libere = Bun.argv.includes("--liberer")
const choix = libere
  ? { parcoursId: 1, optionIds: [12, 9] }
  : { parcoursId: 2, optionIds: [6, 8] }
const res = await fetch(url, {
  method: "PUT",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ ...choix, version: sam.version }),
})
if (!res.ok) {
  console.error(await res.json())
  process.exitCode = 1
} else
  console.log(
    libere
      ? "Sam est revenu en IDD."
      : "Sam occupe la dernière place en 3D et VR en ITD.",
  )
