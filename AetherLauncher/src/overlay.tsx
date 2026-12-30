import React from "react";
import ReactDOM from "react-dom/client";
import { OverlayApp } from "./components/OverlayApp";
import "./styles/globals.css";

document.body.classList.add("overlay-body");

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <OverlayApp />
  </React.StrictMode>,
);
