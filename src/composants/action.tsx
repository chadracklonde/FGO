import { useState } from "react";

/** Lance une écriture en ligne, attend la réponse et affiche le résultat. */
export function useAction() {
  const [message, setMessage] = useState<{ cls: "ok" | "bad"; texte: string } | null>(null);
  const [attente, setAttente] = useState(false);

  async function lancer(ecrire: () => Promise<unknown>, succes: string): Promise<boolean> {
    setMessage(null);
    setAttente(true);
    try {
      await ecrire();
      setMessage({ cls: "ok", texte: succes });
      return true;
    } catch (e) {
      // Les erreurs de Firebase portent un code et un texte en anglais.
      const { code, message: texte } = e as { code?: string; message: string };
      setMessage({ cls: "bad", texte: code ? (code.includes("permission") ? "Le serveur a refusé cette modification." : "La modification n'a pas abouti. Vérifiez la connexion et réessayez.") : texte });
      return false;
    } finally {
      setAttente(false);
    }
  }

  return {
    lancer,
    attente,
    refuser: (texte: string) => setMessage({ cls: "bad", texte }),
    effacer: () => setMessage(null),
    avis: message && <div className={`al ${message.cls}`} role={message.cls === "bad" ? "alert" : "status"}>{message.texte}</div>,
  };
}
