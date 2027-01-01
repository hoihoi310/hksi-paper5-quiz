import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname, '..'),
  outputFileTracingIncludes: {
    '/': ['../database/**/*'],
    '/exams/[examId]': ['../database/**/*'],
    '/api/**/*': ['../database/**/*'],
  },
};

export default async function config(phase: string) {
  if (phase !== PHASE_PRODUCTION_BUILD || process.env.VERCEL_ENV !== 'production') return nextConfig;

  await writePublishedBank('hksi-p6', 'p6-v2.7', 400);
  await writePublishedBank('hksi-p2', 'p2-v2.10', 420);
  return nextConfig;
}

async function writePublishedBank(examId: string, version: string, expectedCount: number) {
  const directory = path.join(__dirname, '../database', examId);
  const file = path.join(directory, `${version}-${expectedCount}.json`);
  if (existsSync(file)) return;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error(`${examId} build requires production Supabase credentials`);
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const [questions, secrets] = await Promise.all([
    supabase.from('questions')
      .select('id,topic_id,subtopic,difficulty,pool_type,question_type,bundle_version,stem_zh_hant,stem_en,options_json,statements_json')
      .eq('exam_id', examId).eq('bundle_version', version).eq('status', 'published').order('id'),
    supabase.from('question_secrets')
      .select('question_id,correct_key,explanation_zh_hant,explanation_en,reference,statement_truths_json')
      .like('question_id', `${examId}:%`).order('question_id'),
  ]);
  if (questions.error || secrets.error || questions.data?.length !== expectedCount) {
    throw new Error(`Unable to retrieve the published ${examId} bank`);
  }

  const answers = new Map(secrets.data?.map(row => [row.question_id, row]));
  const bank = questions.data.map(row => {
    const answer = answers.get(row.id);
    if (!answer) throw new Error(`Question ${row.id} is missing its solution`);
    const statements = row.question_type === 'complex_mcq' ? row.statements_json : null;
    const truths = answer.statement_truths_json;
    if (row.question_type === 'complex_mcq' && (
      !Array.isArray(statements) || statements.length !== 4 || !Array.isArray(truths) || truths.length !== 4 ||
      !statements.every(statement => truths.some(truth => truth.id === statement.id && typeof truth.is_true === 'boolean')) ||
      !row.options_json.every((option: { statement_combo?: string[] }) => Array.isArray(option.statement_combo))
    )) {
      throw new Error(`Question ${row.id} is missing combination data`);
    }
    return {
      id: row.id.slice(examId.length + 1),
      topic: row.topic_id.slice(examId.length + 1),
      subtopic: row.subtopic,
      difficulty: `Level ${row.difficulty}`,
      pool_type: row.pool_type,
      question_type: row.question_type,
      bundle_version: row.bundle_version,
      question: row.stem_zh_hant,
      question_en: row.stem_en,
      statements: statements?.map((statement: { id: string; zh_hant: string; en: string }) => ({
        ...statement,
        ...truths.find((truth: { id: string }) => truth.id === statement.id),
      })),
      options: row.options_json.map((option: { key: string; zh_hant: string; en: string; statement_combo?: string[] }) => ({
        value: option.key,
        label: option.zh_hant,
        label_en: option.en,
        statement_combo: option.statement_combo,
      })),
      answer: answer.correct_key,
      explanation: answer.explanation_zh_hant,
      explanation_en: answer.explanation_en,
      reference: answer.reference,
    };
  });
  mkdirSync(directory, { recursive: true });
  writeFileSync(file, JSON.stringify(bank), { flag: 'wx' });
}
