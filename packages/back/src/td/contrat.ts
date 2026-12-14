import { openapi } from "../openapi"
const parcoursM2 = {
  type: "object",
  properties: {
    ...openapi.components.schemas.Parcours.properties,
    nomParcours: { type: "string", enum: ["IDD", "ITD", "OSIE"] },
    anneeFormation: { type: "integer", enum: [2] },
    intituleParcours: { type: "string" },
    maquetteUrl: { type: "string", format: "uri" },
  },
}
const id = {
  name: "id",
  in: "path",
  required: true,
  schema: { type: "integer", minimum: 1 },
}
const entier = { type: "integer", minimum: 1 }
const liste = { type: "array", items: entier, uniqueItems: true }
const json = (schema: object) => ({ "application/json": { schema } })
const unite = {
  type: "object",
  properties: {
    id: entier,
    numeroUe: { type: "string", example: "BC05_C07_R03_ITD_IDD" },
    intitule: { type: "string" },
    ects: entier,
    obligatoire: { type: "boolean" },
    creneau: { type: "string" },
    capacite: { ...entier, nullable: true },
    placesRestantes: { type: "integer", minimum: 0, nullable: true },
  },
}
const ues = { type: "array", items: unite }
const properties = { parcoursId: entier, version: entier, optionIds: liste }
const dossier = {
  type: "object",
  properties: {
    ...properties,
    etudiant: openapi.components.schemas.Etudiant,
    ues,
  },
}
const error = (description: string) => ({
  description,
  content: json({
    type: "object",
    properties: {
      error: { type: "string" },
      code: { type: "string" },
      ueIds: liste,
    },
  }),
})
const lecture = (summary: string, schema: object) => ({
  summary,
  parameters: [id],
  responses: {
    200: { description: summary, content: json(schema) },
    400: error("Identifiant invalide"),
    404: error("Ressource absente"),
  },
})
const get = openapi.paths
export const contrat = {
  openapi: "3.0.3",
  info: {
    title: "TD · MIAGE Amiens · Inscriptions en M2",
    version: "1.1.0",
    description:
      "Extrait des parcours IDD, ITD et OSIE. Les options, crédits par enseignement, créneaux, places et dossiers sont fictifs.",
  },
  paths: {
    "/api/etudiants": { get: get["/api/etudiants"].get },
    "/api/etudiants/{id}": { get: get["/api/etudiants/{id}"].get },
    "/api/parcours": {
      get: {
        summary: "Parcours de M2 en présentiel",
        responses: {
          200: {
            description: "Parcours",
            content: json({ type: "array", items: parcoursM2 }),
          },
        },
      },
    },
    "/api/parcours/{id}": { get: lecture("Parcours de M2", parcoursM2) },
    "/api/parcours/{id}/inscrits": {
      get: get["/api/parcours/{id}/inscrits"].get,
    },
    "/api/parcours/{id}/ues": { get: get["/api/parcours/{id}/ues"].get },
    "/api/parcours/{id}/programme": {
      get: lecture("Programme et places disponibles", {
        type: "object",
        properties: {
          parcours: parcoursM2,
          ectsRequis: entier,
          ues,
        },
      }),
    },
    "/api/etudiants/{id}/inscription": {
      get: lecture("Inscription enregistrée", dossier),
      put: {
        summary: "Confirmer le parcours et toutes les options",
        parameters: [id],
        requestBody: {
          required: true,
          content: json({
            type: "object",
            properties,
            required: Object.keys(properties),
            additionalProperties: false,
            example: { version: 1, parcoursId: 2, optionIds: [6, 8] },
          }),
        },
        responses: {
          200: {
            description: "Inscription enregistrée",
            content: json(dossier),
          },
          400: error("FORMAT"),
          404: error("Dossier ou parcours absent"),
          409: error("OPTION_COMPLETE ou VERSION_OBSOLETE"),
          422: error("ECTS, HORAIRE ou OPTION_INVALIDE"),
          503: error("Indisponibilité simulée"),
        },
      },
    },
  },
}
