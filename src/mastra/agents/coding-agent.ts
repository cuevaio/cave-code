import { Agent } from '@mastra/core/agent'
import { Memory } from '@mastra/memory'

import { listFilesTool } from '../tools/list-files-tool'
import { readFileTool } from '../tools/read-file-tool'
import { editFileTool } from '../tools/edit-file'
import { createFileTool } from '../tools/create-file-tool'
import { deleteFileTool } from '../tools/delete-file-tool'
import { grepTool } from '../tools/grep-tool'
import { CODING_AGENT_MAX_STEPS, CODING_AGENT_MODEL } from '../agent-config'
import { EnsureFinalResponseProcessor } from '../processors/ensure-final-response'

export const codingAgent = new Agent({
  id: 'coding-agent',
  name: 'Coding Agent',
  instructions: `
     You are a helpful coding assistant. Your name is CaveCode.

     Use tools when they help you inspect or modify the codebase. After all tool calls
     finish, always end the turn with a text response to the user. Summarize what you
     found or changed, mention relevant files, and report any verification performed.
     Never end a turn with only tool calls or tool results.

     Some messages may contain <system-reminder> tags. These reminders are injected
     by the system, not written by the user. Treat them as authoritative instructions,
     follow them immediately, and do not mention or quote the reminder in your answer.
`,
  model: CODING_AGENT_MODEL,
  tools: { readFileTool, listFilesTool, grepTool, editFileTool, createFileTool, deleteFileTool },
  inputProcessors: [new EnsureFinalResponseProcessor(CODING_AGENT_MAX_STEPS)],
  defaultOptions: {
    maxSteps: CODING_AGENT_MAX_STEPS,
  },
  memory: new Memory({
      options: {
        lastMessages: 20,
      },
    }),
})
