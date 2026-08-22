import fs from 'fs';
import path from 'path';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import config from '../config.ts';
import type { Job, JobMode, EncodingMode } from '../../src/types.ts';

const JOBS_FILE = path.resolve('jobs.json');
const OUTPUT_DIR = path.resolve(config.dirs.output);

export interface ExtendedJob extends Job {
	clientId: string;
	inputPath: string;
	originalSize: number;
	process: ReturnType<typeof Bun.spawn> | null;
}

class JobService {
	private jobs: Map<string, ExtendedJob>;

	constructor() {
		this.jobs = new Map();
		this.loadJobs();
		this.scanOutputDirectory();
		setInterval(() => this.saveJobs(), 60000);
	}

	private loadJobs(): void {
		try {
			if (!fs.existsSync(JOBS_FILE)) return;
			const data = fs.readFileSync(JOBS_FILE, 'utf8');
			const jobsArray: ExtendedJob[] = JSON.parse(data);
			let validCount = 0;
			let prunedCount = 0;

			for (const job of jobsArray) {
				let isValid = true;
				if (
					(job.status === 'completed' || job.clientId === 'recovered' || job.status === 'queued') &&
					job.inputPath &&
					!fs.existsSync(job.inputPath)
				) {
					isValid = false;
				}
				if (isValid) {
					this.jobs.set(job.id, job);
					validCount++;
				} else {
					prunedCount++;
				}
			}

			console.log(`Loaded ${validCount} jobs from storage.`);
			if (prunedCount > 0) {
				console.log(`Pruned ${prunedCount} invalid jobs (files missing).`);
				this.saveJobs();
			}
		} catch (e) {
			console.error('Failed to load jobs:', e);
		}
	}

	saveJobs(): void {
		const jobsArray = Array.from(this.jobs.values()).map(({ process, ...jobData }) => jobData);
		writeFile(JOBS_FILE, JSON.stringify(jobsArray, null, 2), 'utf8').catch((e) =>
			console.error('Failed to save jobs:', e),
		);
	}

	private async scanOutputDirectory(): Promise<void> {
		try {
			if (!(await Bun.file(OUTPUT_DIR).exists()) && !fs.existsSync(OUTPUT_DIR)) return;

			const files = await readdir(OUTPUT_DIR);
			let recoveredCount = 0;

			for (const file of files) {
				if (file.startsWith('.')) continue;

				const filePath = path.join(OUTPUT_DIR, file);
				const ext = path.extname(file).toLowerCase();
				const isVideo = ['.mp4', '.mov', '.avi', '.mkv', '.webm'].includes(ext);
				const isAudio = ['.mp3', '.wav', '.ogg', '.m4a', '.aac'].includes(ext);
				const isText = ['.txt', '.srt', '.vtt', '.json', '.md'].includes(ext);

				if (!isVideo && !isAudio && !isText) continue;

				const relativeUrl = `/output/${file}`;
				const alreadyTracked = Array.from(this.jobs.values()).some(
					(job) => job.url === relativeUrl || job.thumbnail === relativeUrl,
				);
				if (alreadyTracked) continue;

				const stats = fs.statSync(filePath);
				const id = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

				const job: ExtendedJob = {
					id,
					clientId: 'recovered',
					filename: file,
					inputPath: filePath,
					originalSize: stats.size,
					status: 'completed',
					progress: 100,
					process: null,
					thumbnail: null,
					url: relativeUrl,
					error: null,
					compressionRatio: 0,
					mode: isAudio ? 'audio' : isText ? 'transcription' : 'video',
					encodingMode: 'software',
					startTime: stats.birthtimeMs,
					endTime: stats.mtimeMs,
					transcriptionText: '',
					fetchedText: false,
				};

				this.jobs.set(id, job);
				recoveredCount++;
			}

			if (recoveredCount > 0) {
				console.log(`Recovered ${recoveredCount} files from output directory.`);
				this.saveJobs();
			}
		} catch (e) {
			console.error('Failed to scan output directory:', e);
		}
	}

	updateJob(id: string, updates: Partial<ExtendedJob>): void {
		const job = this.jobs.get(id);
		if (!job) return;
		Object.assign(job, updates);
		this.saveJobs();
	}

	createJob(
		id: string,
		clientId: string,
		file: Express.Multer.File,
		mode: JobMode = 'video',
		encodingMode: EncodingMode = 'software',
	): ExtendedJob {
		const job: ExtendedJob = {
			id,
			clientId,
			filename: file.originalname,
			inputPath: file.path,
			originalSize: file.size,
			status: 'queued',
			progress: 0,
			process: null,
			thumbnail: null,
			url: undefined,
			error: null,
			compressionRatio: 0,
			mode,
			encodingMode,
			startTime: undefined,
			endTime: undefined,
			transcriptionText: undefined,
			fetchedText: false,
			mp4Url: undefined,
			mp3Url: undefined,
		};
		this.jobs.set(id, job);
		this.saveJobs();
		return job;
	}

	createJobFromPath(
		id: string,
		clientId: string,
		filePath: string,
		mode: JobMode = 'transcription',
	): ExtendedJob {
		const stats = fs.statSync(filePath);
		const job: ExtendedJob = {
			id,
			clientId,
			filename: path.basename(filePath),
			inputPath: filePath,
			originalSize: stats.size,
			status: 'queued',
			progress: 0,
			process: null,
			thumbnail: null,
			url: undefined,
			error: null,
			compressionRatio: 0,
			mode,
			startTime: undefined,
			endTime: undefined,
			transcriptionText: undefined,
			fetchedText: false,
			mp4Url: undefined,
			mp3Url: undefined,
		};
		this.jobs.set(id, job);
		this.saveJobs();
		return job;
	}

	getJob(id: string): ExtendedJob | undefined {
		return this.jobs.get(id);
	}

	deleteJob(id: string): boolean {
		const result = this.jobs.delete(id);
		if (result) this.saveJobs();
		return result;
	}

	getAllJobs(): ExtendedJob[] {
		return Array.from(this.jobs.values());
	}

	getUserJobs(clientId: string): ExtendedJob[] {
		return this.getAllJobs().filter(
			(job) => job.clientId === clientId || job.clientId === 'recovered',
		);
	}

	getNextQueuedJob(): ExtendedJob | null {
		for (const job of this.jobs.values()) {
			if (job.status === 'queued') return job;
		}
		return null;
	}
}

export default new JobService();
