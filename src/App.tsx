import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { FournisseurDAide } from "./composants/Aide";
import { Mention } from "./composants/Mention";
import { useRoute } from "./composants/Route";
import { codeDuLien } from "./domaine/publique";
import type { Utilisateur } from "./domaine/roles";
import { codeDeService } from "./domaine/service";
import { ouvrirSession } from "./donnees/assistance";
import { auth } from "./donnees/firebase";
import { FournisseurDeDonnees, useMagasin } from "./donnees/magasin";
import { envoyerSignaux } from "./donnees/signaux";
import { FournisseurDeTaches } from "./donnees/taches";
import { suivreUtilisateur } from "./donnees/utilisateurs";
import { Accueil } from "./ecrans/Accueil";
import { Adhesion } from "./ecrans/Adhesion";
import { Connexion } from "./ecrans/Connexion";
import { Cartes } from "./ecrans/Cartes";
import { Compte } from "./ecrans/Compte";
import { Cotisations } from "./ecrans/Cotisations";
import { Encaisser } from "./ecrans/Encaisser";
import { Fiche } from "./ecrans/Fiche";
import { FicheImprimee } from "./ecrans/FicheImprimee";
import { Forum } from "./ecrans/Forum";
import { Import } from "./ecrans/Import";
import { Impression } from "./ecrans/Impression";
import { ModifierFiche } from "./ecrans/ModifierFiche";
import { Membres } from "./ecrans/Membres";
import { Messages } from "./ecrans/Messages";
import { MotDePasseOublie } from "./ecrans/MotDePasseOublie";
import { Refusees } from "./ecrans/Refusees";
import { Bulletin } from "./ecrans/agents/Bulletin";
import { CarteService } from "./ecrans/agents/CarteService";
import { FicheAgent } from "./ecrans/agents/Fiche";
import { ListeAgents } from "./ecrans/agents/Liste";
import { PaieDuMois } from "./ecrans/agents/Paie";
import { AApprouver } from "./ecrans/finances/AApprouver";
import { Budget } from "./ecrans/finances/Budget";
import { Caisses } from "./ecrans/finances/Caisses";
import { Comptes } from "./ecrans/finances/Comptes";
import { EtatsAnnuels } from "./ecrans/finances/Etats";
import { Operations } from "./ecrans/finances/Operations";
import { SaisieDepense } from "./ecrans/finances/SaisieDepense";
import { Appareils } from "./ecrans/parametres/Appareils";
import { Categories } from "./ecrans/parametres/Categories";
import { Devises } from "./ecrans/parametres/Devises";
import { Identite } from "./ecrans/parametres/Identite";
import { Journal } from "./ecrans/parametres/Journal";
import { Modeles } from "./ecrans/parametres/Modeles";
import { PagePublique } from "./ecrans/parametres/PagePublique";
import { Sauvegarde } from "./ecrans/parametres/Sauvegarde";
import { Signature } from "./ecrans/parametres/Signature";
import { Suppression } from "./ecrans/parametres/Suppression";
import { Controle } from "./ecrans/controle/Controle";
import { Seuil } from "./ecrans/controle/Seuil";
import { Conseil } from "./ecrans/conseil/Conseil";
import { Decisions } from "./ecrans/conseil/Decisions";
import { Delegations } from "./ecrans/conseil/Delegations";
import { FicheProjet } from "./ecrans/projets/FicheProjet";
import { Projets } from "./ecrans/projets/Projets";
import { ActivitesSociales } from "./ecrans/social/Activites";
import { Beneficiaires } from "./ecrans/social/Beneficiaires";
import { Dossiers } from "./ecrans/social/Dossiers";
import { FicheBeneficiaire } from "./ecrans/social/FicheBeneficiaire";
import { RapportsSociaux } from "./ecrans/social/RapportsSociaux";
import { SaisieAide } from "./ecrans/social/SaisieAide";
import { Communication } from "./ecrans/Communication";
import { FicheDonateur } from "./ecrans/dons/FicheDonateur";
import { NouveauDon } from "./ecrans/dons/NouveauDon";
import { EcranDuRecu } from "./ecrans/dons/Recu";
import { RegistreDesDons } from "./ecrans/dons/Registre";
import { Biens } from "./ecrans/inventaire/Biens";
import { Etiquettes } from "./ecrans/inventaire/Etiquettes";
import { FicheBien } from "./ecrans/inventaire/FicheBien";
import { Archives } from "./ecrans/courrier/Archives";
import { Registre } from "./ecrans/courrier/Registre";
import { Rapprochements } from "./ecrans/finances/Rapprochements";
import { Utilisateurs } from "./ecrans/parametres/Utilisateurs";
import { Tableau } from "./ecrans/Tableau";
import { TicketDeCaisse } from "./ecrans/TicketDeCaisse";
import { Souches } from "./ecrans/Souches";
import { VerificationCarte, VerificationRecu } from "./ecrans/Verification";
import { VerificationService } from "./ecrans/VerificationService";
import { Versements } from "./ecrans/Versements";

/** Prévient le relais d'e-mails quand une saisie est arrivée au serveur, ou au retour d'internet. */
function Signaux() {
  const { utilisateur: u, enLigne, saisies } = useMagasin();
  const attente = saisies.filter((s) => s.etat === "attente").length;
  useEffect(() => { if (enLigne) void envoyerSignaux(u.uid); }, [u.uid, enLigne, attente]);
  return null;
}

function Ecran() {
  const { chemin, parametres } = useRoute();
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

export function App() {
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
      <FournisseurDeTaches><Ecran /></FournisseurDeTaches>
    </FournisseurDeDonnees>
  );
}
