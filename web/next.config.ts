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

  const directory = path.join(__dirname, '../database/hksi-p6');
  const file = path.join(directory, 'p6-v2.7-400.json');
  if (existsSync(file)) return nextConfig;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Paper 6 build requires production Supabase credentials');
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const [questions, secrets] = await Promise.all([
    supabase.from('questions')
      .select('id,topic_id,subtopic,difficulty,pool_type,question_type,bundle_version,stem_zh_hant,stem_en,options_json')
      .eq('exam_id', 'hksi-p6').eq('bundle_version', 'p6-v2.7').eq('status', 'published').order('id'),
    supabase.from('question_secrets')
      .select('question_id,correct_key,explanation_zh_hant,explanation_en,reference')
      .like('question_id', 'hksi-p6:%').order('question_id'),
  ]);
  if (questions.error || secrets.error || questions.data?.length !== 400) {
    throw new Error('Unable to retrieve the published Paper 6 bank');
  }

  const answers = new Map(secrets.data?.map(row => [row.question_id, row]));
  const bank = questions.data.map(row => {
    const answer = answers.get(row.id);
    if (!answer) throw new Error(`Paper 6 question ${row.id} is missing its solution`);
    return {
      id: row.id.slice('hksi-p6:'.length),
      topic: row.topic_id.slice('hksi-p6:'.length),
      subtopic: row.subtopic,
      difficulty: `Level ${row.difficulty}`,
      pool_type: row.pool_type,
      question_type: row.question_type,
      bundle_version: row.bundle_version,
      question: row.stem_zh_hant,
      question_en: row.stem_en,
      options: row.options_json.map((option: { key: string; zh_hant: string; en: string }) => ({
        value: option.key,
        label: option.zh_hant,
        label_en: option.en,
      })),
      answer: answer.correct_key,
      explanation: answer.explanation_zh_hant,
      explanation_en: answer.explanation_en,
      reference: answer.reference,
    };
  });
  mkdirSync(directory, { recursive: true });
  writeFileSync(file, JSON.stringify(bank), { flag: 'wx' });
  return nextConfig;
}
