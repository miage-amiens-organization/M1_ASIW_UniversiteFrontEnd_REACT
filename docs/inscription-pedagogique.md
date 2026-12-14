# MIAGE Amiens · Modifier une inscription en M2

Je travaille à la scolarité. Je veux pouvoir changer le parcours d’un étudiant ou simplement modifier ses options. Alice, par exemple, voudrait passer d’IDD à ITD sans perdre son cours sur les API d’IA.

Avant de confirmer ou d’annuler, je veux voir ce qui change et ce qui bloque. Après validation, les listes d’inscrits et les effectifs par parcours doivent être à jour.

## Trois situations à tester

1. **La dernière place** · Je coche 3D et VR pour Alice. Au même moment, un collègue prend la dernière place pour Sam. Je vois quoi quand je valide?
2. **Le réseau ralentit** · Que puis-je faire dès l’ouverture du dossier ? Quels mécanismes on peut avoir pour réduire les temps de chargement?
3. **Deux onglets** · Je modifie le dossier d’Alice dans deux onglets. Que se passe-t-il si je valide les deux versions l’une après l’autre ?

## Règles d’inscription

- Un semestre vaut **30 ECTS** dont 21 obligatoires et 9 au choix. Deux UE ne peuvent pas occuper le même créneau.
- Les options compatibles sont conservées. Les places sont limitées par option. Un étudiant peut garder sa place dans une option complète de son parcours.
- Annuler laisse le dossier intact. En cas de refus, l’agent doit pouvoir corriger sa demande sans perdre les choix encore valables.

## Démarrage

Conservez votre projet React. Lancez le backend depuis la branche `td/inscription-pedagogique` dans un dossier séparé et le front depuis votre projet habituel.

| Terminal | Commande | Usage |
| --- | --- | --- |
| 1 | `bun run td:back` | API du TD sur le port 3001 |
| 2 | `bun run dev:front` | Votre application sur le port 3000 |

Arrêtez le serveur CRUD habituel avant le lancement. Utilisez les URL relatives `/api/…` via Vite. [Swagger](http://127.0.0.1:3001/docs) et [le contrat JSON](http://127.0.0.1:3001/openapi.json) sont disponibles. Chaque poste dispose de sa propre base fictive. Relancer le serveur du TD rétablit les trois dossiers initiaux. Rechargez alors la page. Votre fichier SQLite habituel reste intact.

`bun run td:back --lent 3` ajoute 3 secondes à chaque requête de l’API. Remplacez 3 par la durée voulue de 0,1 à 5 s. Le [réglage du réseau](http://127.0.0.1:3001/reseau) permet de modifier ce délai sans redémarrage. Sans durée, `--lent` utilise des délais variables selon le parcours.

## Contrat HTTP

Ce serveur expose les lectures utiles au TD. La seule écriture sur les dossiers est la confirmation d’une inscription.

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

| Statut | Code | Situation |
| --- | --- | --- |
| 400 | FORMAT | Corps incorrect ou identifiants en double |
| 404 | DOSSIER_INCONNU, PARCOURS_INCONNU | Ressource inconnue |
| 422 | ECTS, HORAIRE, OPTION_INVALIDE | Choix incompatible avec les règles |
| 409 | OPTION_COMPLETE | Capacité atteinte |
| 409 | VERSION_OBSOLETE | Le dossier a changé depuis sa lecture |
| 503 | INDISPONIBLE | Service temporairement indisponible |

Pour simuler une interruption avant écriture, envoyez l’en-tête `X-TD-Panne: 1` sur un PUT. Retirez-le pour la tentative suivante. La commande `bun run td:test` vérifie le serveur sur une autre base en mémoire.

## Les trois parcours en présentiel

Après le M1 commun, la [MIAGE d’Amiens](<https://miage-amiens.fr/wp-content/uploads/2026/01/Presentation-MIAGE-2026_27.pdf>) propose trois parcours de M2 en présentiel. Chaque lien renvoie à la maquette UPJV.

| Parcours | Intitulé | Exemples présents dans le TD |
| --- | --- | --- |
| [IDD](https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-ingenierie-donnees-decision-m2) | Ingénierie des données et de la décision | Machine Learning, analyse et fouille de données, outils pour la BI |
| [ITD](https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-ingenierie-transformation-digitale-m2) | Ingénierie de la transformation digitale | Architectures microservices, applications 3D et VR |
| [OSIE](https://www.u-picardie.fr/formation/catalogue/master-methodes-informatiques-appliquees-gestion-entreprises/master-organisation-systemes-dinformation-lentreprise-m2) | Organisation des systèmes d’information de l’entreprise | Audit des SI, conduite du changement, workflows |

**Simulation pédagogique.** Les 14 ressources sont extraites des maquettes. Leurs codes et leurs rattachements aux parcours reprennent le catalogue. Le TD appelle ces ressources « UE » et leur attribue des règles fictives pour un semestre de 30 ECTS. La répartition entre les 21 crédits imposés et les 9 crédits au choix, les horaires, les capacités et les dossiers sont inventés pour l’exercice.
