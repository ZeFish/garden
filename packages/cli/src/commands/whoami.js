import Conf from 'conf';
import fetch from 'node-fetch';

const config = new Conf({ projectName: 'standard-garden-cli' });

export async function whoami() {
  const apiKey = config.get('apiKey');

  if (!apiKey) {
    console.log('❌ Not logged in. Run `standard login` first.');
    return;
  }

  try {
    const res = await fetch('http://localhost:8787/me', {
      headers: {
        'x-api-key': apiKey
      }
    });

    if (res.ok) {
      const user = await res.json();
      console.log(`👋 Hello, ${user.email}!`);
      console.log(`🆔 ID: ${user.id}`);
      console.log(`🏷️ Tier: ${user.tier}`);
    } else {
      console.log('❌ Authentication failed. Please login again.');
    }
  } catch (error) {
    console.log('❌ Failed to connect to API. Is it running?');
    console.error(error.message);
  }
}
