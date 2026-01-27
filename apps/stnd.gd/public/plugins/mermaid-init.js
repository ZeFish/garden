/**
 * Mermaid Initialization Script
 * 
 * This script initializes Mermaid.js for diagram rendering.
 * It waits for the Mermaid library to load, then configures and renders diagrams.
 * 
 * Integrates with Standard Garden's design system using CSS custom properties.
 */

(function() {
  'use strict';
  
  /**
   * Initialize Mermaid with Standard Garden theme
   * Uses exponential backoff to wait for library to load
   */
  let retryCount = 0;
  const maxRetries = 10; // Max ~3.8 seconds total wait time
  
  function initMermaid() {
    if (typeof mermaid === 'undefined') {
      if (retryCount >= maxRetries) {
        console.error('[Mermaid] Failed to load after retries. Mermaid library may not be available.');
        return;
      }
      // Exponential backoff: 50ms, 100ms, 200ms, 400ms, 500ms... (capped at 500ms)
      const backoff = Math.min(50 * Math.pow(2, retryCount), 500);
      retryCount++;
      setTimeout(initMermaid, backoff);
      return;
    }
    
    try {
      // Get CSS custom properties for theme integration
      const computedStyle = getComputedStyle(document.documentElement);
      const colorAccent = computedStyle.getPropertyValue('--color-accent').trim() || '#3b82f6';
      const colorForeground = computedStyle.getPropertyValue('--color-foreground').trim() || '#1a1a1a';
      const colorBorder = computedStyle.getPropertyValue('--color-border').trim() || '#e5e7eb';
      const colorMuted = computedStyle.getPropertyValue('--color-muted').trim() || '#6b7280';
      const colorBackground = computedStyle.getPropertyValue('--color-background').trim() || '#ffffff';
      
      // Initialize Mermaid with configuration
      mermaid.initialize({
        startOnLoad: false, // We'll manually trigger rendering
        theme: 'base',
        securityLevel: 'strict',
        fontFamily: 'inherit',
        // Match Standard Garden's design system
        themeVariables: {
          primaryColor: colorAccent,
          primaryTextColor: colorForeground,
          primaryBorderColor: colorBorder,
          lineColor: colorBorder,
          secondaryColor: colorMuted,
          tertiaryColor: colorBackground,
          background: colorBackground,
          mainBkg: colorBackground,
          textColor: colorForeground,
          nodeBorder: colorBorder,
          clusterBkg: colorBackground,
          clusterBorder: colorBorder,
          titleColor: colorForeground,
          edgeLabelBackground: colorBackground,
          fontFamily: 'inherit',
        },
      });
      
      // Find all mermaid code blocks and render them
      // Use specific selector for better performance
      const mermaidBlocks = document.querySelectorAll('pre code.language-mermaid');
      
      if (mermaidBlocks.length > 0) {
        console.debug(`[Mermaid] Found ${mermaidBlocks.length} diagram(s) to render`);
        
        mermaidBlocks.forEach((block, index) => {
          try {
            // Get the mermaid code
            const code = block.textContent;
            
            // Create a container for the rendered diagram
            const container = document.createElement('div');
            container.className = 'mermaid-diagram';
            container.setAttribute('data-processed', 'true');
            
            // Render the diagram
            const id = `mermaid-diagram-${index}`;
            mermaid.render(id, code).then(({ svg }) => {
              container.innerHTML = svg;
              
              // Replace the code block with the rendered diagram
              const pre = block.closest('pre');
              if (pre) {
                pre.replaceWith(container);
              } else {
                block.replaceWith(container);
              }
              
              console.debug(`[Mermaid] Rendered diagram ${index + 1}/${mermaidBlocks.length}`);
            }).catch(err => {
              console.error(`[Mermaid] Failed to render diagram ${index}:`, err);
              // Keep the original code block on error
              const errorMsg = document.createElement('div');
              errorMsg.className = 'mermaid-error';
              errorMsg.textContent = `Mermaid rendering error: ${err.message}`;
              block.parentNode.insertBefore(errorMsg, block);
            });
          } catch (err) {
            console.error('[Mermaid] Error processing diagram:', err);
          }
        });
      }
    } catch (err) {
      console.error('[Mermaid] Initialization failed:', err);
    }
  }
  
  // Start initialization when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMermaid);
  } else {
    // DOM already loaded
    initMermaid();
  }
})();
