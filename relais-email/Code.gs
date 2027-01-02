/**
 * Relais d'e-mails de l'application. Il ne contient ni clé ni adresse.
 * Propriétés du script à remplir : PROJET (identifiant Firebase) et ADRESSE_APPLICATION.
 *
 * L'application envoie le jeton de la personne connectée. Le relais lit la base avec ce jeton :
 * les règles d'accès décident de ce qu'il peut voir. Ne jamais l'écrire dans un journal.
 */

var DIRECTION = ["directeur", "secretaire_general"];
var PRESIDENCE = ["president"];

/**
 * `ecran` : l'écran où agir. `fiche` : le même, ouvert sur l'objet, avec le champ qui en donne l'identifiant.
 * Le relais écrit seul ces chemins : l'application ne lui envoie jamais de lien.
 * `si` : l'e-mail ne part que si ce champ de la base a cette valeur.
 * `origine` : la demande que l'objet tranche. Sans `roles`, l'e-mail va à la personne qui l'a saisie.
 * `delegation` : prérogative du Président. Le Secrétaire général qui la tient d'une délégation en cours reçoit aussi l'e-mail.
 */
var IMMEDIATS = {
  depense: { collection: "depenses", roles: DIRECTION, texte: "Une dépense attend une approbation", ecran: "/finances/approbations" },
  paie: { collection: "paies", roles: DIRECTION, texte: "Une liste de paie attend une approbation", ecran: "/agents/paie" },
  financement: { collection: "demandes_financement", roles: DIRECTION, texte: "Une demande de financement attend une approbation", ecran: "/projets", fiche: ["/projets/fiche", "projet", "projetId"] },
  avis_depense: { collection: "avis_depenses", roles: PRESIDENCE, delegation: "depenses", origine: "depenses", texte: "Une dépense attend la décision du Président", ecran: "/controle/seuil" },
  avis_paie: { collection: "avis_paies", roles: PRESIDENCE, delegation: "depenses", origine: "paies", texte: "Une liste de paie attend la décision du Président", ecran: "/agents/paie" },
  avis_financement: { collection: "avis_financements", roles: PRESIDENCE, delegation: "depenses", origine: "demandes_financement", texte: "Une demande de financement attend la décision du Président", ecran: "/controle/seuil" },
  sortie: { collection: "sorties", roles: DIRECTION, texte: "Une sortie de bien attend une approbation", ecran: "/inventaire", fiche: ["/inventaire/bien", "bien", "bienId"] },
  avis_sortie: { collection: "avis_sorties", roles: PRESIDENCE, delegation: "depenses", origine: "sorties", texte: "Une sortie de bien attend la décision du Président", ecran: "/inventaire", fiche: ["/inventaire/bien", "bien", "bienDuSignal"] },
  compte_special: { collection: "comptes_speciaux", roles: DIRECTION, texte: "L'ouverture d'un compte spécial attend une approbation", ecran: "/finances/comptes" },
  virement: { collection: "virements", roles: DIRECTION, texte: "Un virement vers ou depuis un compte spécial attend une approbation", ecran: "/finances/comptes" },
  // L'identifiant du signal porte le rang, « 2027_2 » ; celui du budget, l'année seule.
  budget: { collection: "budgets", roles: ["directeur"], texte: "Un budget attend sa transmission", parAnnee: true, ecran: "/finances/budget" },
  budget_transmis: { collection: "transmissions_budgets", roles: ["tresorier"], texte: "Un budget attend l'avis du Trésorier général", ecran: "/finances/budget" },
  budget_avis: { collection: "avis_budgets", roles: PRESIDENCE, delegation: "budgets", origine: "transmissions_budgets", texte: "Un budget attend la décision du Président", ecran: "/finances/budget" },
  acte: { collection: "actes", roles: PRESIDENCE, delegation: "decisions", texte: "Une décision stratégique attend une validation", ecran: "/conseil/decisions" },
  activite: { collection: "activites", roles: DIRECTION, texte: "Une activité de projet attend une validation", ecran: "/projets", fiche: ["/projets/fiche", "projet", "projetId"] },
  accompagnement: { collection: "accompagnements", roles: ["directeur"], texte: "Une activité d'accompagnement attend une validation", ecran: "/beneficiaires/accompagnement" },
  formation: { collection: "formations", roles: ["directeur"], texte: "Une formation ou une sensibilisation attend une validation", ecran: "/beneficiaires/formations" },
  annulation: { collection: "annulations", roles: DIRECTION, texte: "Une annulation de reçu attend une décision", ecran: "/versements" },
  annulation_finance: { collection: "demandes_finances", roles: DIRECTION, texte: "Une annulation attend une décision", ecran: "/finances/approbations" },
  carte: { collection: "cartes_membres", roles: DIRECTION, texte: "Une carte de membre attend une validation", ecran: "/cartes", fiche: ["/cartes", "membre", "membreId"] },
  carte_service: { collection: "cartes_service", roles: DIRECTION, texte: "Une carte de service attend une validation", ecran: "/agents", fiche: ["/agents/carte", "agent", "agentId"] },
  depense_a_payer: { collection: "decisions_depenses", si: ["approuve", true], roles: ["comptable"], texte: "Une dépense approuvée est à payer", ecran: "/finances/approbations" },
  paie_a_payer: { collection: "approbations_paies", si: ["approuve", true], roles: ["comptable"], texte: "Une liste de paie approuvée est à payer", ecran: "/agents/paie" },
  budget_renvoye: { collection: "decisions_budgets", si: ["approuve", false], origine: "budgets", origineParAnnee: true, texte: "Un budget est renvoyé pour correction", ecran: "/finances/budget" },
  activite_renvoyee: { collection: "validations_activites", si: ["valide", false], origine: "activites", texte: "Une activité de projet est renvoyée pour correction", ecran: "/projets", fiche: ["/projets/fiche", "projet", "projetId"] },
  accompagnement_renvoye: { collection: "validations_sociales", si: ["valide", false], origine: "accompagnements", texte: "Une activité d'accompagnement est renvoyée pour correction", ecran: "/beneficiaires/accompagnement" },
  formation_renvoyee: { collection: "validations_sociales", si: ["valide", false], origine: "formations", texte: "Une formation ou une sensibilisation est renvoyée pour correction", ecran: "/beneficiaires/formations" },
  acte_renvoye: { collection: "validations_actes", si: ["valide", false], origine: "actes", texte: "Une décision stratégique est renvoyée", ecran: "/conseil/decisions" },
};
var QUOTIDIENS = { message: "conversations", sujet: "sujets" };
var ECRANS_QUOTIDIENS = { message: "/messages", sujet: "/forum" };
var JOUR = 86400000;

