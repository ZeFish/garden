import mermaid from 'mermaid';
try {
  mermaid.initialize({
    theme: 'base',
    themeVariables: {
      primaryColor: 'var(--test-color)'
    }
  });
  console.log("Success!");
} catch (e) {
  console.error("Error:", e.message);
}
