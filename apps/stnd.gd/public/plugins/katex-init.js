/**
 * KaTeX Initialization Script
 * 
 * This script initializes KaTeX for mathematical notation rendering.
 * It waits for both KaTeX and the auto-render extension to load, then renders all math.
 * 
 * Integrates with Standard Garden's design system and supports both inline and display math.
 */

(function() {
  'use strict';
  
  /**
   * Initialize KaTeX with auto-render
   * Uses exponential backoff to wait for libraries to load
   */
  let retryCount = 0;
  const maxRetries = 10; // Max ~3.8 seconds total wait time
  
  function initKaTeX() {
    // Check if both KaTeX and renderMathInElement are loaded
    if (typeof katex === 'undefined' || typeof renderMathInElement === 'undefined') {
      if (retryCount >= maxRetries) {
        console.error('[KaTeX] Failed to load after retries. KaTeX library or auto-render extension may not be available.');
        return;
      }
      // Exponential backoff: 50ms, 100ms, 200ms, 400ms, 500ms... (capped at 500ms)
      const backoff = Math.min(50 * Math.pow(2, retryCount), 500);
      retryCount++;
      setTimeout(initKaTeX, backoff);
      return;
    }
    
    try {
      // Configuration for KaTeX auto-render
      // Supports multiple delimiter styles for maximum compatibility
      const options = {
        delimiters: [
          { left: '$$', right: '$$', display: true },   // Block math
          { left: '$', right: '$', display: false },    // Inline math
          { left: '\\[', right: '\\]', display: true }, // LaTeX block
          { left: '\\(', right: '\\)', display: false }, // LaTeX inline
        ],
        throwOnError: false, // Don't break on invalid LaTeX
        errorColor: '#cc0000',
        trust: false, // Security: don't allow \includegraphics and other commands
        strict: false, // Allow some non-standard LaTeX
        output: 'html', // Use HTML output for better performance
        fleqn: false, // Don't force left-aligned equations
        leqno: false, // Don't number equations on the left
        minRuleThickness: 0.04, // Match typography
      };
      
      // Find the main content container
      // We render in .note (the main content) to avoid processing UI elements
      const contentContainer = document.querySelector('.note') || document.body;
      
      if (contentContainer) {
        console.debug('[KaTeX] Rendering mathematical notation...');
        
        // Render all math in the document
        renderMathInElement(contentContainer, options);
        
        console.debug('[KaTeX] Math rendering complete');
      } else {
        console.warn('[KaTeX] Content container not found, rendering in body');
        renderMathInElement(document.body, options);
      }
    } catch (err) {
      console.error('[KaTeX] Rendering failed:', err);
    }
  }
  
  // Start initialization when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initKaTeX);
  } else {
    // DOM already loaded; call initKaTeX immediately.
    // Exponential backoff inside initKaTeX will handle waiting for deferred scripts.
    initKaTeX();
  }
})();
