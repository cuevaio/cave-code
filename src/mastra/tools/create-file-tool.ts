import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const createFileTool = createTool({
  id: 'create-file',
  description: 'Create a file with the provided contents at a given path',
  inputSchema: z.object({
    absolutePath: z.string(),
    contents: z.string(),
  }),
  execute: async ({ absolutePath, contents }) => {
    console.log(`Called tool create-file with args absolutePath=${absolutePath}`)

    await Bun.write(absolutePath, contents)
  },
})
