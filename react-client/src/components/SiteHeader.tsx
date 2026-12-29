import { BookOpen, Search } from "lucide-react";

export default function SiteHeader({
  returnUrl = "/",
  guideUrl,
}: {
  returnUrl?: string;
  guideUrl?: string;
}) {
  const Icon = guideUrl ? BookOpen : Search;
  return (
    <header>
      <nav className="wrap">
        <a className="wordmark" href={returnUrl} aria-label="h1b1.work">
          <span>h1b1</span>
          <span className="dot">.</span>
          <span className="work">work</span>
        </a>
        <a className="navitem" href={guideUrl || returnUrl}>
          <Icon size={17} strokeWidth={1.75} aria-hidden />
          {guideUrl ? "H-1B1 guide" : "Find employers"}
        </a>
      </nav>
    </header>
  );
}
