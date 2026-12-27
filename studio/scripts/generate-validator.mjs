import Ajv2020 from 'ajv/dist/2020.js';
import standaloneCode from 'ajv/dist/standalone/index.js';
import { readFileSync, writeFileSync } from 'node:fs';

// Compile the repository's *single* report-v2.schema.json before shipping. Runtime
// validation uses no eval/new Function, so production CSP can prohibit unsafe-eval.
const schema = JSON.parse(readFileSync('../docs/report-v2.schema.json', 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: true, code: { source: true, esm: true, lines: true } });
const compiled = ajv.compile(schema);
const generated = `// GENERATED from docs/report-v2.schema.json. Run npm run generate:validator to refresh.\n${standaloneCode(ajv, compiled).trimEnd()}\n`;
const file = 'src/core/generated/report-v2-validator.mjs';
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8') !== generated) {
    console.error('Report validator is stale. Run: cd studio && npm run generate:validator');
    process.exitCode = 1;
  } else console.log('Generated report v2 validator matches the authoritative schema.');
} else { writeFileSync(file, generated); console.log(`Generated ${file}`); }
