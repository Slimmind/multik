import fs from 'fs';
import { buildClient, writeVersionFile } from './bundler.ts';

const DEBOUNCE_DELAY = 300;

const rebuild = async () => {
	try {
		await buildClient({ minify: false });
		console.log(`Build updated at ${new Date().toLocaleTimeString()}`);
	} catch (e) {
		console.error('Build failed:', e);
	}
};

console.log('Starting Multik Dev Server...');
writeVersionFile();
await rebuild();

let debounceTimer: ReturnType<typeof setTimeout> | undefined;
const watcher = fs.watch('./src', { recursive: true }, () => {
	clearTimeout(debounceTimer);
	debounceTimer = setTimeout(rebuild, DEBOUNCE_DELAY);
});
console.log('Watching for changes in src...');

const server = Bun.spawn(['bun', 'server.ts'], {
	stdio: ['inherit', 'inherit', 'inherit'],
	onExit: (_proc, code) => process.exit(code ?? 1),
});

process.on('SIGINT', () => {
	server.kill();
	watcher.close();
	process.exit();
});
