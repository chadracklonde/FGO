import { lazy, type ComponentType } from "react";

/** Affiché le temps qu'un écran se charge, à sa première ouverture. */
export const Attente = () => <div className="r"><main className="contenu"><p role="status">Chargement…</p></main></div>;

const Indisponible = () => (
  <div className="r">
    <main className="contenu">
      <div className="al warn">Cet écran n'est pas encore sur cet appareil. Vérifiez internet, puis rechargez la page.</div>
      <div className="row"><button type="button" className="btn" onClick={() => location.reload()}>Recharger</button><a className="btn s" href="/">Accueil</a></div>
    </main>
  </div>
);

const RECHARGE = "fgo:recharge";

/** Écran chargé à sa première ouverture. Après une mise à jour, l'ancien fichier n'existe plus : la page se recharge une fois. */
export function lent<P extends object>(charger: () => Promise<ComponentType<P>>) {
  return lazy<ComponentType<P>>(async () => {
    try {
      const ecran = await charger();
      sessionStorage.removeItem(RECHARGE);
      return { default: ecran };
    } catch {
      if (navigator.onLine && !sessionStorage.getItem(RECHARGE)) {
        sessionStorage.setItem(RECHARGE, "1");
        location.reload();
        return new Promise(() => {});
      }
      return { default: Indisponible };
    }
  });
}
