import { execFileSync } from 'child_process'
import type { GlobalSetupContext } from 'vitest/node'

declare module 'vitest' {
  export interface ProvidedContext {
    supabaseUrl: string
    supabaseAnonKey: string
    supabaseServiceKey: string
  }
}

function parseEnvOutput(output: string): Record<string, string> {
  const result: Record<string, string> = {}
  for (const line of output.split('\n')) {
    const match = line.match(/^([A-Z_]+)="?(.+?)"?\s*$/)
    if (match) {
      result[match[1]] = match[2]
    }
  }
  return result
}

export default async function setup({ provide }: GlobalSetupContext) {
  let output: string

  try {
    output = execFileSync('npx', ['supabase', 'status', '-o', 'env'], {
      encoding: 'utf-8',
      cwd: process.cwd(),
      stdio: ['pipe', 'pipe', 'pipe'],
    })
  } catch {
    throw new Error(
      'Supabase is not running. Start it with: supabase start'
    )
  }

  const env = parseEnvOutput(output)
  const url = env['API_URL']
  const anonKey = env['ANON_KEY']
  const serviceKey = env['SERVICE_ROLE_KEY']

  if (!url || !anonKey || !serviceKey) {
    throw new Error(
      `Could not parse Supabase status. Keys found: ${Object.keys(env).join(', ')}`
    )
  }

  provide('supabaseUrl', url)
  provide('supabaseAnonKey', anonKey)
  provide('supabaseServiceKey', serviceKey)
}
