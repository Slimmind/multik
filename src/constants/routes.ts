export const API = {
	JOBS: (clientId: string) => `/jobs/${clientId}`,
	UPLOAD: '/upload',
	CANCEL: '/cancel',
	DELETE: '/delete',
	TRANSCRIBE: '/transcribe',
	CORRECT: '/correct',
	SYSTEM_INFO: '/system-info',
} as const;
