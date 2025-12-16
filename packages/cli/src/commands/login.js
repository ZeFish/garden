import inquirer from 'inquirer';
import Conf from 'conf';

const config = new Conf({ projectName: 'standard-garden-cli' });

export async function login() {
  console.log('Welcome to Standard Garden CLI');

  const answers = await inquirer.prompt([
    {
      type: 'password',
      name: 'apiKey',
      message: 'Enter your API Key (from ::api):',
      mask: '*'
    }
  ]);

  if (answers.apiKey) {
    config.set('apiKey', answers.apiKey);
    console.log('✅ API User saved successfully.');
  } else {
    console.log('❌ Login cancelled.');
  }
}
