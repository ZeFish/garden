// `astro:actions` only exists inside an Astro build; the panel imports it dynamically and tolerates absence.
export const actions = { updatePreferences: async () => ({}) };
