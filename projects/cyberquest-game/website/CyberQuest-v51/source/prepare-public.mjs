import { copyFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { constants } from 'node:fs';

const files = (await readFile(new URL('./public-files.txt', import.meta.url), 'utf8'))
 .split(/\r?\n/).filter(Boolean);
let copied = 0;
for (const file of files) {
 const input = new URL('../dist/client/' + file, import.meta.url);
 const output = fileURLToPath(new URL('./public/' + file, import.meta.url));
 await mkdir(dirname(output), {recursive: true});
 try {
  await copyFile(input, output, constants.COPYFILE_EXCL);
  copied++;
 } catch (error) {
  if (error.code !== 'EEXIST') throw error;
 }
}
console.log(`${copied} public files copied. Existing files were kept.`);
