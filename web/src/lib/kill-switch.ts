import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin } from './supabase-admin';

export interface KilledQuestionRecord {
  questionId: string;
  reason: string;
  killedAt: string;
}

interface KillCacheState {
  ids: Set<string>;
  expiresAt: number;
}

const CACHE_TTL_MS = 15_000; // <= 30s per V1.5 SLA

const globalForKillSwitch = globalThis as unknown as {
  __quzKillCache?: KillCacheState;
  __quzMemoryKills?: Map<string, KilledQuestionRecord>;
};

function getMemoryKills(): Map<string, KilledQuestionRecord> {
  if (!globalForKillSwitch.__quzMemoryKills) {
    globalForKillSwitch.__quzMemoryKills = new Map();
  }
  return globalForKillSwitch.__quzMemoryKills;
}

function resolveKillFilePath(): string {
  const candidates = [
    path.resolve(process.cwd(), '..', 'database', '_killed_questions.json'),
    path.resolve(process.cwd(), 'database', '_killed_questions.json'),
  ];
  for (const file of candidates) {
    if (fs.existsSync(path.dirname(file))) return file;
  }
  return candidates[0];
}

function readLocalKilledIds(): Set<string> {
  const ids = new Set<string>();
  for (const id of getMemoryKills().keys()) {
    ids.add(id);
  }

  const filePath = resolveKillFilePath();
  if (fs.existsSync(filePath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const list: KilledQuestionRecord[] = Array.isArray(parsed) ? parsed : parsed.killed || [];
      for (const item of list) {
        if (item?.questionId) ids.add(String(item.questionId));
      }
    } catch {
      // Fail-safe: ignore malformed local file, keep memory kills active
    }
  }
  return ids;
}

export function getKilledQuestionIdsSync(): Set<string> {
  const now = Date.now();
  const cached = globalForKillSwitch.__quzKillCache;
  if (cached && cached.expiresAt > now) {
    return cached.ids;
  }
  const ids = readLocalKilledIds();
  globalForKillSwitch.__quzKillCache = { ids, expiresAt: now + CACHE_TTL_MS };
  return ids;
}

export async function activateKillSwitch(params: {
  questionId: string;
  examId?: string;
  reason: string;
}): Promise<KilledQuestionRecord> {
  const cleanId = params.questionId.trim();
  const record: KilledQuestionRecord = {
    questionId: cleanId,
    reason: params.reason.trim() || 'Emergency regulatory review freeze',
    killedAt: new Date().toISOString(),
  };

  // 1. Immediate in-memory activation
  getMemoryKills().set(cleanId, record);

  // 2. Persist to local _killed_questions.json when writable (local dev / self-hosted)
  try {
    const filePath = resolveKillFilePath();
    let existing: KilledQuestionRecord[] = [];
    if (fs.existsSync(filePath)) {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      existing = Array.isArray(raw) ? raw : raw.killed || [];
    }
    const filtered = existing.filter(x => x.questionId !== cleanId);
    filtered.push(record);
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(filtered, null, 2), 'utf8');
  } catch {
    // Serverless read-only FS ignores local write; Supabase + memory handle runtime
  }

  // 3. Persist to Supabase `questions.is_killed = true` + `admin_audit_logs` when configured
  const admin = getSupabaseAdmin();
  if (admin) {
    const fullDbId = cleanId.includes(':')
      ? cleanId
      : params.examId
        ? `${params.examId}:${cleanId}`
        : cleanId;

    await admin
      .from('questions')
      .update({
        is_killed: true,
        killed_reason: record.reason,
        killed_at: record.killedAt,
      })
      .in('id', [cleanId, fullDbId]);

    await admin.from('admin_audit_logs').insert({
      action: 'KILL_QUESTION',
      target_id: fullDbId,
      reason: record.reason,
      metadata: { rawQuestionId: cleanId, killedAt: record.killedAt },
    });
  }

  // Bust TTL cache immediately
  const refreshed = readLocalKilledIds();
  refreshed.add(cleanId);
  if (cleanId.includes(':')) {
    refreshed.add(cleanId.split(':')[1]);
  }
  globalForKillSwitch.__quzKillCache = { ids: refreshed, expiresAt: Date.now() + CACHE_TTL_MS };

  return record;
}

export function clearKillSwitchForTests(): void {
  getMemoryKills().clear();
  globalForKillSwitch.__quzKillCache = undefined;
}
