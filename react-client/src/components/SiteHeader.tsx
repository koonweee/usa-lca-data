export default function SiteHeader({
  returnUrl = "/",
  guideUrl,
}: {
  returnUrl?: string;
  guideUrl?: string;
}) {
  return (
    <header>
      <nav className="wrap">
        <a className="wordmark" href={returnUrl} aria-label="h1b1.work">
          <span>h1b1</span>
          <span className="dot">.</span>
          <span className="work">work</span>
        </a>
        <a className="navitem" href={guideUrl || returnUrl}>
          {guideUrl ? "H-1B1 guide" : "Find employers"}
        </a>
      </nav>
    </header>
  );
}
