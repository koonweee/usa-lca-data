import { renderToString } from "react-dom/server";
import HowPage from "@/features/how/page";
import type { ProfileLink } from "./features/explorer/model";

export function render(examples: ProfileLink[]) {
  return renderToString(<HowPage examples={examples} />);
}
