import { STORAGE_KEYS } from '../constants/storage';

// crypto.randomUUID is unavailable when the app is opened over plain HTTP in a local network
export function createId(prefix: string): string {
	return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

// sessionStorage survives a page reload but not closing the tab
export function getClientId(): string {
	const saved = sessionStorage.getItem(STORAGE_KEYS.CLIENT_ID);
	if (saved) return saved;

	const clientId = createId('client');
	sessionStorage.setItem(STORAGE_KEYS.CLIENT_ID, clientId);
	return clientId;
}
