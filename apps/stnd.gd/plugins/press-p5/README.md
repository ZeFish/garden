# Creative p5.js Plugin

Enables interactive creative coding sketches using [p5.js](https://p5js.org/) in Standard Garden notes.

## 🎨 What It Does

Transforms p5.js code blocks into live, interactive canvas sketches. Turn static code into generative art, animations, and interactive visualizations with zero configuration.

## 📦 Files

- `index.js` - Plugin configuration and detection logic
- `/apps/web/public/plugins/p5-init.js` - Client-side initialization script  
- `/apps/web/public/plugins/p5.css` - Styling for sketch containers

## 🔍 Detection Strategy

The plugin activates when ANY of these conditions are met:

### 1. Frontmatter Declaration
```markdown
---
type: sketch
---

OR

---
p5: true
---
```

### 2. Code Fence Language
Use ` ```js p5 ` for your code blocks:

````markdown
```js p5
function setup() {
  createCanvas(400, 400);
}

function draw() {
  background(220);
  ellipse(mouseX, mouseY, 50, 50);
}
```
````

### 3. Auto-Detection
If your note contains both `setup()` and `draw()` functions, the plugin may auto-detect (conservative to avoid false positives).

## 💡 Usage Examples

### Basic Interactive Sketch
````markdown
```js p5
function setup() {
  createCanvas(400, 400);
}

function draw() {
  background(220);
  fill(255, 0, 0);
  ellipse(mouseX, mouseY, 50, 50);
}
```
````

### Generative Art with Animation
````markdown
```js p5
let angle = 0;

function setup() {
  createCanvas(400, 400);
  colorMode(HSB, 360, 100, 100);
}

function draw() {
  background(0, 0, 95);
  translate(width / 2, height / 2);
  
  for (let i = 0; i < 12; i++) {
    push();
    rotate(angle + i * TWO_PI / 12);
    fill(i * 30, 80, 90);
    ellipse(100, 0, 50, 50);
    pop();
  }
  
  angle += 0.01;
}
```
````

### Interactive Click Handler
````markdown
```js p5
let bgColor = 220;

function setup() {
  createCanvas(400, 400);
}

function draw() {
  background(bgColor);
  fill(255 - bgColor);
  textAlign(CENTER, CENTER);
  textSize(24);
  text('Click to toggle', width / 2, height / 2);
}

function mousePressed() {
  bgColor = bgColor === 220 ? 50 : 220;
}
```
````

### Noise-Based Organic Movement
````markdown
```js p5
let xoff = 0;
let yoff = 1000;

function setup() {
  createCanvas(400, 400);
  noStroke();
}

function draw() {
  background(0, 10);
  
  let x = noise(xoff) * width;
  let y = noise(yoff) * height;
  
  fill(100, 200, 255, 200);
  ellipse(x, y, 40, 40);
  
  xoff += 0.01;
  yoff += 0.01;
}
```
````

## 🎯 Supported Features

### Core p5.js Functions
All standard p5.js functions work, including:
- Drawing: `ellipse()`, `rect()`, `line()`, `triangle()`, `arc()`, etc.
- Transforms: `translate()`, `rotate()`, `scale()`, `push()`, `pop()`
- Color: `fill()`, `stroke()`, `background()`, `colorMode()`
- Text: `text()`, `textSize()`, `textAlign()`
- Images: `loadImage()`, `image()`, `tint()`
- Math: `random()`, `noise()`, `map()`, `constrain()`, `dist()`, `lerp()`

### Event Handlers
All p5.js event handlers are supported:
- Mouse: `mousePressed()`, `mouseReleased()`, `mouseClicked()`, `mouseMoved()`, `mouseDragged()`, `mouseWheel()`
- Keyboard: `keyPressed()`, `keyReleased()`, `keyTyped()`
- Touch: `touchStarted()`, `touchMoved()`, `touchEnded()`

### Special Functions
- `preload()` - Load assets before setup
- `setup()` - Initialize canvas and variables
- `draw()` - Main animation loop

## 🎨 Styling

Sketches are automatically wrapped in beautifully styled containers that match Standard Garden's design system:

- **Container**: Framed with subtle border and shadow
- **Canvas**: Responsive, centered, with border
- **Errors**: User-friendly error messages with code display
- **Rhythm**: Uses baseline rhythm (rlh units)
- **Colors**: Respects CSS custom properties (--color-foreground, --color-background, --color-border, --color-accent)
- **Dark Mode**: Automatically adjusts for dark themes

Override styles by targeting:
```css
.p5-sketch-container { }
.p5-canvas-wrapper { }
.p5-canvas-wrapper canvas { }
.p5-error { }
```

## ⚡ Performance

**Smart Loading**: The p5.js library (~1.2MB) only loads when a sketch is detected. Regular text notes don't pay the performance cost.

**Multiple Sketches**: You can have multiple p5.js sketches in a single note. Each runs in its own isolated instance.

**Efficient Detection**: Detection runs once at page load. No performance impact on non-sketch notes.

## 🔒 Security Considerations

**Code Execution**: This plugin intentionally executes user-provided JavaScript code to enable p5.js sketches. Security is ensured through:

- **Author Authentication**: Code originates from authenticated note authors, not external/untrusted sources
- **Client-Side Only**: Code executes in the user's browser, not on the server
- **Access Control**: Standard Garden's authentication system controls who can create/edit notes
- **Instance Isolation**: Each sketch runs in its own p5.js instance, preventing cross-sketch interference
- **CSP Ready**: Works with Content Security Policy restrictions to limit network access

**Best Practices**:
- Only enable this plugin in environments where note authors are trusted
- Configure CSP headers to restrict what sketch code can access
- Anonymous/untrusted users should not have write access to notes with this plugin enabled

**Not Sanitized**: Code is not sanitized or sandboxed beyond p5.js instance isolation, as this would break legitimate p5.js functionality. The security model relies on authenticating and trusting note authors.

## 🔧 Configuration

Plugin exports a `config` object (currently for documentation/future use):

```javascript
export const config = {
  defaultCanvasSize: {
    width: 400,
    height: 400,
  },
  frameRate: 60,
  autoPlay: true,
};
```

## 📋 Plugin Metadata

```javascript
{
  name: 'Creative p5.js',
  id: 'creative-p5',
  description: 'Interactive creative coding with p5.js',
  version: '1.0.0',
  required: false,
  priority: 30,
  author: 'Standard Garden',
  tags: ['creative', 'p5js', 'generative', 'art', 'canvas'],
  docs: 'https://p5js.org/'
}
```

## 🚨 Error Handling

If a sketch fails to run:
- Code block is replaced with a user-friendly error message
- Original code is shown in an expandable details element
- Error details are logged to console for debugging

## 🌱 Philosophy

p5.js embodies Standard Garden's respect for the author:
- **Zero Configuration**: Just write code, it renders
- **Beautiful by Default**: Sketches are styled to match the note's aesthetic
- **Performance Conscious**: Library only loads when needed
- **Failure Graceful**: Errors don't break the page

## 🔗 Resources

- [p5.js Official Site](https://p5js.org/)
- [p5.js Reference](https://p5js.org/reference/)
- [p5.js Examples](https://p5js.org/examples/)
- [The Coding Train (p5.js Tutorials)](https://thecodingtrain.com/)

## 📝 Example Note

See `/apps/web/content/examples/p5-example.md` for a complete working example.

## 🛠️ Technical Details

### How It Works

1. **Detection**: Plugin checks frontmatter and content for p5.js indicators
2. **Script Injection**: If detected, adds p5.js CDN and initialization script to page
3. **Style Loading**: Injects p5.css for container styling
4. **Initialization**: On DOM ready, p5-init.js:
   - Waits for p5.js library (with exponential backoff)
   - Finds all `language-p5` and `language-p5js` code blocks
   - Creates a container div for each sketch
   - Executes sketch code in p5.js instance mode
   - Replaces code block with live canvas

### Instance Mode

Sketches run in p5.js "instance mode" which:
- Isolates each sketch in its own scope
- Allows multiple sketches on one page
- Prevents global namespace pollution
- Provides clean p5 API access

### Code Transformation

User's code like:
```javascript
function setup() {
  createCanvas(400, 400);
}
```

Gets transformed to:
```javascript
(p) => {
  const { createCanvas, background, ellipse, /* ... */ } = p;
  
  function setup() {
    createCanvas(400, 400);
  }
  
  // Bind to p5 instance
  p.setup = setup;
}
```

## 🎓 For Educators

This plugin makes Standard Garden perfect for:
- Creative coding courses
- Interactive tutorials
- Generative art portfolios
- Data visualization demos
- Processing-to-web migrations

Students can share sketches with a single URL. No sign-up required. Beautiful rendering by default.

---

**Last Updated**: 2026-01-01  
**Plugin Version**: 1.0.0  
**p5.js Version**: 1.7.0
