// Copia a interface e os dados públicos para www/ (usado pelo Capacitor no APK).
import { cp, mkdir, rm } from 'node:fs/promises';

await rm('www', { recursive: true, force: true });
await mkdir('www', { recursive: true });
for (const arquivo of ['index.html', 'style.css', 'app.js', 'manifest.json']) {
  await cp(arquivo, `www/${arquivo}`);
}
for (const pasta of ['lib', 'assets', 'data']) {
  await cp(pasta, `www/${pasta}`, { recursive: true });
}
console.log('www/ pronto');
