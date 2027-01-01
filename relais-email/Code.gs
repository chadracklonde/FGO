/**
 * Relais d'e-mails de l'application. Il ne contient ni clé ni adresse.
 * Propriétés du script à remplir : PROJET (identifiant Firebase) et ADRESSE_APPLICATION.
 *
 * L'application envoie le jeton de la personne connectée. Le relais lit la base avec ce jeton :
 * les règles d'accès décident de ce qu'il peut voir. Ne jamais l'écrire dans un journal.
 */

var DIRECTION = ["directeur", "secretaire_general"];
var PRESIDENCE = ["president"];

var IMMEDIATS = {
  depense: { collection: "depenses", roles: DIRECTION, texte: "Une dépense attend une approbation" },
  paie: { collection: "paies", roles: DIRECTION, texte: "Une liste de paie attend une approbation" },
  financement: { collection: "demandes_financement", roles: DIRECTION, texte: "Une demande de financement attend une approbation" },
  avis_depense: { collection: "avis_depenses", roles: PRESIDENCE, texte: "Une dépense attend la décision du Président" },
  avis_paie: { collection: "avis_paies", roles: PRESIDENCE, texte: "Une liste de paie attend la décision du Président" },
  avis_financement: { collection: "avis_financements", roles: PRESIDENCE, texte: "Une demande de financement attend la décision du Président" },
  sortie: { collection: "sorties", roles: DIRECTION, texte: "Une sortie de bien attend une approbation" },
  avis_sortie: { collection: "avis_sorties", roles: PRESIDENCE, texte: "Une sortie de bien attend la décision du Président" },
  compte_special: { collection: "comptes_speciaux", roles: DIRECTION, texte: "L'ouverture d'un compte spécial attend une approbation" },
  virement: { collection: "virements", roles: DIRECTION, texte: "Un virement vers ou depuis un compte spécial attend une approbation" },
  // L'identifiant du signal porte le rang, « 2027_2 » ; celui du budget, l'année seule.
  budget: { collection: "budgets", roles: ["directeur"], texte: "Un budget attend sa transmission", parAnnee: true },
  budget_transmis: { collection: "transmissions_budgets", roles: ["tresorier"], texte: "Un budget attend l'avis du Trésorier général" },
  budget_avis: { collection: "avis_budgets", roles: PRESIDENCE, texte: "Un budget attend la décision du Président" },
  acte: { collection: "actes", roles: PRESIDENCE, texte: "Une décision stratégique attend une validation" },
  activite: { collection: "activites", roles: DIRECTION, texte: "Une activité de projet attend une validation" },
  accompagnement: { collection: "accompagnements", roles: ["directeur"], texte: "Une activité d'accompagnement attend une validation" },
  formation: { collection: "formations", roles: ["directeur"], texte: "Une formation ou une sensibilisation attend une validation" },
  annulation: { collection: "annulations", roles: DIRECTION, texte: "Une annulation de reçu attend une décision" },
  annulation_finance: { collection: "demandes_finances", roles: DIRECTION, texte: "Une annulation attend une décision" },
  carte: { collection: "cartes_membres", roles: DIRECTION, texte: "Une carte de membre attend une validation" },
  carte_service: { collection: "cartes_service", roles: DIRECTION, texte: "Une carte de service attend une validation" },
};
var QUOTIDIENS = { message: "conversations", sujet: "sujets" };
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
  var objet = lire(s.jeton, genre.collection + "/" + (genre.parAnnee ? s.id.split("_")[0] : s.id));
  if (!objet.donnees) return objet.code >= 500 ? "plus_tard" : "introuvable";
  var proprietes = PropertiesService.getScriptProperties();
  var cle = "fait:" + s.type + ":" + s.id + ":" + (objet.donnees.rang || 1);
  if (proprietes.getProperty(cle)) return "deja";

  var equipe = annuaire(s.jeton);
  if (!equipe) return "plus_tard";
  var destinataires = equipe.filter(function (p) { return p.uid !== auteur && genre.roles.indexOf(p.role) >= 0; });
  if (MailApp.getRemainingDailyQuota() < destinataires.length) return "plus_tard";
  // Noté avant l'envoi : mieux vaut un e-mail perdu qu'une série de doublons.
  proprietes.setProperty(cle, String(Date.now()));
  destinataires.forEach(function (p) { ecrire(p.email, genre.texte, genre.texte + "."); });
  return "envoye";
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
      if (parties.length) ecrire(liste.email, "Messages non lus", "À lire dans l'application : " + parties.join(" et ") + ".");
    });
  } finally {
    verrou.releaseLock();
  }
}

/** Ni nom, ni montant, ni contenu. */
function ecrire(adresse, objet, phrase) {
  var lien = PropertiesService.getScriptProperties().getProperty("ADRESSE_APPLICATION");
  MailApp.sendEmail({
    to: adresse,
    subject: "Hub FGO : " + objet.charAt(0).toLowerCase() + objet.slice(1),
    body: "Bonjour,\n\n" + phrase + "\n\n" + lien + "\n\nCe message est envoyé par l'application. Merci de ne pas y répondre.",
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
  return "stringValue" in v ? v.stringValue : "booleanValue" in v ? v.booleanValue : null;
}
