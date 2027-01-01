import { describe, expect, test } from "vitest";
import { etatActe, prochainPv, type Acte } from "../../src/domaine/conseil";
import { controlerCourrier, prochainCourrier, prochaineCote, suiteSuivante } from "../../src/domaine/courrier";
import { controlerProjet, etatActivite, lireBudgetProjet, resultat, sommeImputee, totalPrevu } from "../../src/domaine/projets";
import { pageDuRapport, periodesDeRapport } from "../../src/domaine/rapports";
import { controlerAide, etatAide, indicateursSociaux, sansLesRenvoyees, statistiquesSociales, type DonneesSociales } from "../../src/domaine/social";

describe("projets", () => {
  test("un projet a un nom et des dates dans l'ordre", () => {
    expect(controlerProjet({ nom: " ", debut: "", fin: null })).toHaveLength(2);
    expect(controlerProjet({ nom: "Scolarité", debut: "2027-01-01", fin: "2026-12-31" })).toEqual(["La fin est avant le début."]);
    expect(controlerProjet({ nom: "Scolarité", debut: "2027-01-01", fin: null })).toEqual([]);
  });
  test("le budget se lit en dollars et se totalise en cents", () => {
    expect(lireBudgetProjet([{ libelle: "Frais", montant: "42,50" }, { libelle: "", montant: "" }])).toEqual({ lignes: [{ libelle: "Frais", cents: 4250 }], motifs: [] });
    expect(lireBudgetProjet([{ libelle: "", montant: "4" }]).motifs).toHaveLength(1);
    expect(lireBudgetProjet([{ libelle: "Frais", montant: "abc" }]).motifs).toHaveLength(1);
    expect(totalPrevu([{ libelle: "a", cents: 100 }, { libelle: "b", cents: 250 }])).toBe(350);
  });
  test("les dépenses imputées ne comptent que les paiements non annulés du projet", () => {
    const e = (id: string, projetId: string | undefined, cents: number) => ({ id, projetId, cents });
    expect(sommeImputee("p", [e("1", "p", 100), e("2", "p", 50), e("3", "q", 7), e("4", undefined, 9)], new Set(["2"]))).toBe(100);
  });
  test("une activité renvoyée puis corrigée attend de nouveau", () => {
    expect(etatActivite({ rang: 1 }, undefined)).toBe("a_valider");
    expect(etatActivite({ rang: 1 }, { rang: 1, valide: false })).toBe("renvoyee");
    expect(etatActivite({ rang: 2 }, { rang: 1, valide: false })).toBe("a_valider");
    expect(etatActivite({ rang: 2 }, { rang: 2, valide: true })).toBe("validee");
  });
  test("un indicateur garde sa dernière mesure", () => {
    const m = (date: string, valeur: number, le: number) => ({ indicateurId: "i", date, valeur, le });
    expect(resultat({ id: "i", cible: 60 }, [m("2026-12-01", 42, 3), m("2026-11-01", 50, 4)])).toEqual({ valeur: 42, part: 0.7 });
    expect(resultat({ id: "i", cible: 0 }, [])).toEqual({ valeur: null, part: 0 });
  });
});

describe("rapports", () => {
  test("périodes proposées : trimestres et années, de la plus récente", () => {
    const p = periodesDeRapport("2027-01-05");
    expect(p[0]).toEqual({ nom: "1er trimestre 2027", de: "2027-01-01", a: "2027-03-31" });
    expect(p[1]).toEqual({ nom: "4e trimestre 2026", de: "2026-10-01", a: "2026-12-31" });
    expect(p.find((x) => x.nom === "Année 2026")).toMatchObject({ de: "2026-01-01", a: "2026-12-31" });
  });
  test("la page téléchargée échappe le texte saisi", () => {
    const page = pageDuRapport({ titre: "Rapport <1>", periode: "2026", auteur: "A & B", date: "2026-12-31", chiffres: { "Budget prévu": "10,00 $" }, texte: "ligne 1\n<script>x</script>" });
    expect(page).toContain("Rapport &lt;1&gt;");
    expect(page).not.toContain("<script>");
    expect(page).toContain("A &amp; B");
  });
});

