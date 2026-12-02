import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
export const storageRoot = path.resolve(process.env.STORAGE_DIR || projectRoot);
export const databasePath = (name) => path.join(storageRoot, 'database', name);
export const whatsappAuthPath = path.join(storageRoot, 'auth', 'whatsapp');
