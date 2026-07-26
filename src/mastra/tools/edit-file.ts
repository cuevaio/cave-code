import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export const editFileTool = createTool({
  id: 'edit-file',
  description: 'Replace text in a file',
  inputSchema: z.object({
    absolutePath: z.string(),
    oldString: z.string(),
    newString: z.string()
  }),
  execute: async ({ absolutePath, oldString, newString }) => {
    console.log(`Called tool edit-file with args absolutePath=${absolutePath}`)

    const file = Bun.file(absolutePath);
    const oldText = await file.text();

    const newText = oldText.replace(oldString, newString)

    await Bun.write(absolutePath, newText);
  },
})
