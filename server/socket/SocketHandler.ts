import type { Server } from 'socket.io';
import type { ServerEvents } from '../../src/types.ts';
import jobService from '../services/JobService.ts';

class SocketHandler {
	private io: Server | null = null;

	init(io: Server): void {
		this.io = io;
		io.on('connection', (socket) => {
			const clientId = socket.handshake.query.clientId;
			if (typeof clientId !== 'string') return;

			// A room rather than a single socket: a duplicated tab has the same clientId
			socket.join(clientId);
			const jobs: ServerEvents['jobs'] = jobService.getClientJobs(clientId);
			socket.emit('jobs', jobs);
			console.log(`Client connected: ${clientId} -> ${socket.id}`);

			socket.on('disconnect', (reason) => console.log(`Client disconnected: ${clientId} (${reason})`));
		});
	}

	emitToClient<E extends keyof ServerEvents>(clientId: string, event: E, data: ServerEvents[E]): void {
		this.io?.to(clientId).emit(event, data);
	}
}

export default new SocketHandler();
