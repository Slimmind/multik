import fs from 'fs';
import path from 'path';

const DIST_DIR = 'dist';

export function writeVersionFile(): void {
	const { version } = JSON.parse(fs.readFileSync('package.json', 'utf8'));
	fs.writeFileSync(
		'src/version.ts',
		`// This file is auto-generated during build\nexport const VERSION = '${version}';\n`,
	);
}

export async function buildClient({ minify }: { minify: boolean }): Promise<void> {
	fs.mkdirSync(DIST_DIR, { recursive: true });
	fs.copyFileSync('public/favicon.svg', path.join(DIST_DIR, 'favicon.svg'));

	const build = await Bun.build({
		entrypoints: ['./src/main.tsx'],
		outdir: DIST_DIR,
		minify,
		target: 'browser',
		naming: {
			entry: '[dir]/[name].[ext]',
			chunk: '[dir]/[name]-[hash].[ext]',
			asset: '[dir]/[name]-[hash].[ext]',
		},
	});
	if (!build.success) throw new AggregateError(build.logs, 'Build failed');

	let html = fs.readFileSync('index.html', 'utf8').replace('/src/main.tsx', '/main.js');
	const cssFile = build.outputs.find((output) => output.path.endsWith('.css'));
	if (cssFile) {
		const href = `/${path.basename(cssFile.path)}`;
		html = html.replace('</head>', `<link rel="stylesheet" href="${href}">\n</head>`);
	}
	fs.writeFileSync(path.join(DIST_DIR, 'index.html'), html);
}

if (import.meta.main) {
	fs.rmSync(DIST_DIR, { recursive: true, force: true });
	writeVersionFile();
	await buildClient({ minify: true });
	console.log('Build successful!');
}
