import { unlink } from 'node:fs/promises';

export async function safeUnlink(filePath: string | undefined | null): Promise<void> {
	if (!filePath) return;
	try {
		await unlink(filePath);
	} catch {
		// ignore — file may already be gone
	}
}

export function formatDuration(ms: number): string {
	const totalSeconds = Math.floor(ms / 1000);
	const hours = Math.floor(totalSeconds / 3600);
	const minutes = Math.floor((totalSeconds % 3600) / 60);
	const seconds = totalSeconds % 60;
	const pad = (n: number) => n.toString().padStart(2, '0');
	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}
