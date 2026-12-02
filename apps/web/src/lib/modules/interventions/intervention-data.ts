import { apiFetch } from '#lib/api.js';

export interface InterventionNote {
	id: number;
	event_time: string;
	place: string;
	note_type: string;
	description: string;
	actions_taken: string;
	summoned_medical: boolean;
	summoned_police: boolean;
	summoned_organization: boolean;
	confidential: boolean;
	additional_notes: string;
	badge_ids: string[];
}

export type InterventionInput = Omit<InterventionNote, 'id'>;

async function responseError(response: Response, fallback: string): Promise<Error> {
	const result: unknown = await response.json();
	if (
		result !== null &&
		typeof result === 'object' &&
		'error' in result &&
		typeof result.error === 'string'
	) {
		return new Error(result.error);
	}
	return new Error(fallback);
}

export async function loadInterventionNotes(): Promise<InterventionNote[]> {
	const response = await apiFetch('/interventions');
	if (!response.ok) throw await responseError(response, 'Unable to load intervention notes.');
	return response.json();
}

export async function saveInterventionNote(
	input: InterventionInput,
	id?: number
): Promise<InterventionNote> {
	const response = await apiFetch(id ? `/interventions/${id}` : '/interventions', {
		method: id ? 'PUT' : 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(input)
	});
	if (!response.ok) throw await responseError(response, 'Unable to save intervention note.');
	return response.json();
}

export async function deleteInterventionNote(id: number): Promise<void> {
	const response = await apiFetch(`/interventions/${id}`, { method: 'DELETE' });
	if (!response.ok) throw await responseError(response, 'Unable to delete intervention note.');
}
