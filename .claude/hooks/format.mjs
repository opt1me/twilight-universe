// PostToolUse hook: formats the file Claude just wrote/edited with Prettier.
// Reads the hook payload on stdin, resolves the file path, formats in place.
// Uses Prettier's Node API rather than the CLI so it stays fast enough to run
// on every edit. Exits 0 no matter what -- a formatter must never block work.
import fs from 'node:fs';
import { format, getFileInfo, resolveConfig } from 'prettier';

const read = async () => {
  let raw = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) raw += chunk;
  return raw;
};

try {
  const payload = JSON.parse(await read());
  const file = payload.tool_response?.filePath || payload.tool_input?.file_path;
  if (!file || !fs.existsSync(file)) process.exit(0);

  const info = await getFileInfo(file, { ignorePath: '.prettierignore' });
  if (info.ignored || !info.inferredParser) process.exit(0);

  const source = fs.readFileSync(file, 'utf8');
  const options = await resolveConfig(file);
  const formatted = await format(source, { ...options, filepath: file });
  if (formatted !== source) fs.writeFileSync(file, formatted);
} catch {
  // Malformed payload, syntax error mid-edit, missing config -- all non-fatal.
}
process.exit(0);
