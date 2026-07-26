import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const readFileTool = createTool({
  id: 'read-file',
  description: 'Read a file',
  inputSchema: z.object({
    absolutePath: z.string()
  }),
  outputSchema: z.object({
    contents: z.string(),
  }),
  execute: async ({ absolutePath }) => {
    console.log(`Called tool read-file with args absolutePath=${absolutePath}`)

    const file = Bun.file(absolutePath);
    const text = await file.text();

    return {
      contents: text
    }
  },
})
