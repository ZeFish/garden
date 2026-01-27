/**
 * p5.js Initialization Script
 * 
 * This script initializes p5.js sketches in code blocks.
 * It waits for the p5.js library to load, then transforms code blocks into live sketches.
 * 
 * Integrates with Standard Garden's design system using CSS custom properties.
 * 
 * SECURITY NOTE: This script executes user-provided code from markdown code blocks.
 * The code execution is intentional and required for p5.js sketches to function.
 * Security considerations:
 * - Code is from the note author (authenticated user), not external input
 * - Standard Garden's authentication controls who can create/edit notes
 * - Content Security Policy (CSP) should be configured to restrict network access
 * - This plugin should only be enabled in environments where authors are trusted
 * - The code executes in the browser context, not on the server
 */

(function() {
  'use strict';
  
  /**
   * Initialize p5.js sketches
   * Uses exponential backoff to wait for library to load
   */
  let retryCount = 0;
  const maxRetries = 10; // Max ~3.8 seconds total wait time
  
  function initP5() {
    if (typeof p5 === 'undefined') {
      if (retryCount >= maxRetries) {
        console.error('[p5.js] Failed to load after retries. p5.js library may not be available.');
        return;
      }
      // Exponential backoff: 50ms, 100ms, 200ms, 400ms, 500ms... (capped at 500ms)
      const backoff = Math.min(50 * Math.pow(2, retryCount), 500);
      retryCount++;
      setTimeout(initP5, backoff);
      return;
    }
    
    try {
      // Find all p5.js code blocks and transform them into live sketches
      // Support both ```p5 and ```p5js code fence languages
      const p5Blocks = document.querySelectorAll('pre code.language-p5, pre code.language-p5js');
      
      if (p5Blocks.length > 0) {
        console.debug(`[p5.js] Found ${p5Blocks.length} sketch(es) to initialize`);
        
        p5Blocks.forEach((block, index) => {
          try {
            // Get the p5.js sketch code
            const code = block.textContent;
            
            // Create a container for the sketch
            const container = document.createElement('div');
            container.className = 'p5-sketch-container';
            container.setAttribute('data-sketch-id', index);
            
            // Create canvas wrapper (p5 will inject the canvas here)
            const canvasWrapper = document.createElement('div');
            canvasWrapper.className = 'p5-canvas-wrapper';
            canvasWrapper.id = `p5-sketch-${index}`;
            container.appendChild(canvasWrapper);
            
            // Create controls wrapper for future play/pause/reset buttons
            const controlsWrapper = document.createElement('div');
            controlsWrapper.className = 'p5-controls';
            controlsWrapper.style.display = 'none'; // Hidden for now, future feature
            container.appendChild(controlsWrapper);
            
            // Replace the code block with the container
            const pre = block.closest('pre');
            if (pre) {
              pre.replaceWith(container);
            } else {
              block.replaceWith(container);
            }
            
            // Create a sketch function using instance mode
            // The user's code will be executed and can define setup(), draw(), etc.
            const sketch = (p) => {
              // SECURITY: User code execution is intentional for p5.js functionality
              // - Code originates from note author (authenticated and authorized user)
              // - Not from external/untrusted sources
              // - Executes client-side only, isolated to the user's browser
              // - Standard Garden's authentication system controls write access to notes
              // Use Function constructor to create a scope with p5 instance methods
              // This allows user code like "ellipse(x, y, 50, 50)" to work
              const userSketch = new Function('p', `
                // Destructure p5 methods to make them available as shortcuts
                const {
                  createCanvas, background, fill, stroke, strokeWeight,
                  noStroke, noFill, ellipse, circle, rect, square,
                  triangle, line, point, arc, bezier, curve,
                  text, textSize, textAlign, textFont, textStyle, textWidth, textLeading,
                  push, pop, translate, rotate, scale, shearX, shearY,
                  colorMode, loadImage, image, tint, noTint,
                  random, noise, map, constrain, dist, lerp,
                  sin, cos, tan, asin, acos, atan, atan2,
                  radians, degrees, floor, ceil, round, abs, sqrt, pow, min, max,
                  frameRate, frameCount, millis, second, minute, hour, day, month, year,
                  width, height, mouseX, mouseY, pmouseX, pmouseY, mouseIsPressed,
                  key, keyCode, keyIsPressed,
                  PI, TWO_PI, HALF_PI, QUARTER_PI, TAU,
                  CENTER, CORNER, CORNERS, RADIUS, DEGREES, RADIANS,
                  HSB, RGB, CLOSE, OPEN,
                  beginShape, endShape, vertex, bezierVertex, curveVertex,
                  loadFont, textAscent, textDescent,
                  noiseSeed, randomSeed, randomGaussian, noiseDetail,
                  createVector, angleMode
                } = p;
                
                // Execute user's code
                ${code}
                
                // Return the functions that were defined
                return {
                  setup: typeof setup !== 'undefined' ? setup : null,
                  draw: typeof draw !== 'undefined' ? draw : null,
                  mousePressed: typeof mousePressed !== 'undefined' ? mousePressed : null,
                  mouseReleased: typeof mouseReleased !== 'undefined' ? mouseReleased : null,
                  mouseClicked: typeof mouseClicked !== 'undefined' ? mouseClicked : null,
                  mouseMoved: typeof mouseMoved !== 'undefined' ? mouseMoved : null,
                  mouseDragged: typeof mouseDragged !== 'undefined' ? mouseDragged : null,
                  mouseWheel: typeof mouseWheel !== 'undefined' ? mouseWheel : null,
                  keyPressed: typeof keyPressed !== 'undefined' ? keyPressed : null,
                  keyReleased: typeof keyReleased !== 'undefined' ? keyReleased : null,
                  keyTyped: typeof keyTyped !== 'undefined' ? keyTyped : null,
                  touchStarted: typeof touchStarted !== 'undefined' ? touchStarted : null,
                  touchMoved: typeof touchMoved !== 'undefined' ? touchMoved : null,
                  touchEnded: typeof touchEnded !== 'undefined' ? touchEnded : null,
                  preload: typeof preload !== 'undefined' ? preload : null
                };
              `);
              
              // Execute the user's code and get the defined functions
              const userFunctions = userSketch(p);
              
              // Bind the functions to p5 instance
              if (userFunctions.preload) p.preload = userFunctions.preload;
              if (userFunctions.setup) p.setup = userFunctions.setup;
              if (userFunctions.draw) p.draw = userFunctions.draw;
              if (userFunctions.mousePressed) p.mousePressed = userFunctions.mousePressed;
              if (userFunctions.mouseReleased) p.mouseReleased = userFunctions.mouseReleased;
              if (userFunctions.mouseClicked) p.mouseClicked = userFunctions.mouseClicked;
              if (userFunctions.mouseMoved) p.mouseMoved = userFunctions.mouseMoved;
              if (userFunctions.mouseDragged) p.mouseDragged = userFunctions.mouseDragged;
              if (userFunctions.mouseWheel) p.mouseWheel = userFunctions.mouseWheel;
              if (userFunctions.keyPressed) p.keyPressed = userFunctions.keyPressed;
              if (userFunctions.keyReleased) p.keyReleased = userFunctions.keyReleased;
              if (userFunctions.keyTyped) p.keyTyped = userFunctions.keyTyped;
              if (userFunctions.touchStarted) p.touchStarted = userFunctions.touchStarted;
              if (userFunctions.touchMoved) p.touchMoved = userFunctions.touchMoved;
              if (userFunctions.touchEnded) p.touchEnded = userFunctions.touchEnded;
            };
            
            // Create p5 instance bound to the canvas wrapper
            new p5(sketch, canvasWrapper);
            
            console.debug(`[p5.js] Initialized sketch ${index + 1}/${p5Blocks.length}`);
          } catch (err) {
            console.error(`[p5.js] Failed to initialize sketch ${index}:`, err);
            // Show error message in the container
            const errorMsg = document.createElement('div');
            errorMsg.className = 'p5-error';
            errorMsg.innerHTML = `
              <strong>p5.js Error:</strong><br>
              <code>${escapeHtml(err.message)}</code>
              <details>
                <summary>Sketch Code</summary>
                <pre>${escapeHtml(block.textContent)}</pre>
              </details>
            `;
            const pre = block.closest('pre');
            if (pre) {
              pre.replaceWith(errorMsg);
            } else {
              block.replaceWith(errorMsg);
            }
          }
        });
      }
    } catch (err) {
      console.error('[p5.js] Initialization failed:', err);
    }
  }
  
  /**
   * Escape HTML to prevent XSS in error messages
   */
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  // Start initialization when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initP5);
  } else {
    // DOM already loaded
    initP5();
  }
})();
