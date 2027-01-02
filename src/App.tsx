import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { Suspense, useEffect, useState } from "react";
import { FournisseurDAide } from "./composants/Aide";
import { Attente, lent } from "./composants/Lent";
import { Mention } from "./composants/Mention";
import { Coquille } from "./composants/Coquille";
import { useRoute } from "./composants/Route";
import { codeDuLien } from "./domaine/publique";
import { peutRegler, peutVoirMembres, type Utilisateur } from "./domaine/roles";
import { codeDeService } from "./domaine/service";
import { ouvrirSession } from "./donnees/assistance";
import { auth } from "./donnees/firebase";
import { FournisseurDeDonnees, useMagasin } from "./donnees/magasin";
import { envoyerSignaux } from "./donnees/signaux";
import { FournisseurDeTaches } from "./donnees/taches";
import { suivreUtilisateur } from "./donnees/utilisateurs";
import { Accueil } from "./ecrans/Accueil";
import { Connexion } from "./ecrans/Connexion";

// Chaque écran se charge à sa première ouverture. Le cache hors ligne les contient tous.
const Adhesion = lent(() => import("./ecrans/Adhesion").then((m) => m.Adhesion));
const Cartes = lent(() => import("./ecrans/Cartes").then((m) => m.Cartes));
const Compte = lent(() => import("./ecrans/Compte").then((m) => m.Compte));
const Cotisations = lent(() => import("./ecrans/Cotisations").then((m) => m.Cotisations));
const Encaisser = lent(() => import("./ecrans/Encaisser").then((m) => m.Encaisser));
const Fiche = lent(() => import("./ecrans/Fiche").then((m) => m.Fiche));
const FicheImprimee = lent(() => import("./ecrans/FicheImprimee").then((m) => m.FicheImprimee));
const Forum = lent(() => import("./ecrans/Forum").then((m) => m.Forum));
const Import = lent(() => import("./ecrans/Import").then((m) => m.Import));
const Impression = lent(() => import("./ecrans/Impression").then((m) => m.Impression));
const ModifierFiche = lent(() => import("./ecrans/ModifierFiche").then((m) => m.ModifierFiche));
const Membres = lent(() => import("./ecrans/Membres").then((m) => m.Membres));
const Messages = lent(() => import("./ecrans/Messages").then((m) => m.Messages));
const MotDePasseOublie = lent(() => import("./ecrans/MotDePasseOublie").then((m) => m.MotDePasseOublie));
const Refusees = lent(() => import("./ecrans/Refusees").then((m) => m.Refusees));
const Bulletin = lent(() => import("./ecrans/agents/Bulletin").then((m) => m.Bulletin));
const CarteService = lent(() => import("./ecrans/agents/CarteService").then((m) => m.CarteService));
const FicheAgent = lent(() => import("./ecrans/agents/Fiche").then((m) => m.FicheAgent));
const ListeAgents = lent(() => import("./ecrans/agents/Liste").then((m) => m.ListeAgents));
const PaieDuMois = lent(() => import("./ecrans/agents/Paie").then((m) => m.PaieDuMois));
const AApprouver = lent(() => import("./ecrans/finances/AApprouver").then((m) => m.AApprouver));
const Budget = lent(() => import("./ecrans/finances/Budget").then((m) => m.Budget));
const Caisses = lent(() => import("./ecrans/finances/Caisses").then((m) => m.Caisses));
const Comptes = lent(() => import("./ecrans/finances/Comptes").then((m) => m.Comptes));
const EtatsAnnuels = lent(() => import("./ecrans/finances/Etats").then((m) => m.EtatsAnnuels));
const Operations = lent(() => import("./ecrans/finances/Operations").then((m) => m.Operations));
const SaisieDepense = lent(() => import("./ecrans/finances/SaisieDepense").then((m) => m.SaisieDepense));
const Appareils = lent(() => import("./ecrans/parametres/Appareils").then((m) => m.Appareils));
const Categories = lent(() => import("./ecrans/parametres/Categories").then((m) => m.Categories));
const Devises = lent(() => import("./ecrans/parametres/Devises").then((m) => m.Devises));
const Identite = lent(() => import("./ecrans/parametres/Identite").then((m) => m.Identite));
const Journal = lent(() => import("./ecrans/parametres/Journal").then((m) => m.Journal));
const Modeles = lent(() => import("./ecrans/parametres/Modeles").then((m) => m.Modeles));
const PagePublique = lent(() => import("./ecrans/parametres/PagePublique").then((m) => m.PagePublique));
const Sauvegarde = lent(() => import("./ecrans/parametres/Sauvegarde").then((m) => m.Sauvegarde));
const Signature = lent(() => import("./ecrans/parametres/Signature").then((m) => m.Signature));
const Suppression = lent(() => import("./ecrans/parametres/Suppression").then((m) => m.Suppression));
const Controle = lent(() => import("./ecrans/controle/Controle").then((m) => m.Controle));
const Seuil = lent(() => import("./ecrans/controle/Seuil").then((m) => m.Seuil));
const Conseil = lent(() => import("./ecrans/conseil/Conseil").then((m) => m.Conseil));
const Decisions = lent(() => import("./ecrans/conseil/Decisions").then((m) => m.Decisions));
const Delegations = lent(() => import("./ecrans/conseil/Delegations").then((m) => m.Delegations));
const FicheProjet = lent(() => import("./ecrans/projets/FicheProjet").then((m) => m.FicheProjet));
const Projets = lent(() => import("./ecrans/projets/Projets").then((m) => m.Projets));
const ActivitesSociales = lent(() => import("./ecrans/social/Activites").then((m) => m.ActivitesSociales));
const Beneficiaires = lent(() => import("./ecrans/social/Beneficiaires").then((m) => m.Beneficiaires));
const Dossiers = lent(() => import("./ecrans/social/Dossiers").then((m) => m.Dossiers));
const FicheBeneficiaire = lent(() => import("./ecrans/social/FicheBeneficiaire").then((m) => m.FicheBeneficiaire));
const RapportsSociaux = lent(() => import("./ecrans/social/RapportsSociaux").then((m) => m.RapportsSociaux));
const SaisieAide = lent(() => import("./ecrans/social/SaisieAide").then((m) => m.SaisieAide));
const Communication = lent(() => import("./ecrans/Communication").then((m) => m.Communication));
const FicheDonateur = lent(() => import("./ecrans/dons/FicheDonateur").then((m) => m.FicheDonateur));
const NouveauDon = lent(() => import("./ecrans/dons/NouveauDon").then((m) => m.NouveauDon));
const EcranDuRecu = lent(() => import("./ecrans/dons/Recu").then((m) => m.EcranDuRecu));
const RegistreDesDons = lent(() => import("./ecrans/dons/Registre").then((m) => m.RegistreDesDons));
const Biens = lent(() => import("./ecrans/inventaire/Biens").then((m) => m.Biens));
const Etiquettes = lent(() => import("./ecrans/inventaire/Etiquettes").then((m) => m.Etiquettes));
const FicheBien = lent(() => import("./ecrans/inventaire/FicheBien").then((m) => m.FicheBien));
const Archives = lent(() => import("./ecrans/courrier/Archives").then((m) => m.Archives));
const Registre = lent(() => import("./ecrans/courrier/Registre").then((m) => m.Registre));
const Rapprochements = lent(() => import("./ecrans/finances/Rapprochements").then((m) => m.Rapprochements));
const Utilisateurs = lent(() => import("./ecrans/parametres/Utilisateurs").then((m) => m.Utilisateurs));
const Tableau = lent(() => import("./ecrans/Tableau").then((m) => m.Tableau));
const TicketDeCaisse = lent(() => import("./ecrans/TicketDeCaisse").then((m) => m.TicketDeCaisse));
const Souches = lent(() => import("./ecrans/Souches").then((m) => m.Souches));
const VerificationCarte = lent(() => import("./ecrans/Verification").then((m) => m.VerificationCarte));
const VerificationRecu = lent(() => import("./ecrans/Verification").then((m) => m.VerificationRecu));
const VerificationService = lent(() => import("./ecrans/VerificationService").then((m) => m.VerificationService));
const Versements = lent(() => import("./ecrans/Versements").then((m) => m.Versements));

