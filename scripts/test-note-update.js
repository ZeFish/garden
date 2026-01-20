// Quick test script to verify note update functionality
// Run with: node test-note-update.js

const fetch = require('node-fetch');

async function testNoteUpdate() {
  const API_URL = process.env.API_URL || 'http://localhost:8089';
  
  try {
    console.log('Testing note update functionality...');
    console.log('API URL:', API_URL);
    
    // First, try to create a test note
    console.log('\n1. Creating a test note...');
    
    const createResponse = await fetch(`${API_URL}/api/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Test Note for Update',
        content: '# Test Note\n\nThis is a test note for update functionality.',
        visibility: 'public'
      })
    });

    const createResult = await createResponse.json();
    console.log('Create response:', createResult);
    
    if (!createResult.success) {
      console.log('❌ Note creation failed, cannot test update');
      return;
    }

    // Extract the note URL to get the slug
    const noteUrl = createResult.url;
    const slugMatch = noteUrl.match(/\/([^\/]+)$/);
    const slug = slugMatch ? slugMatch[1] : null;
    
    console.log('Created note with slug:', slug);
    
    if (!slug) {
      console.log('❌ Could not extract slug from URL');
      return;
    }

    // Now test the PUT endpoint
    console.log('\n2. Testing PUT update...');
    
    const updateResponse = await fetch(`${API_URL}/api/notes/${slug}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Updated Test Note',
        content: '# Updated Test Note\n\nThis note has been updated via PUT request!',
        visibility: 'public'
      })
    });

    const updateResult = await updateResponse.json();
    console.log('Update response status:', updateResponse.status);
    console.log('Update response:', updateResult);
    
    if (updateResult.success) {
      console.log('✅ PUT endpoint works! Note updated successfully.');
    } else {
      console.log('❌ PUT endpoint failed:', updateResult.error);
    }

  } catch (error) {
    console.error('Test failed with error:', error.message);
  }
}

testNoteUpdate();
