import { apiFetch } from '#lib/api.js';

export interface ModuleAvailability {
	disabledModules: string[];
}

export async function loadModuleAvailability(): Promise<ModuleAvailability> {
	const response = await apiFetch('/modules');
	if (!response.ok) {
		throw new Error('Unable to load module availability.');
	}

	const result: unknown = await response.json();
	if (
		result === null ||
		typeof result !== 'object' ||
		Array.isArray(result) ||
		!('disabledModules' in result) ||
		!Array.isArray(result.disabledModules) ||
		!result.disabledModules.every((moduleId) => typeof moduleId === 'string')
	) {
		throw new Error('Invalid module availability response.');
	}

	return { disabledModules: result.disabledModules };
}