/** États rendus : envoye, note, deja, introuvable, refuse, invalide, plus_tard. Seul plus_tard est à renvoyer. */
function doPost(e) {
  return ContentService.createTextOutput(JSON.stringify({ etat: traiter(e) })).setMimeType(ContentService.MimeType.JSON);
}

function traiter(e) {
  var s, uid;
  try {
    s = JSON.parse(e.postData.contents);
    uid = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(s.jeton.split(".")[1])).getDataAsString()).user_id;
  } catch (erreur) {
    return "invalide";
  }
  var connu = s.type === "lu" || Object.prototype.hasOwnProperty.call(IMMEDIATS, s.type) || Object.prototype.hasOwnProperty.call(QUOTIDIENS, s.type);
  if (!connu || !/^[\w-]{1,128}$/.test(s.id) || !/^[\w-]{1,128}$/.test(uid)) return "invalide";

  // Firestore vérifie la signature du jeton : une réponse prouve l'identité.
  var compte = lire(s.jeton, "utilisateurs/" + uid);
  if (compte.code >= 500) return "plus_tard";
  if (!compte.donnees || compte.donnees.actif !== true) return "refuse";

  var verrou = LockService.getScriptLock();
  try {
    verrou.waitLock(20000);
  } catch (erreur) {
    return "plus_tard";
  }
  try {
    if (s.type === "lu") return retirer(uid, s.id);
    return s.type in QUOTIDIENS ? noter(s, uid) : prevenir(s, uid);
  } finally {
    verrou.releaseLock();
  }
}

