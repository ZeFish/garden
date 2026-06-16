const domItem = {
  dataset: {
    matiere: "Mathématiques, Sciences, Français"
  }
};
const matieres = domItem.dataset.matiere?.split(",").filter(Boolean) ?? [];
console.log(matieres);
console.log("Includes Sciences?", matieres.includes("Sciences"));
console.log("Includes ' Sciences'?", matieres.includes(" Sciences"));

const cleanMatieres = domItem.dataset.matiere?.split(",").map(s => s.trim()).filter(Boolean) ?? [];
console.log("Cleaned:", cleanMatieres);
console.log("Cleaned includes Sciences?", cleanMatieres.includes("Sciences"));
