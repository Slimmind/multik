import type { Request, Response } from 'express';
import jobService from '../services/JobService.ts';
import type { ServerJob } from '../services/JobService.ts';
import ffmpegService from '../services/FFmpegService.ts';
import queueService from '../services/QueueService.ts';
import socketHandler from '../socket/SocketHandler.ts';
import geminiService from '../services/GeminiService.ts';
import { outputUrlToPath, safeUnlink } from '../utils/fs.ts';

async function createThumbnail(job: ServerJob): Promise<void> {
	try {
		job.thumbnail = await ffmpegService.generateThumbnail(job);
		socketHandler.emitToClient(job.clientId, 'thumbnail', { id: job.id, url: job.thumbnail });
	} catch (e) {
		console.error(`Thumbnail generation failed for ${job.id}:`, e);
	}
}

class JobController {
	upload(req: Request, res: Response): void {
		if (!req.file) {
			res.status(400).json({ error: 'Нет файла' });
			return;
		}

		const { clientId, jobId, mode = 'video', encodingMode = 'software' } = req.body;
		if (!clientId || !jobId) {
			res.status(400).json({ error: 'Нет clientId или jobId' });
			return;
		}

		const job = jobService.createJob({
			id: jobId,
			clientId,
			filename: req.file.originalname,
			mode,
			encodingMode,
			inputPath: req.file.path,
		});
		res.json({ status: 'queued' });

		if (mode === 'video' || mode === 'complex') createThumbnail(job);
		queueService.processQueue();
	}

	cancel(req: Request, res: Response): void {
		const { jobId } = req.body;
		if (!jobId) {
			res.status(400).json({ error: 'Нет jobId' });
			return;
		}

		const job = jobService.getJob(jobId);
		if (!job) {
			res.status(404).json({ error: 'Процесс не найден' });
			return;
		}

		queueService.cancelJob(job);
		res.json({ status: job.status });
	}

	async delete(req: Request, res: Response): Promise<void> {
		const { jobId } = req.body;
		if (!jobId) {
			res.status(400).json({ error: 'Нет jobId' });
			return;
		}

		const job = jobService.getJob(jobId);
		if (!job) {
			res.status(404).json({ error: 'Задание не найдено' });
			return;
		}

		queueService.cancelJob(job);
		const unusedUrls = jobService.deleteJob(job);
		await Promise.all(unusedUrls.map((url) => safeUnlink(outputUrlToPath(url))));

		res.json({ status: 'deleted' });
	}

	async correctText(req: Request, res: Response): Promise<void> {
		const { jobId, text } = req.body;

		if (!text) {
			res.status(400).json({ error: 'Нет текста для обработки' });
			return;
		}

		try {
			const correctedText = await geminiService.correctText(text);
			const job = jobService.getJob(jobId);
			if (job) job.transcriptionText = correctedText;
			res.json({ correctedText });
		} catch (e: unknown) {
			console.error('AI correction error:', e);
			const msg = e instanceof Error && e.message === 'Gemini API key not configured'
				? 'API ключ не настроен'
				: 'Ошибка обработки';
			res.status(500).json({ error: msg });
		}
	}
}

export default new JobController();
