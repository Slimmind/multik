import path from 'path';
import { unlink } from 'node:fs/promises';
import config from '../config.ts';

const OUTPUT_DIR = path.resolve(config.dirs.output);
export const OUTPUT_URL_PREFIX = '/output';

export async function safeUnlink(filePath: string): Promise<void> {
	try {
		await unlink(filePath);
	} catch {
		// ignore — file may already be gone
	}
}

export function outputPath(fileName: string): string {
	return path.join(OUTPUT_DIR, fileName);
}

export function outputUrl(filePath: string): string {
	return `${OUTPUT_URL_PREFIX}/${path.basename(filePath)}`;
}

// Only the basename is used, so client-supplied URLs cannot escape the output directory.
export function outputUrlToPath(url: string): string {
	return outputPath(path.basename(url));
}
