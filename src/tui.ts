import {
  BoxRenderable,
  MarkdownRenderable,
  ScrollBoxRenderable,
  SyntaxStyle,
  TextareaRenderable,
  TextRenderable,
  createCliRenderer,
  type KeyEvent,
  MouseButton,
} from '@opentui/core'
import { config } from 'dotenv'
import { isAbsolute, relative } from 'node:path'
import { calculateSessionPrice, type TokenUsage } from '../pricing.ts'
import { CODING_AGENT_MODEL_NAME } from './mastra/agent-config.ts'

config({ path: new URL('../.env', import.meta.url), quiet: true })

const numberFormat = new Intl.NumberFormat('en-US')

const colors = {
  background: '#0c0e12',
  panel: '#12161d',
  panelRaised: '#181d26',
  border: '#303846',
  text: '#d8dee9',
  muted: '#788392',
  accent: '#8bd5ca',
  user: '#f5a97f',
  danger: '#ed8796',
}

let activeController: AbortController | undefined
let resolveApproval: ((approved: boolean) => void) | undefined
const threadId = process.env.CAVE_CODE_THREAD_ID ?? crypto.randomUUID()
const resourceId = process.env.CAVE_CODE_RESOURCE_ID ?? 'cave-code-tui'

const renderer = await createCliRenderer({
  exitOnCtrlC: true,
  backgroundColor: colors.background,
  openConsoleOnError: false,
  onDestroy: () => activeController?.abort(),
})

const syntaxStyle = SyntaxStyle.fromStyles({
  default: { fg: colors.text },
  'markup.heading': { fg: colors.accent, bold: true },
  'markup.heading.1': { fg: colors.accent, bold: true },
  'markup.heading.2': { fg: colors.accent, bold: true },
  'markup.list': { fg: colors.user },
  'markup.raw': { fg: '#a6da95' },
  'markup.link': { fg: '#8aadf4', underline: true },
  'markup.quote': { fg: colors.muted, italic: true },
})

const root = new BoxRenderable(renderer, {
  id: 'app',
  width: '100%',
  height: '100%',
  flexDirection: 'column',
  backgroundColor: colors.background,
})

const header = new BoxRenderable(renderer, {
  id: 'header',
  width: '100%',
  height: 3,
  backgroundColor: colors.panel,
  paddingX: 2,
  flexDirection: 'column',
})
const headerTitle = new BoxRenderable(renderer, {
  width: '100%',
  height: 1,
  flexDirection: 'row',
  justifyContent: 'space-between',
})
headerTitle.add(new TextRenderable(renderer, { content: 'CAVE CODE', fg: colors.accent, attributes: 1 }))
const modelText = new TextRenderable(renderer, { content: CODING_AGENT_MODEL_NAME, fg: colors.muted })
headerTitle.add(modelText)
const usageText = new TextRenderable(renderer, {
  content: '0 tokens  |  $0.000000',
  flexGrow: 1,
  flexShrink: 1,
  fg: colors.muted,
  wrapMode: 'none',
  truncate: true,
})
const status = new TextRenderable(renderer, {
  content: 'Ready',
  maxWidth: '45%',
  fg: colors.muted,
  wrapMode: 'none',
  truncate: true,
})
const headerMeta = new BoxRenderable(renderer, {
  width: '100%',
  height: 1,
  flexDirection: 'row',
  justifyContent: 'space-between',
})
headerMeta.add(usageText)
headerMeta.add(status)
header.add(headerTitle)
header.add(headerMeta)

const transcript = new ScrollBoxRenderable(renderer, {
  id: 'transcript',
  width: '100%',
  flexGrow: 1,
  stickyScroll: true,
  stickyStart: 'bottom',
  viewportCulling: true,
  contentOptions: {
    flexDirection: 'column',
    paddingTop: 1,
  },
  verticalScrollbarOptions: {
    trackOptions: {
      foregroundColor: colors.border,
      backgroundColor: colors.background,
    },
  },
})

const composerFrame = new BoxRenderable(renderer, {
  id: 'composer-frame',
  width: '100%',
  height: 3,
  padding: 1,
  backgroundColor: colors.panel,
})

const composer = new TextareaRenderable(renderer, {
  id: 'composer',
  width: '100%',
  height: '100%',
  placeholder: 'Ask CaveCode to inspect, explain, or change the codebase...',
  placeholderColor: colors.muted,
  backgroundColor: colors.panel,
  focusedBackgroundColor: colors.panelRaised,
  textColor: colors.text,
  focusedTextColor: colors.text,
  cursorColor: colors.accent,
  selectionBg: colors.border,
  keyBindings: [
    { name: 'return', action: 'submit' },
    { name: 'return', shift: true, action: 'newline' },
  ],
})
composerFrame.add(composer)

