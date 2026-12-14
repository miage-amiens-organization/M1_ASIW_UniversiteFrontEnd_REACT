import { test, expect, afterAll, spyOn } from "bun:test"
import { reglageInitial } from "../packages/back/src/td/reseau"
process.env.DATABASE_PATH = ":memory:"
const { seed } = await import("../packages/back/src/td/seed")
const { start } = await import("../packages/back/src/td/server")
const { db } = await import("../packages/back/src/server/db")
seed()
const server = start(0)
afterAll(() => {
  server.stop(true)
  db.close()
})
const api = (path: string, init?: RequestInit) =>
  fetch(new URL(path, server.url), init)
const get = async (path: string) => (await api(path)).json()
const url = (id: number) => "/api/etudiants/" + id + "/inscription"
const read = (id: number) => get(url(id))
const optionVR = async () =>
  (await get("/api/parcours/2/programme")).ues.find(
    (u: { id: number }) => u.id === 6,
  )
const put = (id: number, body: unknown, fail = false) =>
  api(url(id), {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(fail ? { "X-TD-Panne": "1" } : {}),
    },
    body: JSON.stringify(body),
  })
const cible = { parcoursId: 2, optionIds: [6, 8], version: 1 }
test("MIAGE Amiens · trois parcours de M2 et des ressources réellement partagées", async () => {
  const parcours = await get("/api/parcours")
  expect(parcours.map((p: { nomParcours: string }) => p.nomParcours)).toEqual([
    "IDD",
    "ITD",
    "OSIE",
  ])
  for (const p of parcours) {
    expect(p.anneeFormation).toBe(2)
    expect(p.maquetteUrl).toStartWith("https://www.u-picardie.fr/")
    const detail = await get("/api/parcours/" + p.id + "/programme")
    expect(detail.parcours).toEqual(p)
    expect(detail.ues).toHaveLength(8)
    const obligatoires = detail.ues.filter(
      (u: { obligatoire: boolean }) => u.obligatoire,
    )
    expect(
      obligatoires.reduce(
        (sum: number, u: { ects: number }) => sum + u.ects,
        0,
      ),
    ).toBe(21)
    const codes = detail.ues.map((u: { numeroUe: string }) => u.numeroUe)
    expect(codes.includes("BC05_C07_R03_ITD_IDD")).toBe(
      p.nomParcours !== "OSIE",
    )
    expect(codes.includes("BC05_C02_R04_OSIE_ITD")).toBe(
      p.nomParcours !== "IDD",
    )
    expect(codes.includes("BC03_C03_R01_OSIE")).toBe(p.nomParcours === "OSIE")
  }
  for (const id of [1, 2, 3]) {
    const dossier = await read(id)
    expect(
      dossier.ues.reduce((sum: number, u: { ects: number }) => sum + u.ects, 0),
    ).toBe(30)
  }
  expect((await optionVR()).numeroUe).toBe("BC05_C05_R04_ITD")
})
test("Lina conserve Architectures en couches en passant en OSIE puis revient en ITD", async () => {
  const initial = await read(3)
  const r = await put(3, {
    parcoursId: 3,
    optionIds: [7, 14],
    version: initial.version,
  })
  expect(r.status).toBe(200)
  const next = await r.json()
  expect(next.ues.map((u: { id: number }) => u.id)).toEqual([
    1, 2, 3, 7, 11, 14,
  ])
  expect(
    (
      await put(3, {
        parcoursId: 2,
        optionIds: initial.optionIds,
        version: next.version,
      })
    ).status,
  ).toBe(200)
})
test("Swagger, catalogue et erreurs HTTP", async () => {
  expect(
    (await get("/openapi.json")).paths["/api/etudiants/{id}/inscription"].put
      .responses["409"],
  ).toBeTruthy()
  expect((await api("/api/parcours/2x/programme")).status).toBe(400)
  expect((await api("/api/parcours/99/programme")).status).toBe(404)
  expect((await api(url(99))).status).toBe(404)
  expect((await api(url(1), { method: "PUT", body: "{" })).status).toBe(400)
  expect(
    (await api("/api/etudiants/1", { method: "PUT", body: "{}" })).ok,
  ).toBeFalse()
})
test("les refus conservent le dossier et les places", async () => {
  const initial = await read(1)
  for (const [ids, status, code] of [
    [[6, 6], 400, "FORMAT"],
    [["6", 8], 400, "FORMAT"],
    [[6], 422, "ECTS"],
    [[6, 9], 422, "HORAIRE"],
    [[10, 8], 422, "OPTION_INVALIDE"],
    [[1, 8], 422, "OPTION_INVALIDE"],
  ] as const) {
    const r = await put(1, { ...cible, optionIds: ids })
    expect(r.status).toBe(status)
    expect((await r.json()).code).toBe(code)
  }
  expect((await put(1, cible, true)).status).toBe(503)
  expect(await read(1)).toEqual(initial)
  expect((await optionVR()).placesRestantes).toBe(1)
})
test("une panne SQL après le transfert annule aussi le changement de parcours", async () => {
  const initial = await read(1)
  db.exec(
    "CREATE TRIGGER panne BEFORE INSERT ON choix BEGIN SELECT RAISE(ABORT,'test rollback'); END",
  )
  const log = spyOn(console, "error").mockImplementation(() => {})
  try {
    expect((await put(1, cible)).status).toBe(500)
  } finally {
    log.mockRestore()
    db.exec("DROP TRIGGER panne")
  }
  expect(await read(1)).toEqual(initial)
})
test("Sam prend la place, Alice conserve son dossier, corrige puis confirme", async () => {
  const alice = await read(1),
    sam = await read(2)
  try {
    expect((await optionVR()).placesRestantes).toBe(1)
    expect((await put(2, { ...cible, version: sam.version })).status).toBe(200)
    expect((await optionVR()).placesRestantes).toBe(0)
    const r = await put(1, { ...cible, version: alice.version })
    expect(r.status).toBe(409)
    expect(await r.json()).toMatchObject({
      code: "OPTION_COMPLETE",
      ueIds: [6],
    })
    expect(await read(1)).toEqual(alice)
    const replacement = { ...cible, optionIds: [7, 8], version: alice.version }
    expect((await put(1, replacement)).status).toBe(200)
    expect((await read(1)).optionIds).toEqual([7, 8])
    expect((await get("/api/parcours/2/inscrits")).inscrits).toHaveLength(3)
    expect((await get("/api/parcours/1/inscrits")).inscrits).toHaveLength(0)
    expect((await (await put(1, replacement)).json()).code).toBe(
      "VERSION_OBSOLETE",
    )
    expect((await put(2, { ...cible, version: sam.version + 1 })).status).toBe(
      200,
    )
  } finally {
    for (const d of [alice, sam])
      expect(
        (
          await put(d.etudiant.id, {
            parcoursId: d.parcoursId,
            optionIds: d.optionIds,
            version: (await read(d.etudiant.id)).version,
          })
        ).status,
      ).toBe(200)
  }
  expect((await optionVR()).placesRestantes).toBe(1)
})
test("deux confirmations concurrentes, un seul succès", async () => {
  const dossiers = await Promise.all([read(1), read(2)])
  const rs = await Promise.all(
    dossiers.map((d) => put(d.etudiant.id, { ...cible, version: d.version })),
  )
  expect(rs.map((r) => r.status).sort()).toEqual([200, 409])
  const loser = rs.findIndex((r) => r.status === 409)
  expect((await rs[loser]!.json()).code).toBe("OPTION_COMPLETE")
  expect(await read(loser + 1)).toEqual(dossiers[loser])
  expect((await optionVR()).placesRestantes).toBe(0)
  const d = dossiers[1 - loser]
  await put(d.etudiant.id, {
    parcoursId: d.parcoursId,
    optionIds: d.optionIds,
    version: d.version + 1,
  })
})

