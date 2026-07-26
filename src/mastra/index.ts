import { Mastra } from '@mastra/core'
import { LibSQLStore } from '@mastra/libsql'
import { codingAgent } from './agents/coding-agent.ts'

export const mastra = new Mastra({
  agents: { codingAgent },
  storage: new LibSQLStore({
     id: 'mastra-storage',
     url: 'file:./mastra.db',
   }),
})