describe("bénéficiaires", () => {
  const aide = { date: "2026-12-10", nature: "vivres" as const, enDon: false, remiseLe: null };
  test("une aide en argent ne vient pas d'un don en nature", () => {
    const s = { beneficiaireId: "b", date: "2026-12-10", nature: "argent" as const, montant: 100, enDon: true };
    expect(controlerAide(s)).toHaveLength(1);
    expect(controlerAide({ ...s, enDon: false })).toEqual([]);
    expect(controlerAide({ ...s, enDon: false, montant: null, date: "" })).toHaveLength(2);
  });
  test("une aide payée par la fondation se remet après l'approbation", () => {
    expect(etatAide(aide, false, undefined)).toBe("a_demander");
    expect(etatAide(aide, true, undefined)).toBe("en_circuit");
    expect(etatAide(aide, true, { approuve: false })).toBe("rejetee");
    expect(etatAide(aide, true, { approuve: true })).toBe("a_remettre");
    expect(etatAide({ ...aide, enDon: true }, false, undefined)).toBe("a_remettre");
    expect(etatAide({ ...aide, remiseLe: "2026-12-11" }, true, { approuve: true })).toBe("remise");
  });
  const d: DonneesSociales = {
    beneficiaires: [{ id: "b" }, { id: "c" }],
    associations: [{ active: true }, { active: false }],
    aides: [{ remiseLe: "2026-12-11" }, { remiseLe: null }, { remiseLe: "2025-01-01" }],
    accompagnements: [{ date: "2026-11-02", participantes: 20 }, { date: "2026-02-02", participantes: 5 }],
    formations: [{ date: "2026-10-03", femmes: 22, hommes: 2 }, { date: "2025-10-03", femmes: 9, hommes: 9 }],
    dossiers: [{ type: "enfant", ouvertLe: "2026-05-01", closLe: null }, { type: "famille", ouvertLe: "2025-05-01", closLe: "2026-06-01" }, { type: "enfant", ouvertLe: "2025-05-01", closLe: "2025-12-01" }],
  };
  test("chiffres de l'année, sans aucun nom", () => {
    expect(statistiquesSociales(d, 2026)).toEqual({ annee: 2026, personnes: 2, associations: 1, aides: 1, enfants: 1, familles: 0, dossiersOuverts: 1, femmesAccompagnees: 25, femmesFormees: 22, hommesFormes: 2 });
  });
  test("indicateurs d'une période", () => {
    expect(indicateursSociaux(d, "2026-10-01", "2026-12-31")).toEqual({ "Femmes accompagnées": 20, "Associations actives": 1, "Participants aux formations": 24, "Dont femmes": 22, "Dossiers de protection suivis": 1 });
    expect(indicateursSociaux(d, "2026-01-01", "2026-12-31")["Dossiers de protection suivis"]).toBe(2);
  });
});

describe("conseil et courrier", () => {
  test("numéros suivants, par année et par sens", () => {
    expect(prochainPv(["PV-2026-09", "PV-2025-12"], "2026-12-31")).toBe("PV-2026-10");
    expect(prochainPv([], "2027-01-02")).toBe("PV-2027-01");
    expect(prochainCourrier("recu", ["A-2026-040", "D-2026-090"], "2026-12-31")).toBe("A-2026-041");
    expect(prochainCourrier("envoye", [], "2026-12-31")).toBe("D-2026-001");
    expect(prochaineCote("administration", ["ADM-009", "CON-014"])).toBe("ADM-010");
  });
  test("seule une décision stratégique attend le Président", () => {
    const a = (strategique: boolean) => ({ strategique }) as Acte;
    expect(etatActe(a(false), undefined)).toBe("pris");
    expect(etatActe(a(true), undefined)).toBe("a_valider");
    expect(etatActe(a(true), { valide: true })).toBe("valide");
    expect(etatActe(a(true), { valide: false })).toBe("renvoye");
  });
  test("un courrier se traite puis s'archive", () => {
    expect(suiteSuivante("a_traiter")).toBe("traite");
    expect(suiteSuivante("traite")).toBe("archive");
    expect(suiteSuivante("envoye")).toBe("archive");
    expect(suiteSuivante("archive")).toBeNull();
    expect(controlerCourrier({ date: "2026-12-31", correspondant: "", objet: "" }, "2026-12-31")).toHaveLength(1);
    expect(controlerCourrier({ date: "2027-01-01", correspondant: "a", objet: "b" }, "2026-12-31")).toHaveLength(1);
  });
});

test("une activité renvoyée ne compte pas ; corrigée, elle compte de nouveau", () => {
  const renvoi = [{ id: "a", valide: false, rang: 1 }];
  expect(sansLesRenvoyees([{ id: "a", rang: 1 }, { id: "b", rang: 1 }], renvoi).map((x) => x.id)).toEqual(["b"]);
  expect(sansLesRenvoyees([{ id: "a", rang: 2 }], renvoi)).toHaveLength(1);
});
