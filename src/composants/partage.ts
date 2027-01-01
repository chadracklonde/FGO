/** Ouvre le partage du téléphone (WhatsApp, SMS) ; à défaut, copie le texte. L'utilisateur confirme l'envoi. */
export async function partager(title: string, text: string): Promise<"partage" | "copie" | "annule"> {
  try {
    if (navigator.share) {
      await navigator.share({ title, text });
      return "partage";
    }
    await navigator.clipboard.writeText(text);
    return "copie";
  } catch (e) {
    if ((e as Error).name === "AbortError") return "annule";
    throw e;
  }
}

export function telecharger(nom: string, contenu: BlobPart | BlobPart[], type: string): void {
  const url = URL.createObjectURL(new Blob([contenu].flat(), { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
