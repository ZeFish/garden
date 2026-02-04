# Academic Math Plugin - LaTeX/KaTeX Support

## Overview

The Academic Math plugin enables beautiful mathematical notation rendering using [KaTeX](https://katex.org/), a fast, easy-to-use JavaScript library for TeX math rendering on the web.

## Status: ✅ ACTIVE

The LaTeX plugin is **fully functional** and automatically activates when mathematical notation is detected in your notes.

## Features

- **Automatic Detection**: Activates when math syntax is found
- **Multiple Delimiter Styles**: Supports `$...$`, `$$...$$`, `\(...\)`, and `\[...\]`
- **Fast Rendering**: KaTeX is significantly faster than MathJax
- **Beautiful Typography**: Integrates seamlessly with Standard Garden's design system
- **Performance Conscious**: Only loads when needed (~300KB total)

## How to Use

### Method 1: Explicit Declaration (Recommended)

Add to your note's frontmatter:

```yaml
---
title: My Math Notes
type: math
---
```

### Method 2: Automatic Detection

The plugin automatically activates when it detects:

1. **Inline math delimiters**: `$E = mc^2$`
2. **Display math delimiters**: `$$x = \frac{-b \pm \sqrt{b^2-4ac}}{2a}$$`
3. **LaTeX delimiters**: `\(inline\)` or `\[display\]`
4. **LaTeX commands**: `\frac`, `\sum`, `\int`, `\sqrt`, `\alpha`, `\beta`, etc.

## Syntax Examples

### Inline Math

```markdown
The famous equation $E = mc^2$ demonstrates mass-energy equivalence.

The Pythagorean theorem states that $a^2 + b^2 = c^2$ for right triangles.
```

**Renders as:**  
The famous equation $E = mc^2$ demonstrates mass-energy equivalence.

### Display Math (Block)

```markdown
The quadratic formula:

$$
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$
```

**Renders as:**  
$$
x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}
$$

### Complex Equations

```markdown
Maxwell's equations in differential form:

$$
\begin{aligned}
\nabla \cdot \mathbf{E} &= \frac{\rho}{\epsilon_0} \\
\nabla \cdot \mathbf{B} &= 0 \\
\nabla \times \mathbf{E} &= -\frac{\partial \mathbf{B}}{\partial t} \\
\nabla \times \mathbf{B} &= \mu_0\mathbf{J} + \mu_0\epsilon_0\frac{\partial \mathbf{E}}{\partial t}
\end{aligned}
$$
```

### Greek Letters and Symbols

```markdown
Greek letters: $\alpha, \beta, \gamma, \Delta, \Omega$

Sum notation: $\sum_{i=1}^{n} i = \frac{n(n+1)}{2}$

Integral: $\int_0^\infty e^{-x^2} dx = \frac{\sqrt{\pi}}{2}$
```

## Supported Delimiters

| Delimiter | Type | Example |
|-----------|------|---------|
| `$...$` | Inline | `$E = mc^2$` |
| `$$...$$` | Display (block) | `$$\int_a^b f(x)dx$$` |
| `\(...\)` | LaTeX inline | `\(E = mc^2\)` |
| `\[...\]` | LaTeX display | `\[\int_a^b f(x)dx\]` |

## Technical Details

### Implementation

The plugin consists of three components:

1. **Plugin Definition** (`apps/web/src/press/plugins/academic-math/index.js`)
   - Detection logic
   - Library references
   - Configuration

2. **Initialization Script** (`apps/web/public/plugins/katex-init.js`)
   - Waits for KaTeX and auto-render to load
   - Calls `renderMathInElement()` with configuration
   - Uses exponential backoff for reliability

3. **External Libraries** (loaded from CDN)
   - KaTeX core library (~150KB)
   - Auto-render extension (~150KB)
   - CSS stylesheet (~30KB)

### Configuration

The plugin uses these KaTeX options:

