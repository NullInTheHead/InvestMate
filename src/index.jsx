import { emulator, guestTour } from "./firebase";
import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "@fontsource-variable/manrope";
import { AuthProvider } from "./context/AuthContext";
import App from "./App";
import "./index.css";
import "./styles/Portfolio.css";
import "./styles/Forms.css";
import "./styles/Responsive.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter basename={guestTour ? "/demo" : "/"}>
      {emulator && (
        <div className="emulator" role="status">
          Local Firebase emulators · Use test credentials only
        </div>
      )}
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
