import { decrire } from "./maquette"
import { swaggerPage } from "../openapi"
import {
  getAllParcours,
  getParcoursById,
  getParcoursWithInscrits,
} from "../server/services/parcours/parcours.service"
import {
  getAllEtudiants,
  getEtudiantById,
} from "../server/services/etudiant/etudiants.service"
import { getUesForParcours } from "../server/services/ue/ue.service"
import { contrat } from "./contrat"
import { confirmer, inscription, programme, Refus } from "./inscription"

function json(value: unknown, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store" },
  })
}
function handle(read: (id: number, req: Request) => unknown) {
  return async (req: Request & { params: { id: string } }) => {
    try {
      const raw = req.params.id
      if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw)))
        throw new Refus(400, "FORMAT", "Identifiant invalide.")
      const result = await read(Number(raw), req)
      if (result == null)
        throw new Refus(404, "ABSENT", "Ressource introuvable.")
      return json(result)
    } catch (e) {
      if (e instanceof Refus)
        return json(
          { error: e.message, code: e.code, ueIds: e.ueIds },
          e.status,
        )
      console.error(e)
      return json({ error: "Erreur interne.", code: "INTERNE", ueIds: [] }, 500)
    }
  }
}
export function start(port: number, slow = false) {
  return Bun.serve({
    port,
    hostname: "127.0.0.1",
    development: false,
    routes: {
      "/docs": () =>
        new Response(swaggerPage, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
      "/openapi.json": () => json(contrat),
      "/api/etudiants": { GET: () => json(getAllEtudiants()) },
      "/api/etudiants/:id": { GET: handle(getEtudiantById) },
      "/api/parcours": { GET: () => json(getAllParcours().map(decrire)) },
      "/api/parcours/:id": {
        GET: handle((id) => {
          const p = getParcoursById(id)
          return p && decrire(p)
        }),
      },
      "/api/parcours/:id/inscrits": {
        GET: handle((id) => {
          const p = getParcoursWithInscrits(id)
          return p && decrire(p)
        }),
      },
      "/api/parcours/:id/ues": {
        GET: handle((id) => getParcoursById(id) && getUesForParcours(id)),
      },
      "/api/parcours/:id/programme": {
        GET: handle(async (id) => {
          if (slow) await Bun.sleep(id === 2 ? 2800 : id === 1 ? 1400 : 150)
          return programme(id)
        }),
      },
      "/api/etudiants/:id/inscription": {
        GET: handle(inscription),
        PUT: handle(async (id, req) => {
          const body = await req.json().catch(() => null)
          if (slow) await Bun.sleep(1200)
          if (req.headers.get("X-TD-Panne") === "1")
            throw new Refus(
              503,
              "INDISPONIBLE",
              "Service temporairement indisponible.",
            )
          return confirmer(id, body)
        }),
      },
    },
    fetch: () =>
      json(
        {
          code: "ABSENT",
          error: "Route non disponible dans ce TD.",
          ueIds: [],
        },
        404,
      ),
  })
}
