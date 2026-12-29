// The data is written as escaped JSON alongside the prerendered React root.
export function initialData<T>(): T | undefined {
  const json = document.getElementById("initial-data")?.textContent;
  return json ? JSON.parse(json) : undefined;
}
