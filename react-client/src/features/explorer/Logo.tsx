import { useState } from "react";
import { Building2 } from "lucide-react";
export default function Logo({
  name,
  suggestion = false,
  logoKey,
}: {
  name: string;
  suggestion?: boolean;
  logoKey?: string | null;
}) {
  const [failed, setFailed] = useState<string>();
  const key =
    logoKey && logoKey !== failed && /^[a-z0-9_-]+$/.test(logoKey)
      ? logoKey
      : null;
  if (!key && suggestion) return <Building2 aria-hidden size={18} />;
  return (
    <span className={"logo " + (key || "fallback")} aria-hidden>
      {key ? (
        <img
          onError={() => setFailed(key)}
          src={"/brands/" + key + ".svg"}
          alt=""
        />
      ) : (
        name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()
      )}
    </span>
  );
}
