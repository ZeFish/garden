import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log(
  "🔍 Starting to scan for multi-line <summary> tags in .mdx files...",
);

// Make the path relative to the monorepo root, not the current working directory.
const rootDir = path.resolve(__dirname, "..");
const contentDir = path.resolve(rootDir, "apps/ade/content");

// Recursive function to get all files in a directory
async function getAllFiles(dirPath, arrayOfFiles = []) {
  try {
    const files = await fs.readdir(dirPath);

    for (const file of files) {
      const fullPath = path.join(dirPath, file);
      const stat = await fs.stat(fullPath);
      if (stat.isDirectory()) {
        await getAllFiles(fullPath, arrayOfFiles);
      } else {
        if (fullPath.endsWith(".mdx")) {
          arrayOfFiles.push(fullPath);
        }
      }
    }
  } catch (error) {
    if (error.code === "ENOENT") {
      console.warn(`⚠️  Directory not found: ${dirPath}. Skipping.`);
      return [];
    }
    throw error;
  }
  return arrayOfFiles;
}

const files = await getAllFiles(contentDir);
let filesChanged = 0;

if (files.length === 0) {
  console.log("No .mdx files found in the specified directory.");
}

for (const file of files) {
  try {
    const originalContent = await fs.readFile(file, "utf-8");
    let newContent = originalContent;

    // This regex finds all <summary>...</summary> blocks, captures the
    // inner content, and allows for processing.
    newContent = newContent.replace(
      /<summary>([\s\S]*?)<\/summary>/g,
      (match, innerContent) => {
        // Check if the inner content actually has newlines before modifying.
        if (innerContent.includes("\n")) {
          // Replace newlines with spaces, collapse multiple whitespace chars, and trim.
          const cleanedContent = innerContent
            .replace(/\n/g, " ")
            .replace(/\s{2,}/g, " ")
            .trim();
          return `<summary>${cleanedContent}</summary>`;
        }
        // If no newlines, return the original match to avoid unnecessary changes.
        return match;
      },
    );

    if (newContent !== originalContent) {
      await fs.writeFile(file, newContent, "utf-8");
      console.log(`✅ Fixed: ${path.relative(rootDir, file)}`);
      filesChanged++;
    }
  } catch (error) {
    console.error(`❌ Error processing file ${file}:`, error);
  }
}

if (filesChanged > 0) {
  console.log(`
✨ Done! Fixed ${filesChanged} file(s).`);
} else if (files.length > 0) {
  console.log(`
✨ All files seem to be correct. No changes were needed.`);
}
