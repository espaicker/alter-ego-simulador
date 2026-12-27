import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./estilo.css";
import { prepararSons } from "./sons.js";

prepararSons(import.meta.glob("../public/sons/*.{ogg,mp3}", { eager: true, query: "?url", import: "default" }));

createRoot(document.getElementById("raiz")).render(<App />);
