import "@fontsource/figtree/600.css";
import "@fontsource/figtree/800.css";
import "@fontsource/source-sans-3/400.css";
import "@fontsource/source-sans-3/600.css";
import "@fontsource/source-sans-3/700.css";
import "@fontsource-variable/archivo/standard.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { reprendreLEffacement } from "./donnees/compte";
import "./styles.css";

void reprendreLEffacement().then(() =>
  createRoot(document.getElementById("racine")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ));
