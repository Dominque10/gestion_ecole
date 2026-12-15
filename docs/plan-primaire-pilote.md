# Plan — Adaptations pour l'école pilote n° 1 (primaire)

> Statut : **validé** par le porteur du projet le 2026-12-15 (décision D44).
> Source : réponses de l'école (`docs/pilote-1-primaire.md`). Hypothèses : H164 à H178 (`docs/hypotheses.md`).
> Périmètre : ce sont des **règles de calcul et des bulletins du M4**, que le cahier des charges veut paramétrables
> par école (CLAUDE.md §7) : rien hors V1, aucune nouvelle table. Chaque règle nouvelle est un **réglage de
> l'école** ; les écoles existantes gardent exactement leurs résultats (valeurs par défaut inchangées).

Jalon de sortie proposé :
- les bulletins **mensuel, trimestriel et annuel** d'un vrai CE2 et d'un vrai CP de l'école (noms cachés) sont
  reproduits **au centième près** par des tests (cas de référence réels, demandés depuis D19) ;
- l'école pilote est entièrement paramétrée sur un site d'essai (matières, barèmes, appréciations, frais, créneaux) ;
- `pnpm lint`, `pnpm test` et les E2E restent au vert.

## Ce qui existe déjà

Matières et coefficients par niveau ; barème du primaire sur 10 ; seuils « à partir de » (donc la partie entière) ;
moyenne annuelle = moyenne des trimestres ; décision prise au conseil ; deux créneaux d'appel ; inscription,
échéances et fournitures ; saisie des notes et de l'appel sur smartphone, même hors connexion.

## Sous-étapes

| # | Contenu | Hypothèses | Vérification |
|---|---|---|---|
| ✅ Pa | **Barème par matière** (`level_subjects.max_score`, vide = barème de l'école), moyenne de matière affichée sur son barème ; **moyenne générale en points** (nouveau réglage : total des points ÷ somme des coefficients) ; **matière non notée** (`level_subjects.graded`), affichée sans note | H169, H170, H175 | tests de calcul ; écoles existantes inchangées |
| ✅ Pb | **Appréciations automatiques** : deux grilles (sur 10, sur 20) de 9 niveaux au plus, réglées par l'école ; une appréciation par matière (grille de son barème) et une pour la moyenne générale ; page `/parametres/calcul` | H171, H172 | tests des seuils (7,50 et 8,67 → Bien) |
| ✅ Pc | **Rang sans ex æquo**, départage alphabétique (nouveau mode) ; **décision proposée** selon des seuils réglables, nouvelle décision « Passe avec rachat », le conseil confirme | H173, H174 | tests ; conseil de classe |
| ✅ Pd | **Mois** : moyenne du mois (notes datées du mois, hors compositions) ; nouveau mode de trimestre « (mois 1 + mois 2 + composition) ÷ 3 » | H164 à H167 | tests sur l'exemple du directeur (5, 5, 5 → 5) |
| ✅ Pe | **Bulletin mensuel** : `report_cards` reçoit le genre « mois » (colonne `month`) ; résultats, publication par la direction, PDF, page de l'enfant pour les parents (étape 2 du pilote) | H168 | intégration, RLS parent, PDF |
| Pf | **Gabarit du primaire** : en-tête officiel, cases de signature du maître, de la directrice et du parent, anglais sans note, total « pts » | H176 | exemples PDF comparés aux bulletins vierges de l'école |
| Pg | **Confort et mise en place** : affecter le maître à toutes les matières de sa classe en un clic ; paramétrage complet de l'école sur un site d'essai | H177, H178 | E2E ; revue avec le promoteur |

Ordre proposé : Pa → Pb → Pc → Pd → Pe, puis Pf dès que l'école a envoyé ses bulletins vierges, puis Pg.
Migrations : colonnes ajoutées à `level_subjects` et `report_cards`, valeur ajoutée à la liste des décisions ;
**toujours 33 tables**.

## Dépend de l'école

- **O1** : la règle exacte des « 12 matières » du CE2 au CM2 (Pa). Sans le bulletin de CE2 rempli, Pa est codé avec
  l'hypothèse H170 et le cas de référence attend.
- Bulletins vierges (Pf), grille des frais et horaires de l'appel (Pg).

## Calendrier visé

- Pa à Pe : **janvier-février 2027** ; Pf et Pg à réception des documents.
- **Répétition** sur une classe avec des notes anonymisées : février-mars 2027.
- École paramétrée et gestionnaire formée **avant fin juillet 2027** (inscriptions en août-septembre).
