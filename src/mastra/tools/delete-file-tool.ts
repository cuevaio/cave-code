import { unlink } from 'node:fs/promises'
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const deleteFileTool = createTool({
  id: 'delete-file',
  description: 'Delete a file at a given absolute path',
  inputSchema: z.object({
    absolutePath: z.string(),
  }),
  outputSchema: z.object({
    path: z.string(),
    deleted: z.boolean(),
  }),
  requireApproval: true,
  execute: async ({ absolutePath }) => {
    console.log(`Called tool delete-file with args absolutePath=${absolutePath}`)

    await unlink(absolutePath)

    return {
      path: absolutePath,
      deleted: true,
    }
  },
})
