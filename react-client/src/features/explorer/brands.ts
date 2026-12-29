export type Organization = {
  displayName: string;
  logoKey: string | null;
  careersUrl: string | null;
};
export function careersSite(org?: Organization) {
  if (!org?.careersUrl) return null;
  try {
    const url = new URL(org.careersUrl);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
