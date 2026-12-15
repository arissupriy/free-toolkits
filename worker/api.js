// Entry Worker GAM-3: HANYA default export (workerd menolak
// named export yang bukan handler). Logika di api-core.js.
import handler from './api-core.js';

export default handler;
