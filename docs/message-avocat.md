# Message à l'avocat — protection des données des élèves

> À envoyer par e-mail (ou à imprimer). Compléter les passages entre crochets avant l'envoi.
> Les points techniques ont été relevés dans le logiciel lui-même (décembre 2026).

---

**Objet : demande d'avis — logiciel de gestion scolaire et données personnelles d'élèves mineurs**

Maître,

Je développe un logiciel de gestion pour les écoles privées du Congo (primaire, collège, lycée), sous le nom
**Tambwisa**. Une première école primaire privée (159 élèves, du CP1 au CM2) est d'accord pour l'utiliser à
partir des inscriptions d'**août-septembre 2027**.

Avant d'y saisir la moindre donnée réelle, je souhaite votre avis sur ce que la loi congolaise impose,
notamment la loi sur la protection des données à caractère personnel (sauf erreur de ma part, la loi n° 29-2019
du 10 octobre 2019), et sur les documents à préparer. Vous trouverez ci-dessous une description du logiciel,
puis mes questions.

## 1. Ce que fait le logiciel

Il s'agit d'un site web, utilisable sur téléphone et sur ordinateur, que chaque école loue par abonnement :

- **Inscriptions et fiches des élèves** ;
- **Frais de scolarité** : échéances, paiements au guichet, reçus, impayés, et à terme paiement par Mobile Money
  (Airtel Money, MTN MoMo) ;
- **Notes et bulletins** (moyennes, rangs, appréciations, décisions de fin d'année) ;
- **Absences**, avec un SMS aux parents en cas d'absence ;
- **Espace parents**, où chaque parent voit uniquement ses propres enfants (frais, reçus, bulletins, absences) ;
  il s'y connecte avec un code reçu par SMS ;
- **Tableau de bord** pour la direction.

Plusieurs écoles utilisent le même logiciel ; chacune ne voit que ses propres données.

## 2. Les données conservées

| Personnes | Données |
|---|---|
| **Élèves (mineurs)** | nom, prénoms, sexe, date et lieu de naissance, nationalité, école précédente, photo, pièces du dossier scannées (acte de naissance…), classe, notes, bulletins, absences et leurs motifs, frais, paiements, bourses et remises |
| **Élèves : santé** | allergies, traitements, personne à prévenir en urgence, remarques. Rangées à part : **seule la direction** peut les lire, ni le secrétariat, ni les enseignants |
| **Parents et responsables** | nom, téléphone(s), lien avec l'enfant ; messages envoyés (SMS ou WhatsApp) |
| **Personnel de l'école** | nom, téléphone ou e-mail, rôle, mot de passe (enregistré sous une forme illisible) |
| **Tous** | un **journal des opérations** (paiements, annulations, notes changées après clôture, droits d'accès, consultations du support), qui ne peut être ni modifié ni effacé |

Les paiements ne sont **jamais modifiés ni supprimés** : une erreur se corrige par une écriture d'annulation
validée par le directeur. C'est une exigence de traçabilité de l'argent.

Aujourd'hui, **rien n'est effacé automatiquement** : les années scolaires terminées sont archivées en lecture seule.

## 3. Où sont les données et qui y accède

- **Hébergement : un serveur loué en Europe** (et non au Congo), pour des raisons de fiabilité et de coût.
- **Sauvegardes** chaque nuit, chiffrées, chez un second prestataire (Backblaze), également en Europe.
- **Prestataires à venir** :
  - un prestataire de SMS ;
  - éventuellement **WhatsApp**, dont les serveurs appartiennent à la société Meta ;
  - un agrégateur de paiement Mobile Money.

  Ces trois prestataires recevront le numéro du parent et le texte du message, ou le montant à payer.
- **Accès dans l'école** :
  - selon le rôle (direction, secrétariat, caisse, enseignant) ;
  - un enseignant ne voit que les élèves de ses classes ;
  - un parent ne voit que ses enfants.
- **Accès de l'éditeur (moi)** :
  - aucun accès permanent aux données d'une école ;
  - pour une aide technique, le directeur ouvre lui-même un accès **en lecture seule**, pour quelques heures ;
  - chaque connexion et chaque consultation sont notées dans le journal de l'école.

## 4. Mes questions

**Cadre général**
1. Quels textes s'appliquent à ce logiciel ? Existe-t-il une autorité de protection des données en activité, et
   faut-il lui faire une **déclaration ou demander une autorisation** avant de commencer ? Qui doit la faire :
   l'école, moi, ou les deux ?
2. Qui est responsable de quoi ? Je suppose que l'école est responsable des données de ses élèves et que je
   traite ces données pour son compte. Quel **contrat** faut-il signer avec chaque école, et que doit-il contenir ?

**Hébergement**
3. Peut-on héberger les données d'élèves congolais **en Europe** ? Faut-il une autorisation, une clause
   particulière, ou un hébergement au Congo ?
4. Même question pour les sauvegardes et pour **WhatsApp** (Meta).

**Mineurs, santé, photos**
5. Faut-il le **consentement écrit des parents**, ou une simple **information** suffit-elle (par exemple sur la
   fiche d'inscription) ? Que doit dire ce texte ?
6. Les **données de santé** (allergies, traitements) demandent-elles des précautions particulières, voire une
   autorisation ? Vaut-il mieux ne pas les conserver ?
7. Les **photos des élèves** (sur la fiche et éventuellement le bulletin) posent-elles une difficulté ?

**Durées et droits**
8. **Combien de temps** garder chaque donnée : dossier d'un élève parti, notes et bulletins, paiements et reçus,
   journal des opérations ?
9. Comment répondre à un parent qui demande à **consulter, corriger ou effacer** les données de son enfant ?
   L'obligation de garder la trace des paiements permet-elle de refuser leur effacement ?

**Messages et paiements**
10. Envoyer des SMS ou des messages WhatsApp aux parents (absences, reçus, bulletins disponibles) demande-t-il
    leur accord préalable ?
11. Le paiement des frais par Mobile Money entraîne-t-il des obligations particulières (reçus, conservation,
    agrément de l'agrégateur) ?

**Incidents et pilote**
12. En cas de **fuite de données**, qui faut-il prévenir et dans quel délai ? Quelle est ma responsabilité
    et celle de l'école ?
13. Pour l'école pilote, faut-il une **convention** particulière pendant la période d'essai ?

## 5. Ce que j'attends de vous

- Votre avis sur les questions ci-dessus, en particulier ce qui **bloque** le démarrage et ce qui peut attendre.
- Si nécessaire, la rédaction ou la relecture :
  - du **contrat avec les écoles** (abonnement et traitement des données) ;
  - du **texte d'information des parents** (fiche d'inscription et espace parents) ;
  - des **démarches auprès de l'autorité**, s'il y en a.
- Vos conditions (honoraires et délai).

**Calendrier** : l'école pilote ouvre ses inscriptions en août-septembre 2027, et la saisie des données doit
commencer avant. J'aurais donc besoin de votre avis **avant fin mai 2027**.

Je peux vous transmettre une description plus détaillée du logiciel, ou vous en faire une démonstration sur un
site d'essai qui ne contient que des données fictives.

Je vous remercie par avance et reste à votre disposition pour en parler.

Veuillez agréer, Maître, l'expression de mes salutations distinguées.

[Votre nom]
[Téléphone]