/** Prévient le relais d'e-mails quand une saisie est arrivée au serveur, ou au retour d'internet. */
function Signaux() {
  const { utilisateur: u, enLigne, saisies } = useMagasin();
  const attente = saisies.filter((s) => s.etat === "attente").length;
  useEffect(() => { if (enLigne) void envoyerSignaux(u.uid); }, [u.uid, enLigne, attente]);
  return null;
}

/** Écrans des membres : sans ce contrôle, un rôle sans accès y verrait une liste vide. */
const DES_MEMBRES: Record<string, string> = { "/membres": "Membres", "/fiche": "Fiche du membre", "/cotisations": "Cotisations et retards", "/versements": "Versements" };

function Ecran() {
  const { chemin, parametres } = useRoute();
  const { utilisateur: u } = useMagasin();
  if (DES_MEMBRES[chemin] && !peutVoirMembres(u) && !peutRegler(u))
    return <Coquille titre={DES_MEMBRES[chemin]} chemin={chemin}><div className="card">Votre rôle ne donne pas accès à cet écran.</div></Coquille>;
  if (chemin === "/membres") return <Membres />;
  if (chemin === "/fiche") return <Fiche key={parametres.get("membre")} membreId={parametres.get("membre")} />;
  if (chemin === "/modifier-fiche") return <ModifierFiche key={parametres.get("membre")} membreId={parametres.get("membre")} />;
  if (chemin === "/cotisations") return <Cotisations />;
  if (chemin === "/versements") return <Versements key={parametres.get("q")} recherche={parametres.get("q") ?? ""} />;
  if (chemin === "/cartes") return <Cartes key={parametres.get("membre")} membreId={parametres.get("membre")} />;
  if (chemin === "/adhesion") return <Adhesion />;
  if (chemin === "/encaisser") return <Encaisser key={parametres.get("membre")} membreId={parametres.get("membre")} />;
  if (chemin === "/souches") return <Souches />;
  if (chemin === "/import") return <Import />;
  if (chemin === "/impression") return <Impression key={parametres.get("membre")} membreId={parametres.get("membre")} />;
  if (chemin === "/fiche-adhesion") return <FicheImprimee key={parametres.get("membre")} membreId={parametres.get("membre")} />;
  if (chemin === "/ticket") return <TicketDeCaisse key={parametres.get("recu")} recuId={parametres.get("recu")} />;
  if (chemin === "/refusees") return <Refusees />;
  if (chemin === "/compte") return <Compte />;
  if (chemin === "/parametres") return <Identite />;
  if (chemin === "/parametres/categories") return <Categories />;
  if (chemin === "/parametres/devises") return <Devises />;
  if (chemin === "/parametres/signature") return <Signature />;
  if (chemin === "/parametres/page-publique") return <PagePublique />;
  if (chemin === "/parametres/utilisateurs") return <Utilisateurs />;
  if (chemin === "/parametres/appareils") return <Appareils />;
  if (chemin === "/parametres/journal") return <Journal />;
  if (chemin === "/parametres/sauvegarde") return <Sauvegarde />;
  if (chemin === "/parametres/suppression") return <Suppression />;
  if (chemin === "/finances") return <Operations />;
  if (chemin === "/finances/depense") return <SaisieDepense key={parametres.get("reprise")} reprise={parametres.get("reprise")} />;
  if (chemin === "/finances/approbations") return <AApprouver />;
  if (chemin === "/finances/caisses") return <Caisses />;
  if (chemin === "/finances/comptes") return <Comptes />;
  if (chemin === "/finances/rapprochements") return <Rapprochements />;
  if (chemin === "/controle") return <Controle />;
  if (chemin === "/controle/seuil") return <Seuil />;
  if (chemin === "/projets") return <Projets />;
  if (chemin === "/projets/fiche") return <FicheProjet id={parametres.get("projet")} />;
  if (chemin === "/beneficiaires") return <Beneficiaires />;
  if (chemin === "/beneficiaires/fiche") return <FicheBeneficiaire id={parametres.get("beneficiaire")} />;
  if (chemin === "/beneficiaires/aide") return <SaisieAide beneficiaire={parametres.get("beneficiaire")} />;
  if (chemin === "/beneficiaires/accompagnement") return <ActivitesSociales key={parametres.get("association")} genre="accompagnements" association={parametres.get("association")} />;
  if (chemin === "/beneficiaires/formations") return <ActivitesSociales genre="formations" />;
  if (chemin === "/beneficiaires/dossiers") return <Dossiers />;
  if (chemin === "/beneficiaires/rapports") return <RapportsSociaux />;
  if (chemin === "/courrier") return <Registre />;
  if (chemin === "/courrier/archives") return <Archives />;
  if (chemin === "/dons") return <RegistreDesDons />;
  if (chemin === "/dons/nouveau") return <NouveauDon />;
  if (chemin === "/dons/donateur") return <FicheDonateur id={parametres.get("donateur")} />;
  if (chemin === "/dons/recu") return <EcranDuRecu id={parametres.get("don")} />;
  if (chemin === "/inventaire") return <Biens />;
  if (chemin === "/inventaire/bien") return <FicheBien id={parametres.get("bien")} />;
  if (chemin === "/inventaire/etiquettes") return <Etiquettes key={parametres.get("biens")} biens={parametres.get("biens")} />;
  if (chemin === "/communication") return <Communication />;
  if (chemin === "/conseil") return <Conseil />;
  if (chemin === "/conseil/decisions") return <Decisions />;
  if (chemin === "/conseil/delegation") return <Delegations />;
  if (chemin === "/finances/budget") return <Budget />;
  if (chemin === "/finances/etats") return <EtatsAnnuels />;
  if (chemin === "/parametres/modeles") return <Modeles />;
  if (chemin === "/agents") return <ListeAgents />;
  if (chemin === "/agents/fiche") return <FicheAgent key={`${parametres.get("agent")}${parametres.get("nouveau")}`} agentId={parametres.get("agent")} nouveau={parametres.has("nouveau")} />;
  if (chemin === "/agents/paie") return <PaieDuMois />;
  if (chemin === "/agents/bulletin") return <Bulletin paieId={parametres.get("paie")} agentId={parametres.get("agent")} />;
  if (chemin === "/agents/carte") return <CarteService key={parametres.get("agent")} agentId={parametres.get("agent")} />;
  if (chemin === "/messages") return <Messages />;
  if (chemin === "/forum") return <Forum />;
  if (chemin === "/tableau") return <Tableau />;
  return <Accueil />;
}

