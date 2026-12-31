import { describe, it, expect } from 'bun:test';
import path from 'path';
import config from '../config.ts';
import { outputUrl, outputUrlToPath } from './fs.ts';
import { readLines } from './stream.ts';

describe('output paths', () => {
	const outputDir = path.resolve(config.dirs.output);

	it('should convert between URLs and paths', () => {
		expect(outputUrlToPath('/output/видео.mp4')).toBe(path.join(outputDir, 'видео.mp4'));
		expect(outputUrl(path.join(outputDir, 'видео.mp4'))).toBe('/output/видео.mp4');
	});

	it('should not allow escaping the output directory', () => {
		expect(outputUrlToPath('/../../etc/passwd')).toBe(path.join(outputDir, 'passwd'));
	});
});

describe('readLines', () => {
	it('should split on \\n and \\r across chunk boundaries', async () => {
		const bytes = new TextEncoder().encode('Длина: 1\r\n\ntime=1\rtime=2\rend');
		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
				controller.close();
			},
		});

		const lines: string[] = [];
		for await (const line of readLines(stream)) lines.push(line);
		expect(lines).toEqual(['Длина: 1', 'time=1', 'time=2', 'end']);
	});
});
