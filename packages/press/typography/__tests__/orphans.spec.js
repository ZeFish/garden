/**
 * Unit tests for orphan prevention typography plugin
 * Validates that the plugin correctly prevents orphans while not breaking HTML tags
 */

import { describe, it, expect } from 'vitest';
import { transform } from '../orphans.js';

describe('Orphan Prevention Plugin', () => {
  const context = { locale: 'en' };

  describe('Basic orphan prevention', () => {
    it('should add non-breaking space after "a"', () => {
      const html = '<p>This is a test</p>';
      const result = transform(html, context);
      
      // Should contain nbsp (character code 160) after "a"
      expect(result).toContain('a\u00A0test');
    });

    it('should handle multiple orphan words', () => {
      const html = '<p>A cat in a box</p>';
      const result = transform(html, context);
      
      // Both "A" and "a" and "in" should get nbsp
      expect(result).toContain('A\u00A0cat');
      expect(result).toContain('in\u00A0a');
      expect(result).toContain('a\u00A0box');
    });

    it('should work across multiple paragraphs', () => {
      const html = '<p>A cat</p><p>A dog</p>';
      const result = transform(html, context);
      
      expect(result).toContain('<p>A\u00A0cat</p>');
      expect(result).toContain('<p>A\u00A0dog</p>');
    });
  });

  describe('HTML tag preservation', () => {
    it('should NOT modify spaces inside HTML tags', () => {
      const html = '<p>Visit <a href="https://example.com">this site</a> now</p>';
      const result = transform(html, context);
      
      // <a href> should remain unchanged (no nbsp)
      expect(result).toContain('<a href="https://example.com">');
      expect(result).not.toContain('<a\u00A0href');
    });

    it('should handle orphan "a" near anchor tags correctly', () => {
      const html = '<p>See <a href="/test">link</a> for a reference</p>';
      const result = transform(html, context);
      
      // The <a href> should be preserved
      expect(result).toContain('<a href="/test">');
      
      // The orphan "a" before "reference" should get nbsp
      expect(result).toContain('a\u00A0reference');
    });

    it('should handle multiple tags on same line', () => {
      const html = '<div><span>Text</span> a word <strong>here</strong></div>';
      const result = transform(html, context);
      
      // Tags should be unchanged
      expect(result).toContain('<span>');
      expect(result).toContain('</span>');
      expect(result).toContain('<strong>');
      
      // Orphan "a" should get nbsp
      expect(result).toContain('a\u00A0word');
    });

    it('should handle nested tags', () => {
      const html = '<div><p>This is <em>a test</em> of a system</p></div>';
      const result = transform(html, context);
      
      // All tags preserved
      expect(result).toContain('<em>');
      expect(result).toContain('</em>');
      
      // Orphans should get nbsp (both "of" and "a" get nbsp)
      expect(result).toContain('<em>a\u00A0test</em>');
      expect(result).toContain('of\u00A0a\u00A0system');
    });

    it('should handle tags with attributes', () => {
      const html = '<a href="test" class="link" id="main">A link</a>';
      const result = transform(html, context);
      
      // Tag with all attributes should be preserved exactly
      expect(result).toContain('<a href="test" class="link" id="main">');
      expect(result).not.toContain('<a\u00A0href');
      
      // Text content should have orphan prevention
      expect(result).toContain('A\u00A0link');
    });
  });

  describe('Edge cases', () => {
    it('should handle text between closing and opening tags', () => {
      const html = '</a> a new <a href="test">link</a>';
      const result = transform(html, context);
      
      // Tags preserved
      expect(result).toContain('</a>');
      expect(result).toContain('<a href="test">');
      
      // Orphan "a" between tags should get nbsp
      expect(result).toContain('a\u00A0new');
    });

    it('should handle self-closing tags', () => {
      const html = '<p>An image: <img src="test.png" /> in a box</p>';
      const result = transform(html, context);
      
      // Self-closing tag preserved
      expect(result).toContain('<img src="test.png" />');
      
      // Orphans get nbsp (both "in" and "a")
      expect(result).toContain('in\u00A0a\u00A0box');
    });

    it('should handle empty tags', () => {
      const html = '<p></p><p>A test</p>';
      const result = transform(html, context);
      
      expect(result).toContain('<p></p>');
      expect(result).toContain('A\u00A0test');
    });
  });
});
