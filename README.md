# 🪨 Cave Code

## 📦 Installation

To install dependencies:

```bash
bun install
```

## 💬 Terminal chat

Launch the multi-turn terminal chat:

```bash
bun run tui
```

## 🎛️ Controls

Press `Enter` to send, `Shift+Enter` for a newline, `Ctrl+Up`/`Ctrl+Down` to scroll, `Esc` to stop the current response, and `Ctrl+C` to quit. Destructive tools request approval in the TUI; press `y` to approve or `n` to decline.

## 🧠 Memory

Each launch creates a new memory thread. Set `CAVE_CODE_THREAD_ID` to a stable value to resume the same conversation on later launches. `CAVE_CODE_RESOURCE_ID` optionally changes the Mastra memory resource (default: `cave-code-tui`).

## ⚙️ Configuration

The agent uses the current working directory as its coding workspace and loads model credentials from `.env`.
