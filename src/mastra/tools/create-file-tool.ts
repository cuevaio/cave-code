import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const createFileTool = createTool({
  id: 'create-file',
  description: 'Create a file with the provided contents at a given path',
  inputSchema: z.object({
    absolutePath: z.string(),
    contents: z.string(),
  }),
  outputSchema: z.object({
    path: z.string(),
    bytesWritten: z.number(),
  }),
  execute: async ({ absolutePath, contents }) => {
    console.log(`Called tool create-file with args absolutePath=${absolutePath}`)

    const bytesWritten = await Bun.write(absolutePath, contents)

    return {
      path: absolutePath,
      bytesWritten,
    }
  },
})
