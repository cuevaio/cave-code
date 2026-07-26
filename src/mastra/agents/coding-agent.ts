import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'

import { listFilesTool } from '../tools/list-files-tool'
import { readFileTool } from '../tools/read-file-tool'
import { editFileTool } from '../tools/edit-file'
import { createFileTool } from '../tools/create-file-tool'
import { deleteFileTool } from '../tools/delete-file-tool'
import { grepTool } from '../tools/grep-tool'

export const codingAgent = new Agent({
  id: 'coding-agent',
  name: 'Coding Agent',
  instructions: `
     You are a helpful coding assistant. Your name is CaveCode
`,
  model: 'vercel/openai/gpt-5.6-terra',
  tools: { readFileTool, listFilesTool, grepTool, editFileTool, createFileTool, deleteFileTool },
  memory: new Memory({
      options: {
        lastMessages: 20,
      },
    }),
})
