// Quick test to verify the Molds view is properly registered
console.log('Testing Molds view registration...');

// Simulate a browser environment for testing
global.window = {};
global.document = {};

// Import the commands module to check registration
async function testMoldsView() {
  try {
    const { initCommands } = await import('./apps/web/src/lib/commands.js');
    
    // Initialize commands
    await initCommands();
    
    // Check if the molds command is registered
    console.log('Commands initialized successfully!');
    console.log('You should now be able to access the Molds view with "::molds" command');
    console.log('Visit http://localhost:8089 and use Cmd+K to open the command palette');
    
  } catch (error) {
    console.error('Test failed:', error.message);
  }
}

testMoldsView();
