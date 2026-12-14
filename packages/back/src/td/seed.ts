import { db, initDatabase } from "../server/db"
import { parcoursM2, ressources, troncCommun } from "./maquette"

// Données du TD uniquement. Une base neuve par lancement, aucun reset sur disque.
export function seed() {
  if (
    process.env.DATABASE_PATH !== ":memory:" ||
    (db.query("PRAGMA database_list").get() as { file: string }).file !== ""
  )
    throw Error("Base mémoire requise")
  initDatabase()
  db.transaction(() => {
    db.exec(`
 CREATE TABLE credits(ue_id INTEGER PRIMARY KEY REFERENCES ues(id), ects INTEGER NOT NULL CHECK(ects>0));
 CREATE TABLE offre(
   parcours_id INTEGER NOT NULL, ue_id INTEGER NOT NULL,
   obligatoire INTEGER NOT NULL CHECK(obligatoire IN (0,1)),
   creneau TEXT NOT NULL, capacite INTEGER CHECK(capacite>0),
   PRIMARY KEY(parcours_id,ue_id),
   FOREIGN KEY(ue_id,parcours_id) REFERENCES ue_parcours(ue_id,parcours_id)
 );
 CREATE TABLE dossiers(etudiant_id INTEGER PRIMARY KEY REFERENCES etudiants(id), version INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE choix(
   etudiant_id INTEGER NOT NULL REFERENCES dossiers(etudiant_id),
   parcours_id INTEGER NOT NULL, ue_id INTEGER NOT NULL,
   PRIMARY KEY(etudiant_id,ue_id),
   FOREIGN KEY(parcours_id,ue_id) REFERENCES offre(parcours_id,ue_id)
 );
 `)
    for (const { id, nomParcours } of parcoursM2) {
      db.run(
        "INSERT INTO parcours(id,nomParcours,anneeFormation) VALUES (?,?,2)",
        [id, nomParcours],
      )
    }
    db.exec(`
 INSERT INTO etudiants(id,prenom,nom,email,parcours_id) VALUES
 (1,'Alice','Martin','alice@example.test',1),(2,'Sam','Durand','sam@example.test',1),
 (3,'Lina','Petit','lina@example.test',2);
 INSERT INTO dossiers(etudiant_id) VALUES (1),(2),(3);
 `)
    for (const [key, [code, titre, ects]] of Object.entries(ressources)) {
      const id = Number(key)
      db.run("INSERT INTO ues(id,numeroUe,intitule) VALUES (?,?,?)", [
        id,
        code,
        titre,
      ])
      db.run("INSERT INTO credits VALUES (?,?)", [id, ects])
    }
    for (const { id, specialite, options } of parcoursM2) {
      const obligatoires: number[] = [...troncCommun, specialite]
      for (const ue of [...obligatoires, ...options]) {
        const res = ressources[ue]
        if (!res) throw Error("Ressource inconnue " + ue)
        const [, , , creneau, capacite] = res
        db.run("INSERT INTO ue_parcours(ue_id,parcours_id) VALUES (?,?)", [
          ue,
          id,
        ])
        db.run("INSERT INTO offre VALUES (?,?,?,?,?)", [
          id,
          ue,
          Number(obligatoires.includes(ue)),
          creneau,
          capacite ?? null,
        ])
      }
    }
    db.exec(
      "INSERT INTO choix VALUES (1,1,10),(1,1,8),(2,1,12),(2,1,9),(3,2,7),(3,2,8)",
    )
  })()
}
