import type { EncodingMode, Job } from '../../src/types.ts';

export interface ServerJob extends Omit<Job, 'file'> {
	clientId: string;
	encodingMode: EncodingMode;
	inputPath: string;
	process: Bun.Subprocess | null;
}

type NewJob = Pick<ServerJob, 'id' | 'clientId' | 'filename' | 'mode' | 'inputPath'> &
	Partial<Pick<ServerJob, 'encodingMode'>>;

function resultUrls(job: ServerJob): string[] {
	return [job.url, job.thumbnail, job.mp4Url, job.mp3Url].filter((url) => url !== undefined);
}

export class JobService {
	private jobs = new Map<string, ServerJob>();

	createJob(params: NewJob): ServerJob {
		const job: ServerJob = {
			encodingMode: 'software',
			...params,
			status: 'queued',
			progress: 0,
			process: null,
		};
		this.jobs.set(job.id, job);
		return job;
	}

	getJob(id: string): ServerJob | undefined {
		return this.jobs.get(id);
	}

	getClientJobs(clientId: string): Job[] {
		const jobs = [...this.jobs.values()].filter((job) => job.clientId === clientId).reverse();
		const isProcessing = (job: ServerJob) => Number(job.status === 'processing');
		return jobs
			.sort((a, b) => isProcessing(b) - isProcessing(a))
			.map(({ clientId: _clientId, inputPath, process, ...job }) => job);
	}

	// Returns result URLs no longer used by any job: jobs for the same source file share result names.
	deleteJob(job: ServerJob): string[] {
		this.jobs.delete(job.id);
		const usedUrls = new Set(this.jobs.values().flatMap(resultUrls));
		return resultUrls(job).filter((url) => !usedUrls.has(url));
	}

	getNextQueuedJob(): ServerJob | undefined {
		return this.jobs.values().find((job) => job.status === 'queued');
	}
}

export default new JobService();
