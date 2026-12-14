import { db, initDatabase } from "../server/db"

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
 INSERT INTO parcours(id,nomParcours) VALUES (1,'IDD'),(2,'ITD'),(3,'Web');
 INSERT INTO etudiants(id,prenom,nom,email,parcours_id) VALUES
 (1,'Alice','Martin','alice@example.test',1),(2,'Sam','Durand','sam@example.test',1),
 (3,'Lina','Petit','lina@example.test',2);
 INSERT INTO dossiers(etudiant_id) VALUES (1),(2),(3);
 `)
    const units: [string, number, string][] = [
      ["Architecture web", 6, "Lun 08h"],
      ["Bases de données", 6, "Mar 08h"],
      ["Anglais", 3, "Mer 08h"],
      ["Statistiques", 6, "Jeu 08h"],
      ["Systèmes distribués", 6, "Jeu 08h"],
      ["Cybersécurité", 6, "Lun 14h"],
      ["Cloud computing", 6, "Mar 14h"],
      ["UX Design", 3, "Mer 14h"],
      ["Intelligence artificielle", 3, "Lun 14h"],
      ["Machine learning", 6, "Ven 14h"],
      ["Accessibilité", 6, "Jeu 08h"],
      ["Design d’interface", 3, "Ven 08h"],
    ]
    units.forEach(([title, ects], i) => {
      db.run("INSERT INTO ues(id,numeroUe,intitule) VALUES (?,?,?)", [
        i + 1,
        "UE" + (101 + i),
        title,
      ])
      db.run("INSERT INTO credits VALUES (?,?)", [i + 1, ects])
    })
    const programs = [
      [1, 2, 3, 4, 10, 7, 8, 9],
      [1, 2, 3, 5, 6, 7, 8, 9],
      [1, 2, 3, 11, 7, 10, 12, 9],
    ]
    programs.forEach((ids, i) =>
      ids.forEach((id, j) => {
        db.run("INSERT INTO ue_parcours(ue_id,parcours_id) VALUES (?,?)", [
          id,
          i + 1,
        ])
        db.run("INSERT INTO offre VALUES (?,?,?,?,?)", [
          i + 1,
          id,
          j < 4 ? 1 : 0,
          units[id - 1]![2],
          id === 6 ? 1 : null,
        ])
      }),
    )
    db.exec(
      "INSERT INTO choix VALUES (1,1,10),(1,1,8),(2,1,7),(2,1,9),(3,2,7),(3,2,8)",
    )
  })()
}