root.add(header)
root.add(transcript)
root.add(composerFrame)
renderer.root.add(root)

const messageTimeFormat = new Intl.DateTimeFormat(undefined, {
  hour: 'numeric',
  minute: '2-digit',
})
const messageDateFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
})

function formatMessageDateTime(date = new Date()): string {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const messageDay = new Date(date)
  messageDay.setHours(0, 0, 0, 0)
  const daysAgo = Math.round((today.getTime() - messageDay.getTime()) / 86_400_000)
  const day = daysAgo === 0 ? 'Today' : daysAgo === 1 ? 'Yesterday' : messageDateFormat.format(date)

  return `${day}, ${messageTimeFormat.format(date)}`
}

function addMessageTimestamp(box: BoxRenderable): void {
  box.add(
    new TextRenderable(renderer, {
      content: formatMessageDateTime(),
      alignSelf: 'flex-end',
      fg: colors.muted,
      selectable: false,
    }),
  )
}

function addTextMessage(content: string, color: string): void {
  const box = new BoxRenderable(renderer, {
    width: '100%',
    flexShrink: 0,
    flexDirection: 'column',
    marginBottom: 1,
    paddingLeft: 2,
    paddingRight: 1,
    border: ['left'],
    borderColor: color,
    backgroundColor: colors.panelRaised,
  })
  box.add(new TextRenderable(renderer, { content, width: '100%', fg: colors.text, wrapMode: 'word' }))
  addMessageTimestamp(box)
  transcript.add(box)
}

function addAssistantMessage(): MarkdownRenderable {
  const box = new BoxRenderable(renderer, {
    width: '100%',
    flexShrink: 0,
    flexDirection: 'column',
    marginBottom: 1,
    paddingLeft: 2,
    paddingRight: 1,
    border: ['left'],
    borderColor: colors.accent,
    backgroundColor: colors.panel,
  })
  const markdown = new MarkdownRenderable(renderer, {
    content: '',
    width: '100%',
    syntaxStyle,
    streaming: true,
    conceal: true,
  })
  box.add(markdown)
  addMessageTimestamp(box)
  transcript.add(box)
  return markdown
}

type ToolCallView = {
  setResult: (result: unknown, isError?: boolean) => void
  setState: (state: string) => void
}

