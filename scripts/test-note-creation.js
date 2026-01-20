#!/usr/bin/env node

// Quick test script to verify note creation fix
// Run with: node test-note-creation.js

const fetch = require('node-fetch');

async function testNoteCreation() {
  const API_URL = process.env.API_URL || 'http://localhost:8088';
  const API_KEY = process.env.API_KEY || 'your-api-key-here'; // Replace with actual key

  try {
    console.log('Testing note creation fix...');

    const response = await fetch(`${API_URL}/api/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': API_KEY
      },
      body: JSON.stringify({
        content: 'Test note content for verifying the fix',
        title: 'Test Note'
      })
    });

    const result = await response.json();

    if (response.status === 201 && result.success) {
      console.log('✅ Note creation successful!');
      console.log('Note URL:', result.url);
      console.log('Note ID:', result.noteId);
    } else {
      console.error('❌ Note creation failed:', response.status, result);
    }
  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
  }
}

testNoteCreation();</content>
<parameter name="filePath">/Users/francisfontaine/Documents/GitHub/Standard-Garden/test-note-creation.js