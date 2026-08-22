import jobService from './JobService.ts';
import type { ExtendedJob } from './JobService.ts';
import ffmpegService from './FFmpegService.ts';
import transcriptionService from './TranscriptionService.ts';
import socketHandler from '../socket/SocketHandler.ts';
import path from 'path';
import { safeUnlink, formatDuration } from '../utils/fs.ts';

type ProgressCb = (progress: number) => void;
type StatusCb = (status: string) => void;

class QueueService {
	private isConverting = false;

	processQueue(): void {
		if (this.isConverting) return;
		const nextJob = jobService.getNextQueuedJob();
		if (!nextJob) return;
		this.startConversion(nextJob);
	}

	cancelJob(jobId: string): boolean {
		const job = jobService.getJob(jobId);
		if (!job) return false;

		console.log(`QueueService: Cancelling job ${jobId}, status: ${job.status}`);

		if (job.status === 'processing') {
			jobService.updateJob(jobId, { status: 'cancelled' });
			if (job.process) {
				try {
					job.process.kill('SIGKILL');
				} catch (e) {
					console.error('QueueService: Failed to kill process:', e);
				}
			}
			return true;
		}

		if (job.status === 'queued') {
			jobService.updateJob(jobId, { status: 'cancelled' });
			safeUnlink(job.inputPath);
			return true;
		}

		return false;
	}

	private async startConversion(job: ExtendedJob): Promise<void> {
		this.isConverting = true;
		jobService.updateJob(job.id, { status: 'processing', startTime: Date.now() });

		socketHandler.emitToClient(job.clientId, 'status_change', {
			id: job.id,
			status: 'processing',
		});

		const onProgress: ProgressCb = (progress) => {
			if (job.status === 'cancelled') return;
			jobService.updateJob(job.id, { progress });
			socketHandler.emitToClient(job.clientId, 'progress', { id: job.id, progress });
		};

		const onStatus: StatusCb = (subStatus) => {
			if (job.status === 'cancelled') return;
			socketHandler.emitToClient(job.clientId, 'status_change', {
				id: job.id,
				status: 'processing',
				subStatus,
			});
		};

		try {
			let url: string;
			let ratio: number | null;

			if (job.mode === 'transcription') {
				[url, ratio] = await this.runTranscription(job, onProgress, onStatus);
			} else if (job.mode === 'complex') {
				[url, ratio] = await this.runComplexProcessing(job, onProgress, onStatus);
			} else {
				[url, ratio] = await this.runFFmpeg(job, onProgress);
			}

			if (job.status === 'cancelled') return;

			const endTime = Date.now();
			const duration = job.startTime ? formatDuration(endTime - job.startTime) : null;
			jobService.updateJob(job.id, {
				status: 'completed',
				progress: 100,
				url,
				compressionRatio: ratio ?? 0,
				endTime,
				duration: duration ?? undefined,
			});

			console.log(`Job completed. Ratio: ${ratio}% Duration: ${duration}`);
			socketHandler.emitToClient(job.clientId, 'complete', {
				id: job.id,
				url,
				compressionRatio: ratio,
				duration,
			});
		} catch (e: unknown) {
			const msg = e instanceof Error ? e.message : String(e);
			if (job.status === 'cancelled' || msg === 'cancelled') {
				jobService.updateJob(job.id, { status: 'cancelled' });
				console.log('Job cancelled');
			} else {
				console.error(`Job ${job.id} failed:`, e);
				jobService.updateJob(job.id, { status: 'error', error: 'Обработка не удалась' });
				socketHandler.emitToClient(job.clientId, 'error', {
					id: job.id,
					message: 'Обработка не удалась',
				});
			}
		} finally {
			this.isConverting = false;
			this.processQueue();
		}
	}

	private runFFmpeg(
		job: ExtendedJob,
		onProgress: ProgressCb,
	): Promise<[string, number | null]> {
		return new Promise((resolve, reject) => {
			ffmpegService.convert(
				job,
				onProgress,
				(url, ratio) => resolve([url, ratio]),
				(type, msg) => reject(new Error(type === 'cancelled' ? 'cancelled' : msg)),
			);
		});
	}

	private runTranscription(
		job: ExtendedJob,
		onProgress: ProgressCb,
		onStatus: StatusCb,
	): Promise<[string, number | null]> {
		return new Promise((resolve, reject) => {
			transcriptionService.transcribe(
				job,
				onProgress,
				(url, ratio) => resolve([url, ratio]),
				(type, msg) => reject(new Error(type === 'cancelled' ? 'cancelled' : msg)),
				onStatus,
			);
		});
	}

	private async runComplexProcessing(
		job: ExtendedJob,
		onProgress: ProgressCb,
		onStatus: StatusCb,
	): Promise<[string, number | null]> {
		console.log(`Starting complex processing for job ${job.id}`);

		// Step 1: video → MP4
		onStatus('converting_to_mp4');
		const [mp4Url] = await this.runFFmpeg(job, onProgress);
		if (job.status === 'cancelled') throw new Error('cancelled');

		console.log(`Complex step 1/3 complete: MP4 at ${mp4Url}`);
		jobService.updateJob(job.id, { mp4Url, progress: 0 });
		socketHandler.emitToClient(job.clientId, 'complex_progress', { id: job.id, stage: 'mp4', url: mp4Url });
		socketHandler.emitToClient(job.clientId, 'progress', { id: job.id, progress: 0 });

		// Step 2: MP4 → MP3
		onStatus('extracting_audio');
		const mp4Path = path.resolve('.' + mp4Url);
		if (!(await Bun.file(mp4Path).exists())) {
			throw new Error('MP4 file not found after conversion');
		}
		job.inputPath = mp4Path;
		job.originalSize = Bun.file(mp4Path).size;

		const [mp3Url] = await this.runFFmpeg(job, onProgress);
		if (job.status === 'cancelled') throw new Error('cancelled');

		console.log(`Complex step 2/3 complete: MP3 at ${mp3Url}`);
		jobService.updateJob(job.id, { mp3Url, progress: 0 });
		socketHandler.emitToClient(job.clientId, 'complex_progress', { id: job.id, stage: 'mp3', url: mp3Url });
		socketHandler.emitToClient(job.clientId, 'progress', { id: job.id, progress: 0 });

		// Step 3: MP3 → transcription
		onStatus('transcribing_audio');
		const mp3Path = path.resolve('.' + mp3Url);
		job.inputPath = mp3Path;
		if (await Bun.file(mp3Path).exists()) {
			job.originalSize = Bun.file(mp3Path).size;
		}

		const result = await this.runTranscription(job, onProgress, onStatus);
		console.log('Complex step 3/3 complete: transcription done');
		return result;
	}
}

export default new QueueService();
