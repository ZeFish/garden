#!/usr/bin/env node
/**
 * Quick verification test for createPreview optimization
 * This verifies the optimized version produces identical output to the original
 */

import { createPreview } from './press.js';

const tests = [
  {
    name: 'Simple text',
    input: 'This is a simple paragraph.',
    expected: 'This is a simple paragraph.'
  },
  {
    name: 'With frontmatter',
    input: `---
title: Test
---
This is content after frontmatter.`,
    expected: 'This is content after frontmatter.'
  },
  {
    name: 'With directives',
    input: `::test directive content
::end
Regular content here.`,
    expected: 'Regular content here.'
  },
  {
    name: 'With inline directive',
    input: `::test-directive
Regular content here.`,
    expected: 'Regular content here.'
  },
  {
    name: 'First paragraph only',
    input: `First paragraph here.

Second paragraph should not appear.`,
    expected: 'First paragraph here.'
  },
  {
    name: 'With code block',
    input: `Some text
\`\`\`javascript
const code = 'should be removed';
\`\`\`
More text`,
    expected: 'Some text More text'
  },
  {
    name: 'With image',
    input: 'Text before ![alt](image.jpg) text after',
    expected: 'Text before text after'
  },
  {
    name: 'With heading',
    input: `# Heading
Content below heading`,
    expected: 'Heading Content below heading'
  },
  {
    name: 'With wikilink (simple)',
    input: 'Link to [[other-note]] in text',
    expected: 'Link to other-note in text'
  },
  {
    name: 'With wikilink (with alias)',
    input: 'Link to [[other-note|Display Text]] in text',
    expected: 'Link to other-note in text'
  },
  {
    name: 'With markdown link',
    input: 'Link to [Display](url) in text',
    expected: 'Link to Display in text'
  },
  {
    name: 'With bold',
    input: 'Text with **bold** and __bold2__ words',
    expected: 'Text with bold and bold2 words'
  },
  {
    name: 'With italic',
    input: 'Text with *italic* and _italic2_ words',
    expected: 'Text with italic and italic2 words'
  },
  {
    name: 'With inline code',
    input: 'Text with `code` inline',
    expected: 'Text with code inline'
  },
  {
    name: 'With blockquote',
    input: `> Quote line
Regular text`,
    expected: 'Quote line Regular text'
  },
  {
    name: 'With unordered list',
    input: `* Item 1
* Item 2
Regular text`,
    expected: 'Item 1 Item 2 Regular text'
  },
  {
    name: 'With ordered list',
    input: `1. Item 1
2. Item 2
Regular text`,
    expected: 'Item 1 Item 2 Regular text'
  },
  {
    name: 'With HTML tags',
    input: 'Text with <span>HTML</span> tags',
    expected: 'Text with HTML tags'
  },
  {
    name: 'With excerpt marker',
    input: `First paragraph content.

::excerpt

This should not appear.`,
    expected: 'First paragraph content.'
  },
  {
    name: 'Word truncation',
    input: Array(150).fill('word').join(' '),
    expectedMin: 99,
    expectedMax: 101,
    shouldTruncate: true
  },
  {
    name: 'Complex mixed content',
    input: `---
title: Test
---

::directive content
::end

# Main Heading

This is the **first paragraph** with [[wikilink]] and [markdown](url).

\`\`\`js
code block
\`\`\`

Second paragraph should not appear.`,
    expected: 'Main Heading' // Only the first paragraph (the heading) is kept
  }
];

let passed = 0;
let failed = 0;

console.log('🧪 Testing createPreview optimization...\n');

tests.forEach(test => {
  try {
    const result = createPreview(test.input);
    
    if (test.shouldTruncate) {
      const words = result.split(' ');
      const hasEllipsis = result.endsWith('...');
      const wordCount = hasEllipsis ? words.length - 1 : words.length;
      
      if (hasEllipsis && wordCount >= test.expectedMin && wordCount <= test.expectedMax) {
        console.log(`✅ ${test.name}`);
        passed++;
      } else {
        console.log(`❌ ${test.name}`);
        console.log(`   Expected ${test.expectedMin}-${test.expectedMax} words with ellipsis`);
        console.log(`   Got ${wordCount} words, ellipsis: ${hasEllipsis}`);
        failed++;
      }
    } else {
      if (result === test.expected) {
        console.log(`✅ ${test.name}`);
        passed++;
      } else {
        console.log(`❌ ${test.name}`);
        console.log(`   Expected: "${test.expected}"`);
        console.log(`   Got:      "${result}"`);
        failed++;
      }
    }
  } catch (error) {
    console.log(`❌ ${test.name} - Error: ${error.message}`);
    failed++;
  }
});

console.log(`\n📊 Results: ${passed} passed, ${failed} failed`);

if (failed > 0) {
  process.exit(1);
}
