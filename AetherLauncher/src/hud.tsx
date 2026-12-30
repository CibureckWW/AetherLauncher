import React from "react";
import ReactDOM from "react-dom/client";
import { HudOverlayApp } from "./components/HudOverlayApp";
import "./styles/globals.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <HudOverlayApp />
  </React.StrictMode>,
);
