import React from "react";
import { initialData } from "./bootstrap";
import type { FirstPage } from "./features/explorer/model";
import ReactDOM from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import Clarity from "@microsoft/clarity";

// Initialize Clarity before rendering
try {
  const clarityProjectId = import.meta.env.VITE_CLARITY_PROJECT_ID; // Changed to use Vite env variable
  if (clarityProjectId) {
    Clarity.init(clarityProjectId);
  } else {
    console.warn("Clarity Project ID not found");
  }
} catch (error) {
  console.error("Failed to initialize Clarity:", error);
}

const root = document.getElementById("root")!;
const initial = initialData<FirstPage>();
const app = (
  <React.StrictMode>
    <App initial={initial} />
  </React.StrictMode>
);
if (initial) ReactDOM.hydrateRoot(root, app);
else ReactDOM.createRoot(root).render(app);
