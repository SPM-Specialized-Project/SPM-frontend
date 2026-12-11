// Necessary corroboration for nontermination, not a proof that an algorithm is
// wrong. Unsupported syntax stays insufficient until a runner trace supports it.
export function supportsNontermination(source, execution) {
  const trace = (execution?.results ?? []).filter((result) => result.status === 'RUNTIME_ERROR')
    .map((result) => result.stderr ?? '').join('\n');
  if (/RecursionError:|maximum call stack size exceeded|stack-overflow/i.test(trace)) return true;

  // Preserve line positions while excluding comments and string contents from
  // the call graph. A comment or printed "factorial(...)" is not a call.
  const code = String(source).replace(
    /"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*/g,
    (value) => value.replace(/[^\n]/g, ' '),
  );
  if (/\bwhile\s*(?:\(\s*(?:true|1)\s*\)|(?:True|1)\s*:)|\bfor\s*\(\s*;\s*;\s*\)/.test(code)) return true;

  const functions = new Map();
  const pythonDefinitions = /^([ \t]*)def\s+([A-Za-z_]\w*)\s*\([^\n]*?\)\s*(?:->[^:\n]+)?:(.*)$/gm;
  for (const match of code.matchAll(pythonDefinitions)) {
    const indent = match[1].replace(/\n/g, '').length;
    const body = [match[3]];
    for (const line of code.slice(match.index + match[0].length).split('\n')) {
      if (line.trim() && line.search(/\S/) <= indent) break;
      body.push(line);
    }
    functions.set(match[2], body.join('\n'));
  }
  const cppDefinitions = /\b([A-Za-z_]\w*)\s*\([^;{}]*\)\s*(?:const\s*)?\{/g;
  for (const match of code.matchAll(cppDefinitions)) {
    if (['if', 'while', 'for', 'switch', 'catch'].includes(match[1])) continue;
    let depth = 1;
    let end = match.index + match[0].length;
    const start = end;
    while (end < code.length && depth) {
      if (code[end] === '{') depth += 1;
      if (code[end] === '}') depth -= 1;
      end += 1;
    }
    if (!depth) functions.set(match[1], code.slice(start, end - 1));
  }
  const calls = new Map([...functions].map(([name, body]) => [name,
    [...body.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)].map((match) => match[1]).filter((callee) => functions.has(callee)),
  ]));
  const reaches = (name, target, visited = new Set()) => {
    if (visited.has(name)) return false;
    visited.add(name);
    return (calls.get(name) ?? []).some((callee) => callee === target || reaches(callee, target, visited));
  };
  return [...functions.keys()].some((name) => reaches(name, name));
}
