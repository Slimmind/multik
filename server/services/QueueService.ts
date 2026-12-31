import jobService from './JobService.ts';
import type { ServerJob } from './JobService.ts';
import ffmpegService from './FFmpegService.ts';
import transcriptionService from './TranscriptionService.ts';
import socketHandler from '../socket/SocketHandler.ts';
import { outputUrlToPath, safeUnlink } from '../utils/fs.ts';
import { formatDuration } from '../../src/utils/format.ts';

interface JobResult {
	url: string;
	compressionRatio: number | null;
}

const FAILURE_MESSAGE = 'Обработка не удалась';

const isCancelled = (job: ServerJob): boolean => job.status === 'cancelled';

function assertNotCancelled(job: ServerJob): void {
	if (isCancelled(job)) throw new Error('Job cancelled');
}

class QueueService {
	private isProcessing = false;

	processQueue(): void {
		if (this.isProcessing) return;
		const job = jobService.getNextQueuedJob();
		if (job) this.processJob(job);
	}

	cancelJob(job: ServerJob): boolean {
		if (job.status === 'processing') {
			job.status = 'cancelled';
			job.process?.kill('SIGKILL');
			return true;
		}

		if (job.status === 'queued') {
			job.status = 'cancelled';
			safeUnlink(job.inputPath);
			return true;
		}

		return false;
	}

	private async processJob(job: ServerJob): Promise<void> {
		const { id, clientId, filename } = job;
		const startTime = Date.now();

		this.isProcessing = true;
		Object.assign(job, { status: 'processing', startTime });
		socketHandler.emitToClient(clientId, 'status_change', { id, status: 'processing', startTime });

		try {
			const { url, compressionRatio } = await this.run(job);
			job.url = url;
			assertNotCancelled(job);

			const duration = formatDuration(Date.now() - startTime);
			Object.assign(job, { status: 'completed', progress: 100, compressionRatio, duration });
			console.log(`Job ${id} completed in ${duration}`);
			socketHandler.emitToClient(clientId, 'complete', { id, filename, url, compressionRatio, duration });
		} catch (e) {
			if (isCancelled(job)) {
				console.log(`Job ${id} cancelled`);
			} else {
				console.error(`Job ${id} failed:`, e);
				Object.assign(job, { status: 'error', error: FAILURE_MESSAGE });
				socketHandler.emitToClient(clientId, 'error', { id, filename, message: FAILURE_MESSAGE });
			}
		} finally {
			await safeUnlink(job.inputPath);
			this.isProcessing = false;
			this.processQueue();
		}
	}

	private run(job: ServerJob): Promise<JobResult> {
		switch (job.mode) {
			case 'transcription':
				return this.runTranscription(job, job.inputPath);
			case 'complex':
				return this.runComplex(job);
			case 'audio':
				return this.runAudioExtraction(job);
			default:
				return this.runVideoConversion(job);
		}
	}

	private async runVideoConversion(job: ServerJob): Promise<JobResult> {
		const originalSize = Bun.file(job.inputPath).size;
		const url = await ffmpegService.convert(job, job.inputPath, 'mp4', this.progressReporter(job));
		const newSize = Bun.file(outputUrlToPath(url)).size;
		const compressionRatio = originalSize > 0 ? Math.round((1 - newSize / originalSize) * 100) : null;
		return { url, compressionRatio };
	}

	private async runAudioExtraction(job: ServerJob): Promise<JobResult> {
		const url = await ffmpegService.convert(job, job.inputPath, 'mp3', this.progressReporter(job));
		return { url, compressionRatio: null };
	}

	private async runTranscription(job: ServerJob, inputPath: string): Promise<JobResult> {
		const url = await transcriptionService.transcribe(job, inputPath, this.progressReporter(job));
		return { url, compressionRatio: null };
	}

	private async runComplex(job: ServerJob): Promise<JobResult> {
		const onProgress = this.progressReporter(job);

		job.mp4Url = await ffmpegService.convert(job, job.inputPath, 'mp4', onProgress);
		this.finishStage(job, 'mp4', job.mp4Url);

		job.mp3Url = await ffmpegService.convert(job, outputUrlToPath(job.mp4Url), 'mp3', onProgress);
		this.finishStage(job, 'mp3', job.mp3Url);

		return this.runTranscription(job, outputUrlToPath(job.mp3Url));
	}

	private finishStage(job: ServerJob, stage: 'mp4' | 'mp3', url: string): void {
		assertNotCancelled(job);
		socketHandler.emitToClient(job.clientId, 'complex_progress', { id: job.id, stage, url });
		this.reportProgress(job, 0);
	}

	private reportProgress(job: ServerJob, progress: number): void {
		if (isCancelled(job)) return;
		job.progress = progress;
		socketHandler.emitToClient(job.clientId, 'progress', { id: job.id, progress });
	}

	private progressReporter(job: ServerJob) {
		return (progress: number) => this.reportProgress(job, progress);
	}
}

export default new QueueService();
