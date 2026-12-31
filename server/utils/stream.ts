export async function* readLines(stream: ReadableStream<Uint8Array>): AsyncGenerator<string> {
	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;

		buffer += decoder.decode(value, { stream: true });
		// ffmpeg separates progress updates with a bare \r
		const lines = buffer.split(/[\r\n]+/);
		buffer = lines.pop() ?? '';

		for (const line of lines) {
			if (line.trim()) yield line.trim();
		}
	}

	if (buffer.trim()) yield buffer.trim();
}
