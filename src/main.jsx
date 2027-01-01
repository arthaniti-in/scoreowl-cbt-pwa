import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import ScoreOwlPortalEntry from "./components/ScoreOwlPortalEntry.jsx";

const isPortalView =
  new URLSearchParams(window.location.search).get("portal") === "1";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    {isPortalView ? <ScoreOwlPortalEntry /> : <App />}
  </React.StrictMode>
);
