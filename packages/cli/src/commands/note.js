import { Command } from 'commander';
import fetch from 'node-fetch';
import Conf from 'conf';

const config = new Conf({ projectName: 'standard-garden-cli' });
const API_URL = 'http://localhost:8787';

function getHeaders() {
    const apiKey = config.get('apiKey');
    if (!apiKey) {
        console.error('❌ Not logged in. Run `standard login` first.');
        process.exit(1);
    }
    return {
        'Content-Type': 'application/json',
        'x-api-key': apiKey
    };
}

export const note = new Command('note');

note.description('Manage your notes');

note
    .command('send <content>')
    .description('Create a new note')
    .action(async (content) => {
        try {
            const res = await fetch(`${API_URL}/notes`, {
                method: 'POST',
                headers: getHeaders(),
                body: JSON.stringify({ content })
            });
            const data = await res.json();
            if (res.ok) {
                console.log('✅ Note created:', data.id);
            } else {
                console.error('❌ Error:', data.error);
            }
        } catch (err) {
            console.error('❌ Network error:', err.message);
        }
    });

note
    .command('edit <id> <content>')
    .description('Edit an existing note')
    .action(async (id, content) => {
        try {
            const res = await fetch(`${API_URL}/notes/${id}`, {
                method: 'PUT',
                headers: getHeaders(),
                body: JSON.stringify({ content })
            });
            const data = await res.json();
            if (res.ok) {
                console.log('✅ Note updated');
            } else {
                console.error('❌ Error:', data.error);
            }
        } catch (err) {
            console.error('❌ Network error:', err.message);
        }
    });

note
    .command('delete <id>')
    .description('Delete a note')
    .action(async (id) => {
        try {
            const res = await fetch(`${API_URL}/notes/${id}`, {
                method: 'DELETE',
                headers: getHeaders()
            });
            const data = await res.json();
            if (res.ok) {
                console.log('✅ Note deleted');
            } else {
                console.error('❌ Error:', data.error);
            }
        } catch (err) {
            console.error('❌ Network error:', err.message);
        }
    });

note
    .command('read')
    .description('Read the latest note')
    .action(async () => {
        try {
            const res = await fetch(`${API_URL}/notes/latest`, {
                headers: getHeaders()
            });
            const data = await res.json();
            if (res.ok) {
                console.log('📝 Latest Note:');
                console.log(`ID: ${data.note.id}`);
                console.log(`Content: ${data.note.content}`);
                console.log(`Created: ${new Date(data.note.created_at).toLocaleString()}`);
            } else {
                console.error('❌ Error:', data.error);
            }
        } catch (err) {
            console.error('❌ Network error:', err.message);
        }
    });

note
    .command('search <query>')
    .description('Search notes')
    .action(async (query) => {
        try {
            const res = await fetch(`${API_URL}/notes/search?q=${encodeURIComponent(query)}`, {
                headers: getHeaders()
            });
            const data = await res.json();
            if (res.ok) {
                console.log(`🔍 Found ${data.notes.length} notes:`);
                data.notes.forEach(note => {
                    console.log(`- [${note.id}] ${note.content.substring(0, 50)}${note.content.length > 50 ? '...' : ''}`);
                });
            } else {
                console.error('❌ Error:', data.error);
            }
        } catch (err) {
            console.error('❌ Network error:', err.message);
        }
    });

note
    .command('random')
    .description('Get a random note')
    .action(async () => {
        try {
            const res = await fetch(`${API_URL}/notes/random`, {
                headers: getHeaders()
            });
            const data = await res.json();
            if (res.ok) {
                console.log('🎲 Random Note:');
                console.log(`ID: ${data.note.id}`);
                console.log(`Content: ${data.note.content}`);
                console.log(`Created: ${new Date(data.note.created_at).toLocaleString()}`);
            } else {
                console.error('❌ Error:', data.error);
            }
        } catch (err) {
            console.error('❌ Network error:', err.message);
        }
    });
