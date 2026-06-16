const itemMatiere = "Mathématiques,Sciences";
const dataMatiere = itemMatiere.split(",").filter(Boolean);
console.log(dataMatiere);

const activeSubject = "Mathématiques";
const subjectMatch = dataMatiere.includes(activeSubject);
console.log("Match?", subjectMatch);
