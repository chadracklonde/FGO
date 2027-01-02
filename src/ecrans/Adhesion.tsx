import { useEffect, useState, type FormEvent, type HTMLInputTypeAttribute } from "react";
import { Coquille } from "../composants/Coquille";
import { Lien, useVisite } from "../composants/Route";
import { dateDeMiseEnService } from "../domaine/association";
import { formatNumero } from "../domaine/numeros";
import { estMineur, FICHE_VIDE, manquesDeLaFiche, nomComplet, numeroDeFiche, premierMoisApresAdhesion, SITUATIONS, STATUTS, type Membre, type SaisieFiche } from "../domaine/membre";
import { aujourdhui, formatDate, moisDe } from "../domaine/mois";
import { formatUsd, lireMontant } from "../domaine/montants";
import { peutEditerFiches, peutEncaisser } from "../domaine/roles";
import { tarifDuMois } from "../domaine/tarifs";
import { lireAppareil } from "../donnees/appareil";
import { reduirePhoto } from "../donnees/images";
import { useMagasin } from "../donnees/magasin";
import { creerMembre } from "../donnees/membres";
import { parMontant } from "./Membres";

export const SEXES = ["Féminin", "Masculin"];
export const ETATS_CIVILS = ["Célibataire", "Marié(e)", "Veuf ou veuve", "Divorcé(e)"];
export const ETUDES = ["Aucun", "Primaire", "Secondaire", "Diplômé d'État", "Graduat", "Licence ou master", "Doctorat"];

type ChampTexte = { [K in keyof SaisieFiche]: SaisieFiche[K] extends string ? K : never }[keyof SaisieFiche];

