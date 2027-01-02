import { mockAdapter } from './mockAdapter.js';
import { realAdapter } from './realAdapter.js';

/**
 * Single switch controlled by client/.env:
 *   VITE_API_MODE=mock  (default offline demo mode)
 *   VITE_API_MODE=real  (connects to Express /api/v1)
 */
const mode = (import.meta.env.VITE_API_MODE || 'mock').toLowerCase();

export const API_MODE = mode === 'real' ? 'real' : 'mock';
export const api = API_MODE === 'real' ? realAdapter : mockAdapter;
