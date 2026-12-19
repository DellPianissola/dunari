// `npm audit -w` reports every finding of the shared lock, mobile's included, so a package
// only the app ships would fail the web step. Each advisory is weighed by whether `npm ls`
// reaches its package from the named workspaces' production dependencies.
import { appendFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const LEVELS = ['info', 'low', 'moderate', 'high', 'critical'];

function option(name, fallback) {
  const arg = process.argv.find((candidate) =>
    candidate.startsWith(`--${name}=`),
  );
  return arg ? arg.slice(name.length + 3) : fallback;
}

const failAt = option('fail', 'high');
const warnAt = option('warn', 'high');
const workspaces = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));

if (
  !LEVELS.includes(failAt) ||
  !LEVELS.includes(warnAt) ||
  workspaces.length === 0
) {
  console.error(
    'uso: node audit-workspaces.mjs --fail=high --warn=high <workspace> [<workspace>…]',
  );
  process.exit(2);
}

const workspaceFlags = workspaces.flatMap((name) => ['-w', name]);

function npmJson(npmArgs) {
  const result = spawnSync('npm', npmArgs, {
    encoding: 'utf8',
    shell: process.platform === 'win32',
    maxBuffer: 64 * 1024 * 1024,
  });
  try {
    return JSON.parse(result.stdout);
  } catch {
    console.error(`npm ${npmArgs.join(' ')} não devolveu JSON:`, result.stderr);
    process.exit(2);
  }
}

function reaches(tree, name) {
  return Object.entries(tree.dependencies ?? {}).some(
    ([dependency, node]) => dependency === name || reaches(node, name),
  );
}

function atLeast(severity, level) {
  return LEVELS.indexOf(severity) >= LEVELS.indexOf(level);
}

const audit = npmJson(['audit', '--omit=dev', '--json', ...workspaceFlags]);

const advisories = Object.values(audit.vulnerabilities ?? {}).flatMap(
  (finding) =>
    finding.via
      .filter((via) => typeof via === 'object' && atLeast(via.severity, warnAt))
      .map((via) => ({
        name: finding.name,
        severity: via.severity,
        title: via.title,
        url: via.url,
      })),
);

const reachable = new Map();
function isReachable(name) {
  if (!reachable.has(name)) {
    const tree = npmJson([
      'ls',
      name,
      '--omit=dev',
      '--all',
      '--json',
      ...workspaceFlags,
    ]);
    reachable.set(name, reaches(tree, name));
  }
  return reachable.get(name);
}

const danger = [];
const warning = [];
for (const advisory of advisories) {
  const inProduction = isReachable(advisory.name);
  if (inProduction && atLeast(advisory.severity, failAt)) {
    danger.push(advisory);
  } else {
    warning.push({ ...advisory, inProduction });
  }
}

const scope = workspaces.join(', ');
const onCi = process.env.GITHUB_ACTIONS === 'true';
const summary = [];

for (const advisory of danger) {
  const text = `${advisory.name} (${advisory.severity}) em produção: ${advisory.title} ${advisory.url}`;
  console.error(text);
  if (onCi)
    console.log(`::error title=Dependência vulnerável em ${scope}::${text}`);
  summary.push(
    `- 🔴 **${advisory.name}** (${advisory.severity}): ${advisory.title} — ${advisory.url}`,
  );
}

for (const advisory of warning) {
  const where = advisory.inProduction
    ? `em produção, abaixo do corte de ${failAt}`
    : `fora das dependências de produção de ${scope}`;
  const text = `${advisory.name} (${advisory.severity}), ${where}: ${advisory.title} ${advisory.url}`;
  console.log(text);
  if (onCi)
    console.log(
      `::warning title=Dependência vulnerável, sem bloquear::${text}`,
    );
  summary.push(
    `- 🟡 **${advisory.name}** (${advisory.severity}), ${where}: ${advisory.title} — ${advisory.url}`,
  );
}

if (onCi && process.env.GITHUB_STEP_SUMMARY) {
  const heading = danger.length
    ? `🔴 Dependências de ${scope}: vulnerabilidade que bloqueia`
    : warning.length
      ? `🟡 Dependências de ${scope}: avisos, sem bloquear`
      : `✅ Dependências de ${scope}: nada a apontar`;
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `### ${heading}\n\n${summary.join('\n')}\n\n`,
  );
}

if (danger.length > 0) process.exit(1);
if (warning.length === 0) console.log(`Nada a apontar em ${scope}.`);