```javascript
{
  delimiters: [
    { left: '$$', right: '$$', display: true },
    { left: '$', right: '$', display: false },
    { left: '\\[', right: '\\]', display: true },
    { left: '\\(', right: '\\)', display: false },
  ],
  throwOnError: false,    // Gracefully handle invalid LaTeX
  errorColor: '#cc0000',  // Red color for errors
  trust: false,           // Security: disable \includegraphics, etc.
  strict: false,          // Allow some non-standard LaTeX
  output: 'html',         // Use HTML for better performance
}
```

### Performance

- **Without math**: 0 bytes loaded (plugin doesn't activate)
- **With math**: ~300KB total (KaTeX + auto-render + CSS)
- **Rendering speed**: Near-instant for typical equations
- **Server-side**: No server processing needed (client-side only)

## Testing

### Test File

Visit `/plugins/test-katex.html` in your browser to test the plugin with various math expressions.

### Example Note

See `/apps/web/content/examples/math-example.md` for a comprehensive example of mathematical notation.

### Manual Testing

1. Create a new note with math content
2. Add `type: math` to frontmatter (optional but recommended)
3. Include some equations using `$...$` or `$$...$$`
4. View the note in the browser
5. Math should render automatically

## Troubleshooting

### Math Not Rendering

**Symptoms**: You see `$E = mc^2$` instead of rendered equation.

**Possible Causes**:
1. Plugin didn't detect math content (add `type: math` to frontmatter)
2. JavaScript disabled in browser
3. CDN blocked by firewall/ad blocker
4. Invalid LaTeX syntax

**Solutions**:
- Add `type: math` to your note's frontmatter
- Check browser console for errors
- Try viewing with different browser/network
- Validate your LaTeX syntax at [katex.org](https://katex.org/)

### Partial Rendering

**Symptoms**: Some equations render, others don't.

**Possible Cause**: Invalid LaTeX syntax in specific equations.

**Solution**: Check console for KaTeX error messages. Common issues:
- Unmatched delimiters (`$...$` not closed)
- Unsupported commands (some LaTeX packages not available)
- Nested delimiters (use `\text{...}` for text inside math)

### Performance Issues

**Symptoms**: Page loads slowly with many equations.

**Solutions**:
- KaTeX is already optimized for speed
- Consider splitting very large documents
- Use display math (`$$...$$`) instead of many inline equations
- Browser rendering is the bottleneck, not KaTeX

## KaTeX vs MathJax

Standard Garden uses **KaTeX** instead of MathJax for these reasons:

| Feature | KaTeX | MathJax |
|---------|-------|---------|
| **Speed** | ⚡ Very fast | Slower |
| **Size** | ~300KB | ~800KB+ |
| **Compatibility** | Most common LaTeX | Full LaTeX |
| **Server-side** | Not needed | Not needed |
| **Quality** | Excellent | Excellent |

**Verdict**: KaTeX provides 95% of what users need with much better performance.

## Resources

- [KaTeX Documentation](https://katex.org/docs/supported.html) - Supported functions
- [KaTeX Support Table](https://katex.org/docs/support_table.html) - Full command reference
- [LaTeX Math Symbols](https://www.cmor-faculty.rice.edu/~heinken/latex/symbols.pdf) - Symbol reference (PDF)
- [Detexify](https://detexify.kirelabs.org/classify.html) - Draw symbols to find LaTeX commands

## Version History

- **v1.1.0** (2026-01-02): Added initialization script for proper rendering
- **v1.0.0** (2026-01-01): Initial plugin structure

## Credits

- **KaTeX**: Developed by Khan Academy ([GitHub](https://github.com/KaTeX/KaTeX))
- **Standard Garden**: Plugin implementation and integration
- **Plugin Pattern**: Based on the Mermaid plugin's initialization approach

---

**Need Help?** Create an issue at [github.com/ZeFish/Standard-Garden](https://github.com/ZeFish/Standard-Garden/issues)
