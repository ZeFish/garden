
const API_URL = 'http://localhost:8089/api/notes';

const notes = [
  {
    title: "The Geometry of Type",
    content: "Swiss design isn't about style, it's about the grid. Josef Müller-Brockmann taught us that the grid is an organizational system that allows us to achieve results with more speed, reliability, and precision. It creates a mathematical harmony that the eye perceives as order.",
    visibility: "public"
  },
  {
    title: "Gutenberg’s Ghost",
    content: "In 1455, Johannes Gutenberg printed his 42-line Bible on an invisible baseline grid. Every line sat perfectly aligned across pages. This rhythm is the heartbeat of typography. Without it, the eye wanders; with it, the mind focuses.",
    visibility: "public"
  },
  {
    title: "The 120% Rule",
    content: "Aldus Manutius, the Venetian printer, discovered that the perfect line spacing for reading isn't a fixed number, but a ratio. 120% of the font size (1.2 line-height) provides enough 'air' for the eye to return to the start of the next line without getting lost.",
    visibility: "public"
  },
  {
    title: "Digital Compost",
    content: "The web is full of digital landfills—data that stays alive forever despite being forgotten. Standard.garden introduces the concept of compost: if a thought isn't visited or tended to for 2 years, it returns to the earth. Sustainability through intentional decay.",
    visibility: "public"
  },
  {
    title: "Slow Publishing",
    content: "We have been trained by algorithms to value 'newness' over 'substance.' Slow publishing is the act of planting seeds in a digital garden rather than shouting into a feed. It values the compounding of knowledge over the dopamine of the notification.",
    visibility: "public"
  },
  {
    title: "E-Ink Constraints",
    content: "Designing for E-ink is a beautiful constraint. You lose color, you lose high-speed refresh, you lose backlighting. What you gain is clarity, focus, and extreme energy efficiency. A standard.garden note is designed to be read as comfortably on a Kindle as on a high-end monitor.",
    visibility: "public"
  }
];

async function plantNotes() {
  console.log("🌱 Starting to plant notes...");
  
  for (const note of notes) {
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(note)
      });
      
      const result = await response.json();
      if (result.success) {
        console.log(`✅ Planted: "${note.title}" -> ${result.url}`);
      } else {
        console.error(`❌ Failed to plant "${note.title}":`, result.error);
      }
    } catch (err) {
      console.error(`❌ Error planting "${note.title}":`, err.message);
    }
  }
  
  console.log("🏁 Finished planting.");
}

plantNotes();
