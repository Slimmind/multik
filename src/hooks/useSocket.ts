import { useEffect } from 'react';
import { Job, ServerEvents } from '../types';
import { useNotifications } from './useNotifications';

interface ServerSocket {
	on<E extends keyof ServerEvents>(event: E, handler: (data: ServerEvents[E]) => void): void;
	disconnect(): void;
}

declare global {
	interface Window {
		io?: (options: { query: Record<string, string> }) => ServerSocket;
	}
}

interface JobHandlers {
	syncJobs: (serverJobs: Job[]) => void;
	updateJob: (id: string, updates: Partial<Job>) => void;
	moveToTop: (id: string) => void;
}

export default function useSocket(clientId: string, { syncJobs, updateJob, moveToTop }: JobHandlers) {
	const { notifyCompleted, notifyError } = useNotifications();

	useEffect(() => {
		if (!window.io) return;
		const socket = window.io({ query: { clientId } });

		socket.on('jobs', syncJobs);

		socket.on('status_change', ({ id, status, startTime }) => {
			updateJob(id, { status, startTime });
			if (status === 'processing') moveToTop(id);
		});

		socket.on('progress', ({ id, progress }) => updateJob(id, { progress }));

		socket.on('complete', ({ id, filename, url, compressionRatio, duration }) => {
			updateJob(id, { status: 'completed', progress: 100, url, compressionRatio, duration });
			notifyCompleted(filename);
		});

		socket.on('error', ({ id, filename, message }) => {
			updateJob(id, { status: 'error', error: message });
			notifyError(filename, message);
		});

		socket.on('thumbnail', ({ id, url }) => updateJob(id, { thumbnail: url }));

		socket.on('complex_progress', ({ id, stage, url }) => {
			updateJob(id, stage === 'mp4' ? { mp4Url: url } : { mp3Url: url });
		});

		return () => socket.disconnect();
	}, [clientId, syncJobs, updateJob, moveToTop, notifyCompleted, notifyError]);
}
