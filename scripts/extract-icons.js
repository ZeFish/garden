import { icons } from '@iconify-json/ph';

const WANTED = {
  'plant': '🌱',
  'lock-key': '🔒',
  'note-pencil': '📝',
  'trash': '🗑️',
  'globe': '🌐',
  'link': '🔗',
  'eye': '👀',
  'sparkle': '✨',
  'warning': '⚠️',
  'check-circle': '✅',
  'arrow-right': '→',
  'calendar-blank': '📅',
};

console.log('// STANDARD EMOJI MAP (Generated)');
console.log('const EMOJI_MAP = {');

for (const [name, emoji] of Object.entries(WANTED)) {
  const iconData = icons.icons[name];
  if (iconData) {
    // Construct SVG path
    const path = iconData.body;
    console.log(`  '${emoji}': '${path}', // ph:${name}`);
  } else {
    console.error(`Missing icon: ${name}`);
  }
}
console.log('};');