export function Adhesion() {
  const d = useMagasin();
  const jour = aujourdhui();
  const neuve = (): SaisieFiche => ({ ...FICHE_VIDE, dateAdhesion: jour, dateSignature: jour });
  const [f, setF] = useState(neuve);
  const [photo, setPhoto] = useState<string | null>(null);
  const [erreur, setErreur] = useState("");
  const [cree, setCree] = useState<Membre | null>(null);

  // « Adhésion » touché de nouveau dans le menu, une fois la fiche enregistrée : une fiche vide s'ouvre.
  const visite = useVisite();
  useEffect(() => { if (cree) { setF(neuve()); setPhoto(null); setCree(null); } }, [visite]);

  const mettre = (o: Partial<SaisieFiche>) => { setF((x) => ({ ...x, ...o })); setErreur(""); };
  const champ = (k: ChampTexte, label: string, type: HTMLInputTypeAttribute = "text", plus: object = {}) => (
    <label className="f">{label}<input type={type} value={f[k]} onChange={(e) => mettre({ [k]: e.target.value })} {...plus} /></label>
  );
  const liste = (k: ChampTexte, label: string, options: string[]) => (
    <label className="f">{label}<select value={f[k]} onChange={(e) => mettre({ [k]: e.target.value })}><option value="">Choisir</option>{options.map((o) => <option key={o}>{o}</option>)}</select></label>
  );

  const mois = moisDe(f.dateAdhesion || jour);
  const categorie = d.categories.find((c) => c.id === f.categorieId);
  const paye = lireMontant(f.adhesionPayee, "USD");
  const montant = f.ancien ? (paye === null ? null : formatUsd(paye)) : categorie ? formatUsd(tarifDuMois(categorie.tarifs, mois).adhesionCents) : null;
  const mineur = f.type === "personne" && f.dateNaissance !== "" && estMineur(f.dateNaissance, jour);
  const miseEnService = dateDeMiseEnService(d.association);
  const appareil = lireAppareil(d.utilisateur.uid);

  async function choisirPhoto(fichier: File | undefined) {
    if (!fichier) return;
    try {
      setPhoto(await reduirePhoto(fichier));
      setErreur("");
    } catch {
      setErreur("Cette image n'a pas pu être lue. Prenez une autre photo.");
    }
  }

  function enregistrer(e: FormEvent) {
    e.preventDefault();
    const manque = manquesDeLaFiche(f, jour, miseEnService);
    if (manque.length) return setErreur(`Pour enregistrer, complétez : ${manque.join(", ")}.`);
    if (!d.complet || !appareil) return setErreur("Cet appareil doit se connecter une première fois à internet pour recevoir les données et sa série de numéros.");
    setCree(creerMembre(d.utilisateur.uid, f, categorie!, photo));
    scrollTo(0, 0);
  }

  if (!peutEditerFiches(d.utilisateur))
    return <Coquille titre="Adhésion" chemin="/adhesion"><div className="card">Votre rôle ne permet pas de créer une fiche.</div></Coquille>;

  if (cree)
    return (
      <Coquille titre="Adhésion" chemin="/adhesion">
        <div className="card" style={{ borderColor: "#1b7a2f" }}>
          <h2>Fiche {numeroDeFiche(cree)} enregistrée</h2>
          <p>{nomComplet(cree)} · {categorie?.nom} · adhésion {formatUsd(cree.adhesionCents)}.</p>
          <p className="note">{cree.ancien ? "Membre déjà enregistré avant la mise en service : l'adhésion est notée comme payée, sans reçu ni recette." : "La carte de membre sera délivrée quand l'adhésion sera entièrement payée."}</p>
          <div className="row">
            {peutEncaisser(d.utilisateur, jour) && <Lien a={`/encaisser?membre=${cree.id}`} className="btn">Encaisser l'adhésion</Lien>}
            <Lien a={`/fiche-adhesion?membre=${cree.id}`} className="btn s">Imprimer la fiche à signer</Lien>
            <button type="button" className="btn s" onClick={() => { setF(neuve()); setPhoto(null); setCree(null); }}>Saisir une autre fiche</button>
          </div>
        </div>
      </Coquille>
    );

  return (
    <Coquille titre="Adhésion" chemin="/adhesion">
      <form className="col" onSubmit={enregistrer} noValidate>
        <div className="card">
          <h2>Fiche</h2>
          <div className="row" style={{ alignItems: "flex-start", gap: 16 }}>
            <div className="cadre-photo">{photo ? <img src={photo} alt="Photo du membre" /> : <span className="note">Photo</span>}</div>
            <div className="col" style={{ gap: 8, flex: 1, minWidth: 180 }}>
              <div className="dl"><span>Numéro de fiche</span><span className="num">{appareil ? `${formatNumero(appareil.serie, appareil.membre + 1)} / ${jour.slice(0, 4)}` : "à attribuer"}</span></div>
              <p className="note">{appareil ? `Attribué par l'appareil (série ${appareil.serie}).` : "Connectez cet appareil à internet pour recevoir sa série."}</p>
              <label className="btn s fichier">{photo ? "Reprendre la photo" : "Prendre ou choisir la photo"}<input type="file" accept="image/*" onChange={(e) => void choisirPhoto(e.target.files?.[0])} /></label>
            </div>
          </div>
        </div>

        <div className="card">
          <h2>Identité</h2>
          <div className="g3 fixe">
            {champ("nom", "Nom *")}{champ("postnom", "Post-nom")}{champ("prenom", f.type === "personne" ? "Prénom *" : "Prénom")}
            {champ("lieuNaissance", "Lieu de naissance")}{champ("dateNaissance", "Date de naissance", "date", { max: jour })}{liste("sexe", "Sexe", SEXES)}
            {liste("etatCivil", "État civil", ETATS_CIVILS)}{champ("profession", "Profession")}{liste("etudes", "Niveau d'études", ETUDES)}
          </div>
          {mineur && <div className="al warn">Personne mineure : la photo et l'historique seront masqués sur la page publique du code QR.</div>}
        </div>

        <div className="card">
          <h2>Coordonnées et origine</h2>
          <div className="g3 fixe">
            {champ("adresse", "Adresse")}{champ("telephone", "Téléphone", "tel")}{champ("email", "E-mail", "email")}
            {champ("province", "Province d'origine")}{champ("nationalite", "Nationalité")}{champ("qualite", "Qualité ou fonction")}
          </div>
        </div>

        <div className="card">
          <h2>Adhésion</h2>
          <div className="g3 fixe">
            <label className="f">Type de membre
              <select value={f.type} onChange={(e) => mettre({ type: e.target.value as SaisieFiche["type"] })}><option value="personne">Personne</option><option value="groupe">Groupe</option></select>
            </label>
            <label className="f">Catégorie *
              <select value={f.categorieId} onChange={(e) => mettre({ categorieId: e.target.value })}>
                <option value="">Choisir</option>
                {d.categories.filter((c) => c.active).sort(parMontant(mois)).map((c) => <option key={c.id} value={c.id}>{c.nom} · {formatUsd(tarifDuMois(c.tarifs, mois).cotisationCents)} par mois</option>)}
              </select>
            </label>
            <label className="f">Statut
              <select value={f.statut} onChange={(e) => mettre({ statut: e.target.value as SaisieFiche["statut"] })}>{Object.entries(STATUTS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>
            </label>
            {champ("dateAdhesion", "Date d'adhésion", "date")}
            <label className="f">Premier mois dû
              <input type="month" value={f.premierMoisDu || premierMoisApresAdhesion(f.dateAdhesion || jour)} onChange={(e) => mettre({ premierMoisDu: e.target.value })} />
            </label>
            <div className="col" style={{ gap: 4 }}><span className="etiquette">Montant d'adhésion</span><strong style={{ fontSize: 22, color: "#1b7a2f" }} className="num">{montant ?? (f.ancien ? "À saisir" : "Selon la catégorie")}</strong></div>
          </div>
          <div className="col" style={{ gap: 6 }}>
            <label className="ck"><input type="checkbox" checked={f.ancien} disabled={!miseEnService} onChange={(e) => mettre({ ancien: e.target.checked, adhesionPayee: "" })} /><span>Membre déjà enregistré avant la mise en service{miseEnService && ` (${formatDate(miseEnService)})`}</span></label>
            {f.ancien && <div className="g3 fixe">{champ("adhesionPayee", "Adhésion déjà payée (USD)", "text", { inputMode: "decimal", autoComplete: "off" })}</div>}
            <p className="note">{f.ancien ? "Ce montant est noté sur la fiche, sans reçu ni recette. L'adhésion est considérée comme payée à la date d'adhésion." : "Un nouveau membre paie l'adhésion au tarif de sa catégorie."}</p>
            {!miseEnService && <p className="note">L'administrateur technique doit d'abord régler la date de mise en service pour enregistrer un ancien membre.</p>}
          </div>
          {!f.premierMoisDu && <p className="note">Si vous ne changez pas le premier mois dû, il suivra le mois où l'adhésion sera entièrement payée.</p>}
          <div className="col" style={{ gap: 6 }} role="group" aria-label="Situation">
            <span className="etiquette">Situation</span>
            <div className="row">
              {SITUATIONS.map((s) => {
                const on = f.situations.includes(s);
                return <button key={s} type="button" className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => mettre({ situations: on ? f.situations.filter((x) => x !== s) : [...f.situations, s] })}>{s}</button>;
              })}
            </div>
            <p className="note">La situation n'apparaît jamais sur la page publique.</p>
          </div>
        </div>

        <div className="card">
          <h2>Déclaration et signatures</h2>
          <label className="ck">
            <input type="checkbox" checked={f.declarationLue} onChange={(e) => mettre({ declarationLue: e.target.checked })} />
            <span>{nomComplet(f) || "Le membre"} déclare avoir lu le statut et le règlement de la {d.association.nom}. *</span>
          </label>
          <div className="g3 fixe">
            {champ("dateSignature", "Date de signature", "date")}
            <div className="signature-vide"><strong>Signature du membre</strong><p className="note">À la main, sur la fiche imprimée.</p></div>
            <div className="signature-vide"><strong>Direction Exécutive</strong><p className="note">À la main, sur la fiche imprimée.</p></div>
          </div>
        </div>
        {erreur && <div className="al bad" role="alert">{erreur}</div>}
        <div className="row"><button type="submit" className="btn">Enregistrer la fiche</button><Lien a="/fiche-adhesion" className="btn s">Imprimer une fiche vierge</Lien></div>
      </form>
    </Coquille>
  );
}