export const App = () => <Suspense fallback={<Attente />}><Aiguillage /></Suspense>;

function Aiguillage() {
  const { chemin } = useRoute();
  const service = codeDeService(chemin);
  if (service !== null) return <VerificationService key={service} code={service} />;
  const lien = codeDuLien(chemin);
  if (lien) return lien.type === "carte" ? <VerificationCarte key={lien.code} code={lien.code} /> : <VerificationRecu key={lien.code} code={lien.code} />;
  return <FournisseurDAide><Prive /></FournisseurDAide>;
}

function Prive() {
  const { chemin } = useRoute();
  const [compte, setCompte] = useState<User | null | undefined>(undefined);
  const [utilisateur, setUtilisateur] = useState<Utilisateur | null>(null);
  const [motif, setMotif] = useState("");
  const [sansCache, setSansCache] = useState(false);

  useEffect(
    () =>
      onAuthStateChanged(auth, (c) => {
        setUtilisateur(null);
        ouvrirSession(null);
        setCompte(c);
      }),
    [],
  );

  const uid = compte?.uid;
  useEffect(() => {
    if (!uid) return;
    setMotif("");
    return suivreUtilisateur(
      uid,
      (u) => {
        setSansCache(false);
        if (u?.actif && u.role) {
          ouvrirSession(u);
          return setUtilisateur(u);
        }
        setMotif(u && !u.actif ? "Ce compte est désactivé. Voyez l'administrateur technique." : "Ce compte n'a pas encore de rôle. Voyez l'administrateur technique.");
        void signOut(auth);
      },
      () => setSansCache(true),
    );
  }, [uid]);

  if (compte === undefined) return null;
  if (!compte) return chemin === "/mot-de-passe-oublie" ? <MotDePasseOublie /> : <Connexion motif={motif} />;
  if (!utilisateur)
    return (
      <div className="r">
        <main className="contenu">
          <p role="status">Ouverture de votre compte…</p>
          {sansCache && !navigator.onLine && <div className="al warn">La première ouverture sur un appareil demande internet.</div>}
        </main>
        <Mention />
      </div>
    );
  return (
    <FournisseurDeDonnees key={utilisateur.uid} utilisateur={utilisateur}>
      <Signaux />
      <FournisseurDeTaches><Suspense fallback={<Attente />}><Ecran /></Suspense></FournisseurDeTaches>
    </FournisseurDeDonnees>
  );
}
