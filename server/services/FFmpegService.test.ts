import { describe, it, expect } from 'bun:test';
import { timeToSeconds } from './FFmpegService.ts';

describe('timeToSeconds', () => {
	it('should convert ffmpeg timestamps to seconds', () => {
		expect(timeToSeconds('00:00:10')).toBe(10);
		expect(timeToSeconds('00:01:00')).toBe(60);
		expect(timeToSeconds('01:00:00')).toBe(3600);
		expect(timeToSeconds('00:01:30.500')).toBe(90.5);
	});
});
