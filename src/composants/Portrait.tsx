import type { LecturePhoto } from "../donnees/membres";
import { Silhouette } from "../impressions/Carte";

export const Portrait = ({ photo, absente, nom = "Photo du membre" }: LecturePhoto & { nom?: string }) => (
  <div className="portrait">{photo ? <img src={photo} alt={nom} /> : photo === undefined && !absente ? <span className="note" role="status">Chargement…</span> : <Silhouette />}</div>
);

export const PhotoAbsente = ({ absente }: Pick<LecturePhoto, "absente">) =>
  absente && <p className="note" role="status">La photo n'est pas sur cet appareil. Elle s'affichera dès que le serveur répondra.</p>;
