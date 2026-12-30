import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { WindowFrame } from "./components/layout/WindowFrame";
import "./styles/globals.css";

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <WindowFrame>
      <App />
    </WindowFrame>
  </React.StrictMode>,
);
