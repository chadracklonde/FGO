import { describe, expect, test } from "vitest";
import { COLLECTIONS_SAUVEGARDEES, COLLECTION_SENSIBLE } from "../../src/domaine/administration";
import { CONFIRMATION_REMISE, controlerRemise, GENRES, liensDe, parPaquets, VIDEES } from "../../src/domaine/suppression";

describe("suppression par le compte de secours", () => {
  test("un reçu emporte ses versements, ses écritures et sa page publique", () => {
    expect(liensDe("recus", "r1", {})).toEqual(expect.arrayContaining([{ dans: "versements", champ: "recuId", vaut: "r1" }, { dans: "ecritures", champ: "recuId", vaut: "r1" }, { chemin: "carnets/r1" }]));
    expect(liensDe("versements", "r1_cotisation", { recuId: "r1", codePublic: "abc" })).toEqual([{ chemin: "recus_publics/abc" }, { genre: "recus", id: "r1" }]);
  });
  test("une dépense emporte ses pièces, ses décisions et son paiement ; une paie, ses deux écritures", () => {
    expect(liensDe("depenses", "d1", {})).toEqual(expect.arrayContaining([{ dans: "pieces", champ: "depenseId", vaut: "d1" }, { chemin: "decisions_depenses/d1" }, { chemin: "ecritures/d1" }, { dans: "controles", champ: "objet", vaut: "d1" }]));
    expect(liensDe("paies", "p1", {})).toEqual(expect.arrayContaining([{ chemin: "ecritures/paie_p1_usd" }, { chemin: "ecritures/paie_p1_cdf" }]));
  });
  test("un don emporte sa recette, son bien, son reçu public et sa pièce ; un bien, ses sorties et ses pointages", () => {
    expect(liensDe("dons", "d1", { codePublic: "abc" })).toEqual(expect.arrayContaining(["ecritures/d1", "pieces_dons/d1", "demandes_finances/d1", "decisions_finances/d1", "recus_publics/abc", "biens/d1"].map((chemin) => ({ chemin }))));
    expect(liensDe("donateurs", "x", {})).toEqual([{ dans: "dons", champ: "donateurId", vaut: "x" }]);
    expect(liensDe("biens", "b1", {})).toEqual([{ dans: "sorties", champ: "bienId", vaut: "b1" }, { dans: "pointages", champ: "bienId", vaut: "b1" }]);
    expect(liensDe("depenses", "d1", {})).toEqual(expect.arrayContaining([{ chemin: "achats/d1" }, { chemin: "biens/d1" }]));
  });
  test("aucun genre proposé ne touche aux comptes, au journal, aux paramètres ni aux dossiers sensibles", () => {
    for (const g of GENRES) expect(["utilisateurs", "journal", "parametres", "assistances", COLLECTION_SENSIBLE]).not.toContain(g.collection);
  });
});

describe("remise à zéro", () => {
  test("tout ce qui est sauvegardé s'efface, sauf comptes, paramètres, catégories, rubriques, appareils, journal et ses traces", () => {
    const gardees = ["parametres", "categories", "rubriques", "utilisateurs", "annuaire", "appareils", "journal", "assistances"];
    expect([...COLLECTIONS_SAUVEGARDEES].filter((c) => !VIDEES.includes(c)).sort()).toEqual(gardees.sort());
    expect(VIDEES).toEqual(expect.arrayContaining(["cartes", "recus_publics", "services_publics"]));
    expect(VIDEES).not.toContain(COLLECTION_SENSIBLE);
  });
  test("le motif et la phrase exacte sont exigés", () => {
    expect(controlerRemise("", "")).toHaveLength(2);
    expect(controlerRemise("Fin des essais", CONFIRMATION_REMISE.toLowerCase())).toHaveLength(1);
    expect(controlerRemise("Fin des essais", CONFIRMATION_REMISE)).toEqual([]);
  });
  test("les suppressions partent par paquets", () => {
    expect(parPaquets([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});
