/**
 * Checks that per-component Mantine styles in src/app/styles/mantine.css keep Mantine's own
 * order, and that extension packages (e.g. @mantine/notifications) come after the core styles. Components built on others (Button on UnstyledButton, …) override base styles by
 * cascade order inside `@layer mantine`, so e.g. importing UnstyledButton after Button makes
 * every filled button transparent.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const entry = new URL('../src/app/styles/mantine.css', import.meta.url);
const reference = readFileSync(require.resolve('@mantine/core/styles.layer.css'), 'utf8');

const IMPORT = /@import\s+'([^']+)'/;
const source = readFileSync(entry, 'utf8');
const imports = [...source.matchAll(new RegExp(IMPORT, 'g'))].map(([, specifier]) => specifier);

/** Position of a component's styles inside Mantine's full stylesheet. */
const positionOf = (specifier) => {
  const css = readFileSync(require.resolve(specifier), 'utf8');
  const marker =
    /\.m_[0-9a-f]+/.exec(css)?.[0] ??
    css
      .replace(/^@layer mantine\s*\{/, '')
      .trim()
      .slice(0, 80);
  const position = reference.indexOf(marker);
  if (position === -1) {
    throw new Error(`Cannot locate ${specifier} in @mantine/core/styles.layer.css`);
  }
  return position;
};

const isCore = (specifier) => specifier.startsWith('@mantine/core/');

// `--fix`: rewrite the core imports in Mantine's order, keeping everything else in place.
if (process.argv.includes('--fix')) {
  const lines = source.split('\n');
  const coreLines = lines
    .map((line, index) => ({ index, specifier: IMPORT.exec(line)?.[1] }))
    .filter(({ specifier }) => specifier !== undefined && isCore(specifier));
  const sorted = coreLines
    .map(({ specifier }) => ({ specifier, position: positionOf(specifier) }))
    .sort((a, b) => a.position - b.position);
  coreLines.forEach(({ index }, order) => {
    lines[index] = `@import '${sorted[order].specifier}';`;
  });
  writeFileSync(entry, lines.join('\n'));
  console.log('Mantine core styles reordered.');
  process.exit(0);
}

const errors = [];

imports.filter(isCore).reduce((previous, specifier) => {
  const position = positionOf(specifier);
  if (previous && position < previous.position) {
    errors.push(`${specifier} must be imported before ${previous.specifier}`);
  }
  return { specifier, position };
}, null);

// Extension packages (notifications, …) build on core components, so they come after core.
const lastCore = imports.findLastIndex(isCore);
imports.forEach((specifier, index) => {
  if (!isCore(specifier) && index < lastCore) {
    errors.push(`${specifier} must be imported after all @mantine/core styles`);
  }
});

if (errors.length > 0) {
  console.error(
    `Mantine styles are out of order in ${entry.pathname} (fix: pnpm lint:styles --fix):\n  ${errors.join('\n  ')}`,
  );
  process.exit(1);
}
console.log(`Mantine styles order OK (${imports.length} imports)`);
