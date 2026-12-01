/**
 * Checks that per-component Mantine styles in src/app/styles/mantine.css keep Mantine's own
 * order. Components built on others (Button on UnstyledButton, …) override base styles by
 * cascade order inside `@layer mantine`, so e.g. importing UnstyledButton after Button makes
 * every filled button transparent.
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const entry = new URL('../src/app/styles/mantine.css', import.meta.url);
const reference = readFileSync(require.resolve('@mantine/core/styles.layer.css'), 'utf8');

const imports = [...readFileSync(entry, 'utf8').matchAll(/@import\s+'([^']+)'/g)].map(
  ([, specifier]) => specifier,
);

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

const errors = [];
imports.reduce((previous, specifier) => {
  const position = positionOf(specifier);
  if (previous && position < previous.position) {
    errors.push(`${specifier} must be imported before ${previous.specifier}`);
  }
  return { specifier, position };
}, null);

if (errors.length > 0) {
  console.error(`Mantine styles are out of order in ${entry.pathname}:\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log(`Mantine styles order OK (${imports.length} imports)`);
