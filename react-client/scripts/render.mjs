const origin = "https://h1b1.work";
function json(value) {
  return JSON.stringify(value).replaceAll("<", "\\u003c");
}
function escape(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
function render(template, { html, initial, name, path }) {
  const data = initial
    ? '<script id="initial-data" type="application/json">' +
      json(initial) +
      "</script>"
    : "";
  const schema = path
    ? {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: ["H-1B1 employers", name].map((label, i) => ({
          "@type": "ListItem",
          position: i + 1,
          name: label,
          item: origin + (i ? path : "/"),
        })),
      }
    : {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "h1b1.work",
        url: origin + "/",
      };
  const root = '<div id="root"></div>';
  if (!template.includes(root)) throw Error("Missing React root");
  return template
    .replace(
      "</head>",
      () =>
        '<script type="application/ld+json">' +
        json(schema) +
        "</script></head>",
    )
    .replace(root, () => '<div id="root">' + html + "</div>" + data);
}

// Standalone profiles share the app stylesheet but need no client bundle.
function profileTemplate(home, profile) {
  const title = escape(profile.title),
    description = escape(profile.description);
  const url = origin + profile.path;
  return home
    .replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<link rel="modulepreload"[^>]*>/g, "")
    .replace(/<meta name="google-site-verification"[^>]*>/, "")
    .replace(/<title>.*?<\/title>/, () => "<title>" + title + "</title>")
    .replace(
      /((?:name|property)="(?:og:|twitter:)?(description|title|url)" content=")[^"]*"/g,
      (_, prefix, key) => prefix + { title, description, url }[key] + '"',
    )
    .replace(
      /<link rel="canonical"[^>]*>/,
      () => '<link rel="canonical" href="' + url + '" />',
    );
}

export function renderPages({ home, guide, profiles }, main, how) {
  const output = new Map([
    ["/", render(main, home)],
    ["/how", render(how, { ...guide, name: "H-1B1 visa guide", path: "/how" })],
  ]);
  for (const p of profiles)
    output.set(p.path, render(profileTemplate(main, p), p));
  const urls = [...output.keys()];
  output.set(
    "/sitemap.xml",
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls
        .map((path) => "  <url><loc>" + origin + path + "</loc></url>")
        .join("\n") +
      "\n</urlset>\n",
  );
  return output;
}
