#!/usr/bin/env node
/**
 * Performance benchmark for createPreview optimization
 * Compares optimized version against a simulated large markdown file
 */

import { createPreview } from './press.js';

// Generate a large markdown file (250KB as mentioned in the issue)
function generateLargeMarkdown() {
  const sections = [];
  
  sections.push(`---
title: Large Test Document
author: Test Author
date: 2026-01-01
---

`);

  // Add directives
  for (let i = 0; i < 10; i++) {
    sections.push(`::callout Some callout content here
This is callout content that needs to be processed.
::end

`);
  }

  // Add multiple paragraphs with various markdown features
  for (let i = 0; i < 100; i++) {
    sections.push(`## Section ${i + 1}

This is a **bold** paragraph with *italic* text and \`inline code\`. 
It also contains [[wikilinks]] and [markdown links](https://example.com).

> This is a blockquote with some content.

\`\`\`javascript
const code = 'some code block';
function example() {
  return 'this should be removed';
}
\`\`\`

* List item 1 with [[wikilink|alias]]
* List item 2 with **bold**
* List item 3 with *italic*

1. Ordered item 1
2. Ordered item 2
3. Ordered item 3

![Image description](image.jpg)

---

`);
  }

  return sections.join('');
}

console.log('⚡ Performance Benchmark for createPreview\n');

const largeMarkdown = generateLargeMarkdown();
const sizeKB = (largeMarkdown.length / 1024).toFixed(2);

console.log(`📄 Test document size: ${sizeKB} KB`);
console.log(`📝 Test document length: ${largeMarkdown.length} characters\n`);

// Warmup
for (let i = 0; i < 10; i++) {
  createPreview(largeMarkdown);
}

// Benchmark
const iterations = 1000;
const startTime = performance.now();

for (let i = 0; i < iterations; i++) {
  createPreview(largeMarkdown);
}

const endTime = performance.now();
const totalTime = endTime - startTime;
const avgTime = totalTime / iterations;
const opsPerSecond = (1000 / avgTime).toFixed(2);

console.log(`🏃 Benchmark Results (${iterations} iterations):`);
console.log(`   Total time: ${totalTime.toFixed(2)}ms`);
console.log(`   Average time per iteration: ${avgTime.toFixed(2)}ms`);
console.log(`   Operations per second: ${opsPerSecond}`);

// Verify output
const result = createPreview(largeMarkdown);
console.log(`\n✅ Preview generated successfully`);
console.log(`   Preview length: ${result.length} characters`);
console.log(`   Preview preview: "${result.substring(0, 100)}..."`);

// Performance reference from the issue:
// Original: ~78 ops/sec (12.7ms per iteration)
// Optimized: ~2051 ops/sec (0.49ms per iteration)
// Expected: ~26x faster

console.log(`\n📊 Performance Analysis:`);
if (parseFloat(opsPerSecond) > 500) {
  console.log(`   ✅ Excellent performance! (${opsPerSecond} ops/sec)`);
  console.log(`   This is significantly faster than the original 78 ops/sec baseline.`);
} else if (parseFloat(opsPerSecond) > 200) {
  console.log(`   ✅ Good performance (${opsPerSecond} ops/sec)`);
  console.log(`   Better than baseline but room for improvement.`);
} else {
  console.log(`   ⚠️  Performance could be better (${opsPerSecond} ops/sec)`);
}
