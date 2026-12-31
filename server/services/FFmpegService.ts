import path from 'path';
import config from '../config.ts';
import type { EncodingMode } from '../../src/types.ts';
import type { ServerJob } from './JobService.ts';
import { outputPath, outputUrl, safeUnlink } from '../utils/fs.ts';
import { readLines } from '../utils/stream.ts';

export type OutputFormat = 'mp4' | 'mp3';

const MAX_LOG_LINES = 50;
const AUDIO_ARGS = ['-vn', '-c:a', 'libmp3lame', '-b:a', '192k'];

export function timeToSeconds(time: string): number {
	const [h, m, s] = time.split(':').map(parseFloat);
	return h * 3600 + m * 60 + s;
}

function videoArgs(encodingMode: EncodingMode): string[] {
	const { threads, videoPreset, hwVideoBitrate } = config.ffmpeg;

	if (encodingMode === 'software') {
		return [
			'-c:v', 'libx264',
			'-preset', videoPreset,
			'-threads', String(threads),
			'-x264-params', `threads=${threads}`,
			'-c:a', 'aac',
		];
	}

	return [
		'-vf',
		'fps=30,scale=1920:1080:force_original_aspect_ratio=decrease:flags=lanczos,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,unsharp=lx=5:ly=5:la=0.8,format=yuv420p',
		'-c:v', 'h264_v4l2m2m',
		'-b:v', hwVideoBitrate,
		'-g', '30',
		'-c:a', 'aac',
	];
}

class FFmpegService {
	async generateThumbnail(job: ServerJob): Promise<string> {
		const thumbnailPath = outputPath(`thumb-${job.id}.jpg`);
		const proc = Bun.spawn(
			[
				'ffmpeg',
				'-ss', '00:00:00.500',
				'-i', job.inputPath,
				'-vframes', '1',
				'-vf', `scale=${config.ffmpeg.thumbnailWidth}:-1`,
				'-q:v', '2',
				'-y', thumbnailPath,
			],
			{ stdout: 'ignore', stderr: 'pipe' },
		);

		const [stderr, exitCode] = await Promise.all([new Response(proc.stderr).text(), proc.exited]);
		if (exitCode !== 0) throw new Error(stderr);
		// ffmpeg exits with 0 without writing a frame when the video is shorter than the seek offset
		if (!(await Bun.file(thumbnailPath).exists())) throw new Error('Thumbnail file was not created');

		return outputUrl(thumbnailPath);
	}

	async convert(
		job: ServerJob,
		inputPath: string,
		format: OutputFormat,
		onProgress: (progress: number) => void,
	): Promise<string> {
		const resultPath = outputPath(`${path.parse(job.filename).name}.${format}`);
		console.log(`[FFmpeg] Job ${job.id}: ${inputPath} -> ${resultPath}`);

		const proc = Bun.spawn(
			[
				'ffmpeg',
				'-threads', String(config.ffmpeg.threads),
				'-i', inputPath,
				...(format === 'mp3' ? AUDIO_ARGS : videoArgs(job.encodingMode)),
				'-y', resultPath,
			],
			{ stdout: 'ignore', stderr: 'pipe' },
		);
		job.process = proc;

		const log: string[] = [];
		let duration = 0;
		let lastProgress = -1;

		for await (const line of readLines(proc.stderr)) {
			log.push(line);
			if (log.length > MAX_LOG_LINES) log.shift();

			if (!duration) {
				const match = line.match(/Duration:\s*(\d+:\d+:\d+(?:\.\d+)?)/);
				if (match) duration = timeToSeconds(match[1]);
				continue;
			}

			const match = line.match(/time=\s*(\d+:\d+:\d+(?:\.\d+)?)/);
			if (!match) continue;
			const progress = Math.min(99, Math.floor((timeToSeconds(match[1]) / duration) * 100));
			if (progress > lastProgress) {
				lastProgress = progress;
				onProgress(progress);
			}
		}

		const exitCode = await proc.exited;
		job.process = null;

		if (exitCode !== 0) {
			await safeUnlink(resultPath);
			throw new Error(`ffmpeg failed:\n${log.join('\n')}`);
		}

		return outputUrl(resultPath);
	}
}

export default new FFmpegService();
