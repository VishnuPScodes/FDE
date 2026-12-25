/** The live API. The setting wins; without it the live site must still find its API, or progress sync, export and admin stop working. */
const setting = import.meta.env.VITE_API_URL?.trim() ?? '';
export const API_URL: string = (setting !== '' ? setting : import.meta.env.PROD ? 'https://fde-be.vercel.app' : '').replace(/\/+$/, '');
