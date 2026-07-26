import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const grepTool = createTool({
  id: 'grep',
  description: 'Recursively search file contents for a regular expression',
  inputSchema: z.object({
    pattern: z.string().min(1),
    path: z.string(),
    maxResults: z.number().int().min(1).max(500).default(100),
  }),
  outputSchema: z.object({
    matches: z.string().array(),
    truncated: z.boolean(),
  }),
  execute: async ({ pattern, path, maxResults }) => {
    console.log(`Called tool grep with args pattern=${pattern} path=${path}`)

    const process = Bun.spawn(
      [
        'grep',
        '-RInE',
        '--exclude-dir=.git',
        '--exclude-dir=node_modules',
        '--',
        pattern,
        path,
      ],
      { stdout: 'pipe', stderr: 'pipe' },
    )

    const [stdout, stderr, exitCode] = await Promise.all([
      new Response(process.stdout).text(),
      new Response(process.stderr).text(),
      process.exited,
    ])

    if (exitCode > 1) {
      throw new Error(stderr.trim() || `grep exited with code ${exitCode}`)
    }

    const matches = stdout.trim() ? stdout.trimEnd().split('\n') : []

    return {
      matches: matches.slice(0, maxResults),
      truncated: matches.length > maxResults,
    }
  },
})
