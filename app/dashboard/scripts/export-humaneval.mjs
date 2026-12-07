import fs from 'node:fs';
import path from 'node:path';

const finite = value => typeof value === 'number' && Number.isFinite(value) ? value : null;
const positive = value => finite(value) !== null && value >= 0 ? value : null;
const boolean = value => typeof value === 'boolean' ? value : null;
const kinds = { read_file: 'read', write_file: 'write', run_command: 'command' };

export function readHumanEvents(directory) {
  const file = path.join(directory, 'tool_events.json');
  const byRun = new Map();
  if (!fs.existsSync(file)) return byRun;
  for (const event of JSON.parse(fs.readFileSync(file, 'utf8'))) {
    if (event.phase !== 'initial') continue;
    if (!byRun.has(event.run_id)) byRun.set(event.run_id, []);
    byRun.get(event.run_id).push(event);
  }
  return byRun;
}

function safeSummary(kind, audit) {
  if (!audit) return { operation: '操作摘要未记录', feedback: '反馈摘要未记录' };
  let args = audit.arguments;
  if (typeof args === 'string') { try { args = JSON.parse(args); } catch { args = {}; } }
  const result = audit.result && typeof audit.result === 'object' ? audit.result : {};
  let operation = kind === 'read' ? '读取文件（路径与正文不公开）'
    : kind === 'write' ? '写入文件（路径与内容不公开）' : '其他工具操作（参数不公开）';
  if (kind === 'command') {
    const command = typeof args?.command === 'string' ? args.command : '';
    operation = /\b(pytest|unittest|doctest)\b/.test(command) ? '执行包含测试框架标记的命令'
      : /\bassert\b/.test(command) ? '执行包含断言检查的命令'
        : /^\s*(ls|find|pwd|dir|Get-ChildItem)\b/.test(command) ? '检查工作目录或文件清单'
          : /\bpython[\d.]*\b/.test(command) ? '执行 Python 命令' : '执行命令（参数不公开）';
  }
  let feedback = '详细反馈未公开';
  if (kind === 'write' && typeof result.changed === 'boolean') feedback = result.changed ? '文件内容发生变化' : '写入未改变文件内容';
  if (kind === 'read' && typeof result.content === 'string') feedback = '返回文件内容（正文不公开）';
  if (kind === 'command') {
    const text = [result.stderr, result.stdout].filter(x => typeof x === 'string').join('\n');
    const markers = ['AssertionError', 'SyntaxError', 'ModuleNotFoundError', 'TimeoutError', 'NameError', 'TypeError', 'ValueError'].filter(name => text.includes(name));
    feedback = markers.length ? `反馈包含 ${markers.join('、')} 标记` : '命令反馈已归档，正文不公开';
  }
  return { operation, feedback };
}

export function humanTrace(row, events, dataRoot) {
  const ordered = [...(events ?? [])].sort((a, b) => a.event_index - b.event_index);
  const root = path.resolve(dataRoot, '..', '..');
  const rawRoot = path.join(root, 'data', 'raw');
  let audit = null;
  if (typeof row.artifact_dir === 'string') {
    const folder = path.resolve(root, row.artifact_dir);
    if (folder.startsWith(rawRoot + path.sep)) {
      const file = path.join(folder, 'tool_audit.jsonl');
      if (fs.existsSync(file)) audit = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean).map(line => JSON.parse(line));
    }
  }
  if (audit && (audit.length !== ordered.length || ordered.some((e, i) => e.tool_name !== audit[i].tool_name || e.is_error !== audit[i].is_error))) {
    throw new Error(`HumanEval tool audit mismatch: ${row.run_id}`);
  }
  const hasPublishedAudit = ordered.length > 0 && ordered.every(event =>
    typeof event.audit_summary?.operation === 'string' && typeof event.audit_summary?.feedback === 'string');
  const start = Date.parse(row.start_time);
  const trace = ordered.map((e, i) => {
    const at = (Date.parse(e.timestamp) - start) / 1000;
    const kind = kinds[e.tool_name] ?? 'other';
    return {
      order: e.event_index,
      kind,
      error: boolean(e.is_error),
      at: Number.isFinite(at) && at >= 0 ? Math.round(at * 1000) / 1000 : null,
      seconds: positive(e.duration_seconds),
      exitCode: finite(e.exit_code),
      timedOut: boolean(e.timed_out),
      ...(hasPublishedAudit && !audit
        ? { operation: e.audit_summary.operation, feedback: e.audit_summary.feedback }
        : safeSummary(kind, audit?.[i])),
    };
  });
  const count = positive(row.tool_call_count);
  const complete = count !== null && trace.length === count && trace.every((e, i) => e.order === i + 1);
  const timeValid = complete && trace.length > 0 && trace.every((e, i) => e.at !== null && e.seconds !== null
    && (i === 0 || e.at >= trace[i - 1].at) && (positive(row.duration_seconds) === null || e.at + e.seconds <= row.duration_seconds + 3));
  return { toolCalls: count, toolTrace: trace, toolTraceComplete: complete, toolTimeValid: timeValid, toolAuditVerified: audit !== null || (complete && hasPublishedAudit) };
}
