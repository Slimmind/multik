import { describe, it, expect } from 'bun:test';
import { JobService } from './JobService.ts';

const createJob = (service: JobService, id: string) =>
	service.createJob({
		id,
		clientId: 'client',
		filename: 'a.mp4',
		mode: 'video',
		inputPath: `uploads/${id}`,
	});

describe('JobService', () => {
	it('should return queued jobs in creation order', () => {
		const service = new JobService();
		const first = createJob(service, '1');
		const second = createJob(service, '2');

		expect(service.getNextQueuedJob()).toBe(first);
		first.status = 'processing';
		expect(service.getNextQueuedJob()).toBe(second);
	});

	it('should list only own jobs without internal fields, processing first', () => {
		const service = new JobService();
		const processing = createJob(service, '1');
		createJob(service, '2');
		createJob(service, '3');
		createJob(service, 'other').clientId = 'other';
		processing.status = 'processing';

		const jobs = service.getClientJobs('client');
		expect(jobs.map((job) => job.id)).toEqual(['1', '3', '2']);
		expect(jobs[0]).not.toHaveProperty('inputPath');
		expect(jobs[0]).not.toHaveProperty('process');
	});

	it('should only release results that no other job uses', () => {
		const service = new JobService();
		const first = createJob(service, '1');
		const second = createJob(service, '2');
		Object.assign(first, { mp4Url: '/output/a.mp4', url: '/output/a.txt' });
		second.url = '/output/a.mp4';

		expect(service.deleteJob(first)).toEqual(['/output/a.txt']);
		expect(service.deleteJob(second)).toEqual(['/output/a.mp4']);
	});
});
