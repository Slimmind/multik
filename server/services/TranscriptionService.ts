import path from 'path';
import config from '../config.ts';
import type { ServerJob } from './JobService.ts';
import { outputPath, outputUrl, safeUnlink } from '../utils/fs.ts';
import { readLines } from '../utils/stream.ts';

type ProgressCallback = (progress: number) => void;

const SCRIPT_PATH = path.resolve('server/scripts/transcribe.py');
// Estimated processing time as a fraction of the audio duration
const PROCESSING_FACTOR = 0.2;
const MAX_SIMULATED_PROGRESS = 95;

// The script does not report progress, so it is estimated from the audio duration.
function simulateProgress(duration: number, onProgress: ProgressCallback) {
	const estimatedMs = duration * PROCESSING_FACTOR * 1000;
	const startedAt = Date.now();
	let lastProgress = 0;

	return setInterval(() => {
		const progress = Math.round(((Date.now() - startedAt) / estimatedMs) * MAX_SIMULATED_PROGRESS);
		if (progress > lastProgress && progress <= MAX_SIMULATED_PROGRESS) {
			lastProgress = progress;
			onProgress(progress);
		}
	}, 1000);
}

class TranscriptionService {
	async transcribe(job: ServerJob, inputPath: string, onProgress: ProgressCallback): Promise<string> {
		const resultPath = outputPath(`${path.parse(job.filename).name}.txt`);
		const threads = String(config.ffmpeg.threads);
		console.log(`[Transcription] Job ${job.id}: ${inputPath} -> ${resultPath}`);

		// The script exits with 0 even on failure, so a leftover file would look like a success.
		await safeUnlink(resultPath);

		const proc = Bun.spawn(
			['python3', SCRIPT_PATH, '--file', path.resolve(inputPath), '--lang', 'ru', '--output', resultPath],
			{
				stdout: 'pipe',
				stderr: 'pipe',
				env: {
					...process.env,
					OMP_NUM_THREADS: threads,
					MKL_NUM_THREADS: threads,
					OPENBLAS_NUM_THREADS: threads,
				},
			},
		);
		job.process = proc;

		let progressTimer: ReturnType<typeof setInterval> | undefined;

		const readStdout = async () => {
			for await (const line of readLines(proc.stdout)) {
				console.log(`[Transcription] ${line}`);
				const match = line.match(/\[DURATION\]\s+(\d+(?:\.\d+)?)/);
				if (match) {
					clearInterval(progressTimer);
					progressTimer = simulateProgress(parseFloat(match[1]), onProgress);
				}
			}
		};
		const readStderr = async () => {
			for await (const line of readLines(proc.stderr)) console.error(`[Transcription] ${line}`);
		};

		try {
			const [exitCode] = await Promise.all([proc.exited, readStdout(), readStderr()]);
			if (exitCode !== 0) {
				await safeUnlink(resultPath);
				throw new Error(`Transcription script exited with code ${exitCode}`);
			}
		} finally {
			clearInterval(progressTimer);
			job.process = null;
		}

		if (!(await Bun.file(resultPath).exists())) throw new Error('Transcription result file is missing');
		return outputUrl(resultPath);
	}
}

export default new TranscriptionService();
