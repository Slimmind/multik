export type JobStatus =
	| 'pending'
	| 'uploading'
	| 'queued'
	| 'processing'
	| 'completed'
	| 'error'
	| 'cancelled';
export type JobMode = 'video' | 'audio' | 'transcription' | 'complex';
export type EncodingMode = 'software' | 'hardware';

export interface Job {
	id: string;
	encodingMode?: EncodingMode;
	duration?: string;
	file?: File;
	filename: string;
	mode: JobMode;
	status: JobStatus;
	progress: number;
	error?: string | null;
	url?: string;
	thumbnail?: string;
	compressionRatio?: number | null;
	transcriptionText?: string;
	startTime?: number;
	// Intermediate results for complex mode
	mp4Url?: string;
	mp3Url?: string;
}

export interface ServerEvents {
	// Current state of the client's jobs, newest first; sent on every (re)connect
	jobs: Job[];
	status_change: { id: string; status: JobStatus; startTime: number };
	progress: { id: string; progress: number };
	complete: {
		id: string;
		filename: string;
		url: string;
		compressionRatio: number | null;
		duration: string;
	};
	error: { id: string; filename: string; message: string };
	thumbnail: { id: string; url: string };
	complex_progress: { id: string; stage: 'mp4' | 'mp3'; url: string };
}
