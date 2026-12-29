import { createRoot, hydrateRoot } from "react-dom/client";
import { initialData } from "./bootstrap";
import type { ProfileLink } from "./features/explorer/model";
import HowPage from "@/features/how/page";
import "./index.css";
import "./how.css";

const root = document.getElementById("root")!;
if (root.querySelector("main")) {
  hydrateRoot(root, <HowPage examples={initialData<ProfileLink[]>()} />);
} else {
  // Keep the guide available in development if the local API is offline.
  createRoot(root).render(<HowPage />);
}
