// Maps an AWBB proxy request to a fixture file name. Shared by the recorder and the fake server.
export function fixtureKey(path, params) {
  const rest = Object.entries(params)
    .filter(([k]) => k !== "_path")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  return (path + (rest ? "__" + rest : "")).replace(/[^\w=&-]+/g, "_") + ".json";
}
