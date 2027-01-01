import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";
import { auth } from "./donnees/firebase";
import { Connexion } from "./ecrans/Connexion";

export function App() {
  const [compte, setCompte] = useState<User | null | undefined>(undefined);
  useEffect(() => onAuthStateChanged(auth, setCompte), []);
  if (compte === undefined) return null;
  return compte ? <p>{compte.email}</p> : <Connexion />;
}
