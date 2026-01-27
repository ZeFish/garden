import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import enquirer from 'enquirer';
const { prompt } = enquirer;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Template location relative to this file
// src/commands/create-garden.js -> ../../templates/garden
const TEMPLATE_DIR = path.resolve(__dirname, '../../templates/garden');

function copyRecursive(src, dest) {
    const stats = fs.statSync(src);
    if (stats.isDirectory()) {
        fs.mkdirSync(dest, { recursive: true });
        fs.readdirSync(src).forEach((child) => {
            copyRecursive(path.join(src, child), path.join(dest, child));
        });
    } else {
        fs.copyFileSync(src, dest);
    }
}

export async function createGarden(args) {
    let projectName = args[0];

    if (!projectName) {
        try {
            const response = await prompt({
                type: 'input',
                name: 'name',
                message: 'Name of your new garden?',
                initial: 'my-garden'
            });
            projectName = response.name;
        } catch (error) {
            process.exit(0);
        }
    }

    const targetDir = path.resolve(process.cwd(), projectName);

    if (fs.existsSync(targetDir)) {
        console.error(`❌ Error: Directory "${projectName}" already exists.`);
        process.exit(1);
    }

    console.log(`🌱 Constructing garden in: ${projectName}...`);

    // 1. Copy Template
    copyRecursive(TEMPLATE_DIR, targetDir);

    // 2. Hydrate package.json
    const pkgPath = path.join(targetDir, 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
    pkg.name = projectName;
    fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2));

    // 3. Rename "gitignore" to ".gitignore" (npm often ignores .gitignore in templates)
    // In our case we didn't create a gitignore file yet, let's create one.
    const gitignoreContent = `
node_modules
dist
.astro
.env
    `.trim();
    fs.writeFileSync(path.join(targetDir, '.gitignore'), gitignoreContent);


    console.log(`
✅  **Garden Created!**

👉  **Start Growing:**
    cd ${projectName}
    pnpm install
    npm run dev
    `);
}
