const groups = [
  ['AR-Caller', 'AR Caller', 'ARCaller'],
  ['Medical Coding'], ['Medical Billing'],
  ['.NET', 'dotnet'],
  ['AWS / DevOps', 'DevOps/AWS', 'AWS / DeveOps', 'AWS DevOps'],
  ['Automation Testing', 'Automation tester', 'Automation test engineer', 'Automation test eng', 'Automestion test eng'],
  ['Application Support', 'Appliction support'],
  ['Application Support Analyst'],
  ['Application / Production Support Engineer'],
  ['Backend Developer', 'Backend devloper'],
  ['Data Engineer', 'Data eng'],
  ['Cloud / Azure Engineer', 'Cloud/Azure eng.'],
];
const clean = value => String(value ?? '').trim().replace(/\s+/g, ' ');
const key = value => clean(value).toLowerCase().replace(/\s*([/-])\s*/g, '$1');
const aliases = new Map(groups.flatMap(([name, ...variants]) => [name, ...variants].map(value => [key(value), name])));

export function recoveryTechnology(value) {
  return aliases.get(key(value)) || clean(value);
}

export function recoveryCatalog(activeNames, candidateNames) {
  const names = new Map();
  for (const value of ['AR-Caller', 'Medical Coding', 'Medical Billing', ...activeNames, ...candidateNames]) {
    const name = recoveryTechnology(value);
    if (name && !names.has(key(name))) names.set(key(name), name);
  }
  return names;
}
export function catalogName(catalog, value) {
  const name = recoveryTechnology(value);
  return catalog.get(key(name)) || name;
}
