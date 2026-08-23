import { copyFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envPath = join(root, '.env');
const examplePath = join(root, '.env.example');

if (!existsSync(envPath)) {
  copyFileSync(examplePath, envPath);
  console.log('Created .env from .env.example');
} else {
  console.log('.env already exists');
}

console.log('\nNext steps:');
console.log('1. Install PostgreSQL (Docker Desktop or native PostgreSQL for Windows)');
console.log('2. npm run db:migrate');
console.log('3. npm start');
