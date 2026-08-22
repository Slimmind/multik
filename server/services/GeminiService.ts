import config from '../config.ts';

class GeminiService {
	async correctText(text: string): Promise<string> {
		const { apiKey, model, baseUrl } = config.gemini;
		if (!apiKey) throw new Error('Gemini API key not configured');

		const url = `${baseUrl}/${model}:generateContent?key=${apiKey}`;
		const response = await fetch(url, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				contents: [
					{
						parts: [
							{
								text: `Исправь орфографические ошибки и ошибки пунктуации в следующем тексте. Верни только исправленный текст без каких-либо пояснений:\n\n${text}`,
							},
						],
					},
				],
			}),
		});

		if (!response.ok) {
			const errorData = await response.text();
			console.error('Gemini API error:', errorData);
			throw new Error('Gemini API error');
		}

		interface GeminiResponse {
			candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
		}
		const data = (await response.json()) as GeminiResponse;
		return data.candidates?.[0]?.content?.parts?.[0]?.text || text;
	}
}

export default new GeminiService();