/** Écrit tout de suite aux personnes qui doivent agir, une fois par objet et par demande. */
function prevenir(s, auteur) {
  var genre = IMMEDIATS[s.type];
  var annee = s.id.split("_")[0];
  var objet = lire(s.jeton, genre.collection + "/" + (genre.parAnnee ? annee : s.id));
  if (!objet.donnees) return objet.code >= 500 ? "plus_tard" : "introuvable";
  if (genre.si && objet.donnees[genre.si[0]] !== genre.si[1]) return "introuvable";
  var proprietes = PropertiesService.getScriptProperties();
  var cle = "fait:" + s.type + ":" + s.id + ":" + (objet.donnees.rang || 1);
  if (proprietes.getProperty(cle)) return "deja";

  var equipe = annuaire(s.jeton);
  if (!equipe) return "plus_tard";
  var origine = genre.origine ? lire(s.jeton, genre.origine + "/" + (genre.origineParAnnee ? annee : s.id)) : { code: 200, donnees: {} };
  if (origine.code >= 500) return "plus_tard";
  var demande = origine.donnees;
  if (!genre.roles) {
    // Une demande déjà corrigée porte un rang plus grand que la décision : il n'y a plus rien à demander.
    var rang = genre.origineParAnnee ? Number(s.id.split("_")[1]) : objet.donnees.rang;
    if (!demande || demande.rang !== rang) return "introuvable";
  }
  var delegues = genre.delegation && demande ? deleguesDuPresident(s.jeton, genre.delegation, demande.cents) : [];
  if (!delegues) return "plus_tard";
  // Nul ne décide de sa propre demande, ni après son propre avis.
  var ecartes = signataires(objet.donnees).concat(signataires(demande || {}));
  var delegue = function (p) { return p.role === "secretaire_general" && delegues.indexOf(p.uid) >= 0 && ecartes.indexOf(p.uid) < 0; };
  var destinataires = equipe.filter(function (p) {
    return p.uid !== auteur && (genre.roles ? genre.roles.indexOf(p.role) >= 0 || delegue(p) : p.uid === demande.par);
  });
  if (MailApp.getRemainingDailyQuota() < destinataires.length) return "plus_tard";
  // Noté avant l'envoi : mieux vaut un e-mail perdu qu'une série de doublons.
  proprietes.setProperty(cle, String(Date.now()));
  // L'avis porte l'identifiant de la sortie : celui du bien, puis le rang de la demande.
  objet.donnees.bienDuSignal = s.id.replace(/_\d+$/, "");
  var chemin = cheminDe(genre, genre.roles ? objet.donnees : demande);
  destinataires.forEach(function (p) {
    ecrire(p.email, genre.texte, genre.texte + "." + (delegue(p) ? " Vous recevez ce message par délégation du Président." : ""), [["Ouvrir l'écran concerné", chemin]]);
  });
  return "envoye";
}

/** Qui a saisi ou signé, et au nom de qui. */
function signataires(d) {
  return [d.par, d.pour, d.saisiPar, d.prepareePar].filter(Boolean);
}

/** Personnes qui tiennent aujourd'hui cette prérogative du Président, mêmes conditions que les règles de la base. Null si la lecture échoue. */
function deleguesDuPresident(jeton, prerogative, cents) {
  var r = demander(jeton, "delegations?pageSize=300");
  if (!r.corps) return r.code >= 500 ? null : [];
  // Kindu est à UTC+2.
  var jour = new Date(Date.now() + 7200000).toISOString().slice(0, 10);
  return (r.corps.documents || []).map(champs).filter(function (d) {
    return d.prerogatives.indexOf(prerogative) >= 0 && d.retireeLe === null && d.de <= jour && jour <= d.a
      && (prerogative !== "depenses" || d.plafondCents === null || cents <= d.plafondCents);
  }).map(function (d) { return d.pour; });
}

/** Un identifiant inattendu n'entre pas dans l'adresse : le lien ouvre alors la liste. */
function cheminDe(genre, donnees) {
  var id = genre.fiche && donnees[genre.fiche[2]];
  return typeof id === "string" && /^[\w-]{1,128}$/.test(id) ? genre.fiche[0] + "?" + genre.fiche[1] + "=" + id : genre.ecran;
}

/** Retient une conversation ou un sujet non lu pour le résumé du jour. */
function noter(s, auteur) {
  var objet = lire(s.jeton, QUOTIDIENS[s.type] + "/" + s.id);
  if (!objet.donnees) return objet.code >= 500 ? "plus_tard" : "introuvable";
  var equipe = annuaire(s.jeton);
  if (!equipe) return "plus_tard";
  var proprietes = PropertiesService.getScriptProperties();
  equipe.forEach(function (p) {
    if (p.uid === auteur || (s.type === "message" && objet.donnees.membres.indexOf(p.uid) < 0)) return;
    var liste = JSON.parse(proprietes.getProperty("nonlus:" + p.uid) || "{}");
    var ids = liste[s.type] || [];
    // Une propriété est limitée à 9 Ko.
    if (ids.indexOf(s.id) < 0 && ids.length < 50) ids.push(s.id);
    liste[s.type] = ids;
    liste.email = p.email;
    proprietes.setProperty("nonlus:" + p.uid, JSON.stringify(liste));
  });
  return "note";
}

