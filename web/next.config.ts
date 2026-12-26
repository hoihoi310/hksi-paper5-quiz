import path from 'node:path';
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  poweredByHeader: false,
  outputFileTracingRoot: path.join(__dirname, '..'),
  outputFileTracingIncludes: {
    '/': ['../database/**/*'],
    '/exams/[examId]': ['../database/**/*'],
    '/api/**/*': ['../database/**/*'],
  },
};

export default nextConfig;
