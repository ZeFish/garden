const appCovers = {
  "../../apps/activites/math-art-lab/cover.png": { default: "image.png" }
};

function resolveCover(entryId) {
  const folder = entryId.replace(/\/manifest\.\w+$/, "");
  const match = Object.entries(appCovers).find(
    ([path]) =>
      path.includes(`/${folder}/cover`) || path.includes(`/${folder}/thumb`),
  );
  return match?.[1]?.default ?? "";
}

console.log("Original regex with 'activites/math-art-lab/manifest':", resolveCover("activites/math-art-lab/manifest"));

function resolveCoverFixed(entryId) {
  const folder = entryId.replace(/\/manifest(?:\.\w+)?$/, "");
  const match = Object.entries(appCovers).find(
    ([path]) =>
      path.includes(`/${folder}/cover`) || path.includes(`/${folder}/thumb`),
  );
  return match?.[1]?.default ?? "";
}

console.log("Fixed regex with 'activites/math-art-lab/manifest':", resolveCoverFixed("activites/math-art-lab/manifest"));
