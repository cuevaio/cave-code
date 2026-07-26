import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { readdir } from "node:fs/promises";

export const listFilesTool = createTool({
  id: 'list-files',
  description: 'List files in a given folder',
  inputSchema: z.object({
    path: z.string(),
  }),
  outputSchema: z.object({
    files: z.string().array(),
  }),
  execute: async ({ path }) => {
    console.log(`Called tool list-files with args path=${path}`)

    const files = await readdir(path);

    return {
      files: files
    }
  },
})