test("réseau réglable à chaud, sans perdre les choix ni la version", async () => {
  const path = "/reseau/config"
  const changer = (body: unknown) =>
    api(path, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
  const config = await get(path)
  expect(config.actif).toBe(false)
  expect(await (await api("/reseau")).text()).toContain("Ralentir l’API")
  const avant = await read(1)
  try {
    const lent = { actif: true, delaiMs: 200, decale: false }
    expect((await changer(lent)).status).toBe(200)
    expect((await get(path)).delais).toEqual({
      IDD: 200,
      ITD: 200,
      OSIE: 200,
      autres: 200,
    })
    for (const delaiMs of [-1, 0, "50", null, 5001, 201]) {
      expect((await changer({ ...lent, delaiMs })).status).toBe(400)
    }
    expect((await get(path)).delaiMs).toBe(200)
    const debut = performance.now()
    const resultats = await Promise.all(
      [get("/api/parcours"), put(1, cible, true), read(1)].map(async (p) => {
        const reponse = await p
        expect(performance.now() - debut).toBeGreaterThanOrEqual(180)
        return reponse
      }),
    )
    expect(resultats[1].status).toBe(503)
    expect(resultats[2]).toEqual(avant)
    await changer({ ...lent, decale: true, delaiMs: 500 })
    const ordre: number[] = []
    const lecture = async (id: number) => {
      await get("/api/parcours/" + id + "/programme")
      ordre.push(id)
    }
    await Promise.all([lecture(2), lecture(1), lecture(3)])
    expect(ordre).toEqual([3, 1, 2])
  } finally {
    await changer(config)
  }
  expect(await get(path)).toEqual(config)
  expect(await read(1)).toEqual(avant)
})

test("--lent avec une durée fixe ralentit toutes les lectures et écritures", async () => {
  expect(reglageInitial([]).actif).toBe(false)
  expect(reglageInitial(["--lent"]).decale).toBe(true)
  expect(reglageInitial(["--lent=1,5"]).delaiMs).toBe(1500)
  expect(reglageInitial(["--lent", "0.1"]).delaiMs).toBe(100)
  expect(reglageInitial(["--lent", "5"]).delaiMs).toBe(5000)
  for (const valeur of ["-1", "0", "0.01", "5.1", "3s", "abc", ""])
    expect(() => reglageInitial(["--lent", valeur])).toThrow()
  const autre = start(0, reglageInitial(["--lent", "3"]))
  try {
    const r = await (await fetch(new URL("/reseau/config", autre.url))).json()
    expect(r.delais).toEqual({ ITD: 3000, IDD: 3000, OSIE: 3000, autres: 3000 })
  } finally {
    autre.stop(true)
  }
})

test("--lent conserve ses délais et reste indépendant des autres serveurs", async () => {
  const autre = start(0, true)
  try {
    const reglages = await (
      await fetch(new URL("/reseau/config", autre.url))
    ).json()
    expect(reglages.delais).toEqual({
      ITD: 2800,
      IDD: 1400,
      OSIE: 150,
      autres: 1200,
    })
    expect((await get("/reseau/config")).actif).toBe(false)
  } finally {
    autre.stop(true)
  }
})