function retirer(uid, id) {
  var proprietes = PropertiesService.getScriptProperties();
  var liste = JSON.parse(proprietes.getProperty("nonlus:" + uid) || "{}");
  var autres = function (x) { return x !== id; };
  liste.message = (liste.message || []).filter(autres);
  liste.sujet = (liste.sujet || []).filter(autres);
  if (liste.message.length || liste.sujet.length) proprietes.setProperty("nonlus:" + uid, JSON.stringify(liste));
  else proprietes.deleteProperty("nonlus:" + uid);
  return "note";
}

/** À lancer une fois par jour par un déclencheur. */
function resumer() {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(30000);
  try {
    var proprietes = PropertiesService.getScriptProperties();
    var toutes = proprietes.getProperties();
    Object.keys(toutes).forEach(function (cle) {
      if (cle.indexOf("fait:") === 0 && Date.now() - Number(toutes[cle]) > 90 * JOUR) proprietes.deleteProperty(cle);
      if (cle.indexOf("nonlus:") !== 0 || MailApp.getRemainingDailyQuota() < 1) return;
      var liste = JSON.parse(toutes[cle]);
      var compte = function (ids, mot) { return ids && ids.length ? [ids.length + " " + mot + (ids.length > 1 ? "s" : "")] : []; };
      var parties = compte(liste.message, "conversation").concat(compte(liste.sujet, "sujet"));
      proprietes.deleteProperty(cle);
      if (parties.length) ecrire(liste.email, "Messages non lus", "À lire dans l'application : " + parties.join(" et ") + ".", ["message", "sujet"].filter(function (t) { return liste[t] && liste[t].length; }).map(function (t) { return [t === "message" ? "Ouvrir les messages" : "Ouvrir le forum", ECRANS_QUOTIDIENS[t]]; }));
    });
  } finally {
    verrou.releaseLock();
  }
}

/** Adresse de l'application, sans barre finale. Vide si la propriété manque ou n'est pas une adresse https simple : l'e-mail part alors sans lien. */
function adresseDeLApplication() {
  var a = String(PropertiesService.getScriptProperties().getProperty("ADRESSE_APPLICATION") || "").trim().replace(/\/+$/, "");
  return /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(a) ? a : "";
}

/** Ni nom, ni montant, ni contenu. `liens` : couples [texte, chemin], des chemins écrits dans ce fichier. */
function ecrire(adresse, objet, phrase, liens) {
  var base = adresseDeLApplication();
  var suite = base
    ? liens.map(function (l) { return l[0] + " :\n" + base + l[1]; }).join("\n\n") + "\n\nSi vous n'êtes pas connecté, l'application demande d'abord votre mot de passe, puis ouvre cet écran. Le lien seul ne valide rien."
    : "Ouvrez l'application pour continuer.";
  MailApp.sendEmail({
    to: adresse,
    subject: "Hub FGO : " + objet.charAt(0).toLowerCase() + objet.slice(1),
    body: "Bonjour,\n\n" + phrase + "\n\n" + suite + "\n\nCe message est envoyé par l'application. Merci de ne pas y répondre.",
    name: "Fondation Georges Okanda",
  });
}

function demander(jeton, chemin) {
  var projet = PropertiesService.getScriptProperties().getProperty("PROJET");
  var r = UrlFetchApp.fetch("https://firestore.googleapis.com/v1/projects/" + projet + "/databases/(default)/documents/" + chemin, {
    headers: { Authorization: "Bearer " + jeton },
    muteHttpExceptions: true,
  });
  var code = r.getResponseCode();
  return { code: code, corps: code === 200 ? JSON.parse(r.getContentText()) : null };
}

function lire(jeton, chemin) {
  var r = demander(jeton, chemin);
  return { code: r.code, donnees: r.corps && champs(r.corps) };
}

/** Personnes actives, ou null si la lecture échoue. */
function annuaire(jeton) {
  var r = demander(jeton, "annuaire?pageSize=300");
  return r.corps && (r.corps.documents || []).map(function (d) {
    var p = champs(d);
    p.uid = d.name.split("/").pop();
    return p;
  }).filter(function (p) { return p.actif === true && p.email; });
}

function champs(d) {
  var o = {};
  Object.keys(d.fields || {}).forEach(function (k) { o[k] = valeur(d.fields[k]); });
  return o;
}

function valeur(v) {
  if ("arrayValue" in v) return (v.arrayValue.values || []).map(valeur);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("timestampValue" in v) return v.timestampValue;
  return "stringValue" in v ? v.stringValue : "booleanValue" in v ? v.booleanValue : null;
}