function formatToolValue(value: unknown): string {
  if (value === undefined) return '(no output)'

  try {
    return JSON.stringify(value, null, 2) ?? String(value)
  } catch {
    return String(value)
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

function displayPath(value: unknown): string {
  if (typeof value !== 'string' || !value) return 'file'
  if (!isAbsolute(value)) return value

  return relative(process.cwd(), value) || '.'
}

function toolSummary(toolName: string, args: unknown, state: string, result?: unknown): string {
  const input = asRecord(args)
  const output = asRecord(result)
  const path = displayPath(input.absolutePath ?? input.path)
  const failed = state === 'failed'
  const done = state === 'done'

  if (toolName === 'read-file') {
    return failed ? `Could not read ${path}` : done ? `Read ${path}` : `Reading ${path}...`
  }
  if (toolName === 'list-files') {
    const count = Array.isArray(output.files) ? output.files.length : undefined
    return failed
      ? `Could not list ${path}`
      : done
        ? `Listed ${path}${count === undefined ? '' : ` (${count} items)`}`
        : `Listing ${path}...`
  }
  if (toolName === 'grep') {
    const pattern = typeof input.pattern === 'string' ? input.pattern : 'files'
    const count = Array.isArray(output.matches) ? output.matches.length : undefined
    return failed
      ? `Search failed for "${pattern}"`
      : done
        ? count === undefined
          ? `Searched for "${pattern}" in ${path}`
          : `Found ${count} ${count === 1 ? 'match' : 'matches'} for "${pattern}" in ${path}`
        : `Searching for "${pattern}" in ${path}...`
  }
  if (toolName === 'edit-file') {
    return failed ? `Could not edit ${path}` : done ? `Edited ${path}` : `Editing ${path}...`
  }
  if (toolName === 'create-file') {
    const bytes = typeof output.bytesWritten === 'number' ? output.bytesWritten : undefined
    return failed
      ? `Could not create ${path}`
      : done
        ? `Created ${path}${bytes === undefined ? '' : ` (${numberFormat.format(bytes)} bytes)`}`
        : `Creating ${path}...`
  }
  if (toolName === 'delete-file') {
    if (state.startsWith('approval required')) return `Delete ${path}? Approval required`
    if (state === 'declined') return `Kept ${path}`
    return failed ? `Could not delete ${path}` : done ? `Deleted ${path}` : `Deleting ${path}...`
  }

  const label = toolName.replaceAll('-', ' ')
  return failed ? `${label} failed` : done ? `${label} completed` : `Running ${label}...`
}

function addToolCall(toolName: string, args: unknown): ToolCallView {
  let expanded = false
  let state = 'running'
  let result: unknown
  let hasResult = false

  const box = new BoxRenderable(renderer, {
    width: '100%',
    flexShrink: 0,
    flexDirection: 'column',
    marginBottom: 1,
    paddingLeft: 1,
    border: ['left'],
    borderColor: colors.border,
    backgroundColor: colors.background,
  })
  const summary = new TextRenderable(renderer, {
    content: `[+] ${toolSummary(toolName, args, state)}`,
    width: '100%',
    fg: colors.muted,
    wrapMode: 'none',
    truncate: true,
  })
  const details = new TextRenderable(renderer, {
    content: `Input\n${formatToolValue(args)}`,
    width: '100%',
    marginTop: 1,
    marginBottom: 1,
    fg: colors.text,
    wrapMode: 'word',
    visible: false,
  })

  const render = () => {
    summary.content = `${expanded ? '[-]' : '[+]'} ${toolSummary(toolName, args, state, result)}`
    details.content = `Input\n${formatToolValue(args)}${hasResult ? `\n\nOutput\n${formatToolValue(result)}` : ''}`
    details.visible = expanded
  }

  box.onMouseDown = (event) => {
    if (event.button !== MouseButton.LEFT) return
    expanded = !expanded
    render()
    event.stopPropagation()
  }
  box.onMouseOver = () => {
    box.backgroundColor = colors.panelRaised
  }
  box.onMouseOut = () => {
    box.backgroundColor = colors.background
  }

  box.add(summary)
  box.add(details)
  transcript.add(box)

  return {
    setResult(nextResult, isError = false) {
      result = nextResult
      hasResult = true
      state = isError ? 'failed' : 'done'
      summary.fg = isError ? colors.danger : colors.accent
      box.borderColor = isError ? colors.danger : colors.accent
      render()
    },
    setState(nextState) {
      state = nextState
      render()
    },
  }
}

const { mastra } = await import('./mastra/index.ts')
const agent = mastra.getAgentById('coding-agent')
type AgentStream = Awaited<ReturnType<typeof agent.stream>>

let busy = false
const sessionUsages: TokenUsage[] = []
const tokenTotals = {
  total: 0,
  input: 0,
  output: 0,
  cached: 0,
  cacheWrite: 0,
  reasoning: 0,
}
function updateUsageText(): void {
  const total = numberFormat.format(tokenTotals.total)
  const input = numberFormat.format(tokenTotals.input)
  const output = numberFormat.format(tokenTotals.output)
  const price = `$${calculateSessionPrice(sessionUsages).toFixed(6)}`

  if (renderer.width >= 100) {
    const details = [
      `${total} total`,
      `${input} in`,
      `${output} out`,
      tokenTotals.cached ? `${numberFormat.format(tokenTotals.cached)} cached` : undefined,
      tokenTotals.cacheWrite ? `${numberFormat.format(tokenTotals.cacheWrite)} cache writes` : undefined,
      tokenTotals.reasoning ? `${numberFormat.format(tokenTotals.reasoning)} reasoning` : undefined,
      price,
    ].filter(Boolean)
    usageText.content = details.join(' | ')
  } else if (renderer.width >= 68) {
    usageText.content = `${total} tokens | ${input} in | ${output} out | ${price}`
  } else if (renderer.width >= 48) {
    usageText.content = `${total} tok | ${output} out | ${price}`
  } else {
    usageText.content = `${total} tok | ${price}`
  }

  modelText.visible = renderer.width >= 36
}

async function recordUsage(stream: AgentStream): Promise<void> {
  const [usage, steps] = await Promise.all([stream.usage, stream.steps])
  tokenTotals.total += usage.totalTokens ?? 0
  tokenTotals.input += usage.inputTokens ?? 0
  tokenTotals.output += usage.outputTokens ?? 0
  tokenTotals.cached += usage.cachedInputTokens ?? 0
  tokenTotals.cacheWrite += usage.cacheCreationInputTokens ?? 0
  tokenTotals.reasoning += usage.reasoningTokens ?? 0
  sessionUsages.push(...steps.map((step) => step.usage))
  updateUsageText()
}

async function requestApproval(toolName: string, args: unknown): Promise<boolean> {
  status.content = `[y/N] ${toolSummary(toolName, args, 'approval required')}`
  composer.blur()

  return new Promise<boolean>((resolve) => {
    resolveApproval = resolve
  })
}

type TurnState = {
  output?: MarkdownRenderable
  tools: Map<string, ToolCallView>
  pendingTools: Set<string>
  hadToolCalls: boolean
  textAfterLastTool: boolean
}

async function consumeStream(stream: AgentStream, turn: TurnState): Promise<void> {
  for await (const chunk of stream.fullStream) {
    if (chunk.type === 'text-delta') {
      turn.output ??= addAssistantMessage()
      turn.output.content += chunk.payload.text
      turn.textAfterLastTool = true
      continue
    }

    if (chunk.type === 'tool-call') {
      if (turn.output) {
        turn.output.streaming = false
        turn.output = undefined
      }
      turn.tools.set(chunk.payload.toolCallId, addToolCall(chunk.payload.toolName, chunk.payload.args))
      turn.pendingTools.add(chunk.payload.toolCallId)
      turn.hadToolCalls = true
      turn.textAfterLastTool = false
      status.content = toolSummary(chunk.payload.toolName, chunk.payload.args, 'running')
      continue
    }

    if (chunk.type === 'tool-result') {
      turn.tools.get(chunk.payload.toolCallId)?.setResult(chunk.payload.result, chunk.payload.isError)
      turn.pendingTools.delete(chunk.payload.toolCallId)
      status.content = 'CaveCode is thinking...'
      continue
    }

    if (chunk.type === 'tool-call-approval') {
      const tool = turn.tools.get(chunk.payload.toolCallId) ?? addToolCall(chunk.payload.toolName, chunk.payload.args)
      turn.tools.set(chunk.payload.toolCallId, tool)
      turn.pendingTools.add(chunk.payload.toolCallId)
      tool.setState('approval required: y/n')
      const approved = await requestApproval(chunk.payload.toolName, chunk.payload.args)
      tool.setState(approved ? 'approved' : 'declined')
      if (!approved) turn.pendingTools.delete(chunk.payload.toolCallId)
      status.content = approved ? toolSummary(chunk.payload.toolName, chunk.payload.args, 'running') : 'Tool declined'

      const resumed = approved
        ? await agent.approveToolCall({ runId: stream.runId, toolCallId: chunk.payload.toolCallId })
        : await agent.declineToolCall({ runId: stream.runId, toolCallId: chunk.payload.toolCallId })
      await consumeStream(resumed, turn)
    }
  }

  if (turn.pendingTools.size) {
    for (const toolCallId of turn.pendingTools) {
      turn.tools.get(toolCallId)?.setResult({ error: 'Tool execution ended without returning a result.' }, true)
    }
    turn.pendingTools.clear()
    addTextMessage(
      'The agent stream closed before a tool returned. The turn was stopped instead of being left running.',
      colors.danger,
    )
  } else if (turn.hadToolCalls && !turn.textAfterLastTool) {
    addTextMessage(
      'The agent reached its step limit without a final answer. Completed tool results were preserved; submit a follow-up to continue.',
      colors.danger,
    )
  }

  await recordUsage(stream)
}

async function submitPrompt(): Promise<void> {
  const prompt = composer.plainText.trim()
  if (!prompt || busy) return

  busy = true
  composer.clear()
  addTextMessage(prompt, colors.user)
  const turn: TurnState = {
    tools: new Map(),
    pendingTools: new Set(),
    hadToolCalls: false,
    textAfterLastTool: false,
  }
  activeController = new AbortController()
  status.content = 'CaveCode is thinking...'

  try {
    const stream = await agent.stream(`${prompt}\n\nWorking directory: ${process.cwd()}`, {
      memory: { thread: threadId, resource: resourceId },
      abortSignal: activeController.signal,
    })
    await consumeStream(stream, turn)
  } catch (error) {
    for (const toolCallId of turn.pendingTools) {
      turn.tools.get(toolCallId)?.setResult({ error: 'Tool execution was interrupted.' }, true)
    }
    turn.pendingTools.clear()

    if (activeController.signal.aborted) {
      addTextMessage('Response cancelled.', colors.muted)
    } else {
      const message = error instanceof Error ? error.message : String(error)
      addTextMessage(message, colors.danger)
    }
  } finally {
    if (turn.output) turn.output.streaming = false
    activeController = undefined
    busy = false
    status.content = 'Ready'
    composer.focus()
  }
}

composer.onSubmit = () => void submitPrompt()

renderer.keyInput.on('keypress', (key: KeyEvent) => {
  if (resolveApproval) {
    if (key.name === 'y' || key.name === 'n' || key.name === 'escape' || key.name === 'return') {
      const resolve = resolveApproval
      resolveApproval = undefined
      resolve(key.name === 'y')
    }
    return
  }

  if (key.name === 'escape' && activeController) {
    activeController.abort()
    status.content = 'Stopping...'
  }

  if (key.ctrl && key.name === 'up') transcript.scrollBy(-1, 'viewport')
  if (key.ctrl && key.name === 'down') transcript.scrollBy(1, 'viewport')
})

renderer.on('resize', updateUsageText)
updateUsageText()
composer.focus()
