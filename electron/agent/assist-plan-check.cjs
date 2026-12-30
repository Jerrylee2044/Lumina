function normalizeCommandLine(line) {
  return String(line || '')
    .replace(/\t/g, ' ')
    .trim()
    .replace(/[ ]{2,}/g, ' ');
}

function normalizeCommandLines(input) {
  return String(input || '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map(normalizeCommandLine)
    .filter(Boolean);
}

function parsePlanSteps(planText) {
  const text = String(planText || '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  const rawSteps = [];
  let current = null;
  const finish = () => {
    if (current) {
      rawSteps.push(current);
      current = null;
    }
  };
  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');
    const trimmed = line.trim();
    const head = trimmed.match(/^步骤\s*(\d+)\s*[：:]\s*(.+)$/);
    if (head) {
      finish();
      current = { num: Number(head[1]), title: head[2].trim(), lines: [] };
      continue;
    }
    if (!current) continue;
    if (/^(阶段\s*\d+|附录\s*[A-Za-z0-9]+|[一二三四五六七八九十]+、)/.test(trimmed)) {
      finish();
      continue;
    }
    current.lines.push(line);
  }
  finish();
  return rawSteps
    .map((step) => {
      const expectedIdx = step.lines.findIndex((line) => /^预期结果\s*[：:]/.test(line.trim()));
      const commandRaw = expectedIdx >= 0 ? step.lines.slice(0, expectedIdx) : step.lines;
      const expectedText = expectedIdx >= 0 ? step.lines.slice(expectedIdx).join('\n').trim() : '';
      const commandLines = normalizeCommandLines(commandRaw.join('\n'));
      return {
        num: step.num,
        title: step.title,
        commandLines,
        command: commandLines.join('\n'),
        expected: expectedText,
      };
    })
    .filter((step) => step.commandLines.length > 0);
}

function isEnvSourceLine(line) {
  return /^source\s+\S*env\.sh\b/.test(String(line || '').trim());
}

function shortLine(line, max = 42) {
  const text = String(line || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function multisetMissing(expectedLines, actualLines) {
  const pool = new Map();
  for (const line of actualLines) pool.set(line, (pool.get(line) || 0) + 1);
  const missing = [];
  for (const line of expectedLines) {
    const count = pool.get(line) || 0;
    if (count > 0) pool.set(line, count - 1);
    else missing.push(line);
  }
  const remaining = new Map();
  for (const line of expectedLines) remaining.set(line, (remaining.get(line) || 0) + 1);
  const extra = [];
  for (const line of actualLines) {
    const count = remaining.get(line) || 0;
    if (count > 0) remaining.set(line, count - 1);
    else extra.push(line);
  }
  return { missing, extra };
}

function compareCommandToStep(actualLines, step) {
  const expectedLines = step.commandLines;
  if (expectedLines.length === actualLines.length && expectedLines.every((line, i) => line === actualLines[i])) {
    return {
      status: 'match',
      matchedStep: step.num,
      title: step.title,
      summary: `命令与方案第 ${step.num} 步一致`,
    };
  }
  const sortedExpected = [...expectedLines].sort();
  const sortedActual = [...actualLines].sort();
  if (
    sortedExpected.length === sortedActual.length &&
    sortedExpected.every((line, i) => line === sortedActual[i])
  ) {
    const firstDiff = expectedLines.findIndex((line, i) => actualLines[i] !== line);
    const expectedSourceIdx = expectedLines.findIndex(isEnvSourceLine);
    const actualSourceIdx = actualLines.findIndex(isEnvSourceLine);
    const parts = [];
    if (expectedSourceIdx >= 0 && actualSourceIdx >= 0 && expectedSourceIdx !== actualSourceIdx) {
      parts.push(`行顺序与方案不一致：方案第 ${expectedSourceIdx + 1} 行是 source env.sh，实际在第 ${actualSourceIdx + 1} 行`);
      const beforeSource = actualLines.slice(0, actualSourceIdx);
      if (beforeSource.some((line) => /\$CHG_|\$\{CHG_/.test(line))) {
        parts.push('source 之前已使用 $CHG_* 变量，可能导致变量未定义或路径错误');
      }
      if (beforeSource.some((line) => /set\s+-[a-zA-Z]*u/.test(line))) {
        parts.push('source 之前已开启 set -u');
      }
    } else {
      parts.push(
        `行顺序与方案不一致：方案第 ${firstDiff + 1} 行为「${shortLine(expectedLines[firstDiff])}」，实际为「${shortLine(actualLines[firstDiff])}」`
      );
    }
    return {
      status: 'mismatch',
      diffType: 'order',
      matchedStep: step.num,
      title: step.title,
      expectedSourceIdx,
      actualSourceIdx,
      summary: parts.join('；'),
    };
  }
  const { missing, extra } = multisetMissing(expectedLines, actualLines);
  const parts = [];
  if (missing.length) parts.push(`缺少方案命令「${shortLine(missing[0])}」${missing.length > 1 ? ` 等 ${missing.length} 行` : ''}`);
  if (extra.length) parts.push(`多出或修改命令「${shortLine(extra[0])}」${extra.length > 1 ? ` 等 ${extra.length} 行` : ''}`);
  return {
    status: 'mismatch',
    diffType: 'content',
    matchedStep: step.num,
    title: step.title,
    missing: missing.slice(0, 4),
    extra: extra.slice(0, 4),
    summary: parts.join('；') || '命令内容与方案不一致',
  };
}

function analyzePlanCommand(commandText, planSteps, { expectedStep = 0 } = {}) {
  const actualLines = normalizeCommandLines(commandText);
  if (!actualLines.length) return null;
  const steps = Array.isArray(planSteps) ? planSteps : [];
  if (!steps.length) return { status: 'unknown', summary: '未解析到方案步骤命令' };
  const freq = new Map();
  for (const step of steps) {
    for (const line of new Set(step.commandLines)) freq.set(line, (freq.get(line) || 0) + 1);
  }
  const actualSet = new Set(actualLines);
  let best = null;
  for (const step of steps) {
    const rare = [...new Set(step.commandLines)].filter((line) => {
      if (isEnvSourceLine(line)) return false;
      return (freq.get(line) || 0) <= 2;
    });
    if (!rare.length) continue;
    const matched = rare.filter((line) => actualSet.has(line)).length;
    const coverage = matched / rare.length;
    if (matched === 0) continue;
    const score = coverage + matched * 0.05;
    if (!best || score > best.score) best = { step, score, matched, rareCount: rare.length };
  }
  const thresholdOk =
    best &&
    (best.matched >= Math.min(2, best.rareCount) || (best.rareCount === 1 && best.matched === 1)) &&
    best.matched / best.rareCount >= 0.5;
  if (thresholdOk) {
    return compareCommandToStep(actualLines, best.step);
  }
  const fallbackStep = expectedStep ? steps.find((s) => s.num === Number(expectedStep)) : null;
  if (fallbackStep) {
    const fallbackRare = [...new Set(fallbackStep.commandLines)].filter((line) => {
      if (isEnvSourceLine(line)) return false;
      return (freq.get(line) || 0) <= 2;
    });
    const shared = actualLines.filter((line) => fallbackStep.commandLines.includes(line) && !isEnvSourceLine(line)).length;
    const shareRatio = fallbackStep.commandLines.length
      ? actualLines.filter((line) => fallbackStep.commandLines.includes(line)).length / Math.max(actualLines.length, fallbackStep.commandLines.length)
      : 0;
    if (fallbackRare.some((line) => actualSet.has(line)) || shared >= 1 || shareRatio >= 0.4) {
      const result = compareCommandToStep(actualLines, fallbackStep);
      return { ...result, diffType: result.diffType || 'content' };
    }
  }
  return {
    status: 'unknown',
    summary: '未在方案步骤中找到匹配命令',
  };
}

module.exports = {
  normalizeCommandLine,
  normalizeCommandLines,
  parsePlanSteps,
  compareCommandToStep,
  analyzePlanCommand,
};
