# MIAGE Amiens · Modifier une inscription en M2

Alice prépare son M2 à Amiens. Son dossier indique IDD. Elle envisage ITD et souhaite garder le cours sur les API d’IA. Lina, déjà en ITD, hésite entre ce parcours et OSIE. La scolarité veut connaître les enseignements conservés, retirés et ajoutés avant confirmation. Il faut aussi pouvoir changer ses options dans son parcours actuel.

## Les trois parcours en présentiel

Après le M1 commun, la [MIAGE d’Amiens](<https://miage-amiens.fr/wp-content/uploads/2026/01/Presentation-MIAGE-2026_27.pdf>) propose trois parcours de M2 en présentiel. Chaque lien renvoie à la maquette UPJV.

| Parcours | Intitulé | Exemples présents dans le TD |
| --- | --- | --- |
| [IDD](https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-ingenierie-donnees-decision-m2) | Ingénierie des données et de la décision | Machine Learning, analyse et fouille de données, outils pour la BI |
| [ITD](https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-ingenierie-transformation-digitale-m2) | Ingénierie de la transformation digitale | Architectures microservices, applications 3D et VR |
| [OSIE](https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-organisation-systemes-dinformation-lentreprise-m2) | Organisation des systèmes d’information de l’entreprise | Audit des SI, conduite du changement, workflows |

**Simulation pédagogique.** Les 14 ressources sont extraites des maquettes. Leurs codes et leurs rattachements aux parcours reprennent le catalogue. Le TD appelle ces ressources « UE » et leur attribue des règles fictives pour un semestre de 30 ECTS. La répartition entre les 21 crédits imposés et les 9 crédits au choix, les horaires, les capacités et les dossiers sont inventés pour l’exercice.

## Démarrage

Conservez votre front. Récupérez les ajouts du TD dans votre branche de travail. Depuis la racine du dépôt, lancez `bun install --frozen-lockfile`, puis ouvrez deux terminaux.

| Terminal | Commande | Usage |
| --- | --- | --- |
| 1 | `bun run td:back` | API du TD sur le port 3001 |
| 2 | `bun run dev:front` | Votre application sur le port 3000 |

Arrêtez le serveur CRUD habituel avant le lancement. Utilisez les URL relatives `/api/…` via Vite. [Swagger](http://127.0.0.1:3001/docs) et [le contrat JSON](http://127.0.0.1:3001/openapi.json) sont disponibles. Chaque poste dispose de sa propre base fictive. Relancer le serveur du TD rétablit les trois dossiers initiaux. Rechargez alors la page. Votre fichier SQLite habituel reste intact.

## Travail demandé

1. Ouvrez la fiche d’un étudiant et affichez son inscription. Comparez avec le parcours de son choix. Les UE obligatoires sont imposées. Conservez les options compatibles et signalez les autres.
2. Permettez la modification des options. Affichez les crédits et les conflits. Il faut exactement 30 ECTS et aucun chevauchement de créneaux. Deux créneaux sont incompatibles quand leurs libellés sont identiques.
3. Présentez un bilan des changements. Annuler laisse l’inscription intacte. Confirmer enregistre l’ensemble. Montrez le résultat dans la fiche et les listes d’inscrits sans rechargement manuel.
4. Si la confirmation échoue, indiquez comment continuer. Préservez les choix encore valables. L’utilisateur doit toujours savoir quelle inscription est enregistrée.
5. Montrez vos tests du transfert, de l’annulation et d’une correction après refus. Préparez une explication d’un choix d’architecture en vous appuyant sur votre code.

## Contrat HTTP

Ce serveur expose les lectures utiles au TD. La seule écriture disponible est la confirmation d’une inscription.

| Requête | Résultat |
| --- | --- |
| GET /api/etudiants | Alice (1), Sam (2), Lina (3) |
| GET /api/parcours | IDD (1), ITD (2), OSIE (3) |
| GET /api/etudiants/1/inscription | etudiant, parcoursId, version, optionIds, ues réellement suivies |
| GET /api/parcours/2/programme | parcours, ectsRequis, ues proposées |
| GET /api/parcours/2/inscrits | parcours avec sa liste inscrits |
| PUT /api/etudiants/1/inscription | inscription complète après validation |

Chaque parcours fournit son sigle dans `nomParcours`, son intitulé dans `intituleParcours` et le lien vers la maquette dans `maquetteUrl`. Les trois parcours ont `anneeFormation = 2`.

Chaque UE du programme fournit `id`, `numeroUe`, `intitule`, `ects`, `obligatoire`, `creneau`, `capacite` et `placesRestantes`. Une capacité et un nombre de places à `null` indiquent une absence de limite. Une option complète peut être conservée par son titulaire dans le même parcours. Consulter un programme ne réserve aucune place.

Exemple de confirmation pour Alice vers ITD, avec les enseignements « Architectures en couches » et « Intégrer des API d’IA dans une application ». Transmettez la version du dossier lu et la liste complète des options choisies, sans les UE obligatoires.

```json
{ "parcoursId": 2, "optionIds": [7, 8], "version": 1 }
```

Le serveur renvoie 200 et la nouvelle version, ou une erreur structurée avec `code`, `error` et `ueIds`. Les refus de validation laissent l’inscription inchangée.

| Statut | Code | Situation |
| --- | --- | --- |
| 400 | FORMAT | Corps incorrect ou identifiants en double |
| 404 | DOSSIER_INCONNU, PARCOURS_INCONNU | Ressource inconnue |
| 422 | ECTS, HORAIRE, OPTION_INVALIDE | Choix incompatible avec les règles |
| 409 | OPTION_COMPLETE | Capacité atteinte |
| 409 | VERSION_OBSOLETE | Le dossier a changé depuis sa lecture |
| 503 | INDISPONIBLE | Service temporairement indisponible |

## Essais à réaliser une fois le parcours nominal terminé

- Ouvrez deux dossiers dans deux onglets. Préparez pour Alice et Sam la même demande en ITD avec « Développer des applications 3D et VR » et « Intégrer des API d’IA dans une application ». Confirmez d’abord Sam. Essayez ensuite de terminer l’inscription d’Alice.
- Faites passer Lina d’ITD à OSIE en conservant « Architectures en couches ». Vérifiez que le récapitulatif correspond à son inscription personnelle.
- Ouvrez deux fois le même dossier. Enregistrez une modification dans chaque onglet et expliquez le résultat.
- Relancez l’API avec `bun run td:back --lent`. Changez rapidement de destination et essayez de confirmer deux fois.
- Pour simuler une interruption avant écriture, envoyez l’en-tête `X-TD-Panne: 1` sur un PUT. Retirez-le pour la tentative suivante.

Vous pouvez vérifier le serveur indépendamment du front avec `bun run td:test`. Ces tests utilisent une autre base en mémoire.
