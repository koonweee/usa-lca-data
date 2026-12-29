import type { ReactNode } from "react";

export function PageFooter({ coverage }: { coverage?: ReactNode }) {
  return (
    <footer className="wrap app-footer">
      <p>
        <a
          href="https://github.com/koonweee/usa-lca-data"
          target="_blank"
          rel="noreferrer"
        >
          Built
        </a>{" "}
        by{" "}
        <a
          href={"https://github.com/koonweee"}
          target="_blank"
          rel="noreferrer"
        >
          Jeremy
        </a>
        {", "}
        <a
          href={"https://github.com/chuyouchia"}
          target="_blank"
          rel="noreferrer"
        >
          Jacob
        </a>
        {" and "}
        <a
          href={"https://github.com/iamgenechua"}
          target="_blank"
          rel="noreferrer"
        >
          Gene
        </a>
        .
      </p>
      {coverage}
    </footer>
  );
}
