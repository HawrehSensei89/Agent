# AKURA

AKURA is an Electron desktop AI assistant with a React interface, cloud/local model routing, local conversation context, and permission-gated desktop modules.

## Current implementation

- Electron main process with isolated, sandboxed renderer
- React + TypeScript chat interface
- Gemini, Groq, OpenAI-compatible, and Ollama provider adapters
- Provider fallback when `AKURA_AI_MODE=both`
- In-memory chat context for the current app session
- Explicitly managed local memories exposed to the renderer through validated IPC; memories are not silently injected into cloud prompts
- Local JSON memory module with explicit list, search, create, and delete IPC operations (manual writes only)
- Browser window with HTTPS URL validation and page-text extraction
- Agent and automation scaffolding
- Explicitly disabled sensitive agent tools until permission approval is connected

Some modules are scaffolds rather than complete end-user features. In particular, agent tools, automation persistence, voice, and full desktop control are not yet production-ready.

## Requirements

- Node.js 20+
- npm
- Windows 10/11 for the packaged Windows installer
- Optional: a Gemini, Groq, or OpenAI API key; or Ollama running locally

## Setup

```bash
git clone https://github.com/HawrehSensei89/Agent.git
cd Agent
npm install
```

Create your environment file:

PowerShell:
```powershell
Copy-Item .env.example .env
```

For `cloud` mode, add at least one cloud API key. For `local` mode, install Ollama and pull a model matching `LOCAL_AI_MODEL`. For `both` mode, cloud keys are optional when you want to use the local Ollama provider; configured cloud providers are tried first, then Ollama.

## Development

```bash
npm run dev
```

## Validation and build

```bash
npm run typecheck
npm run build
```

Create the Windows installer:

```bash
npm run dist
```

The installer is written to `release/`.

## AI configuration

- `AKURA_AI_MODE=cloud`: use configured cloud providers.
- `AKURA_AI_MODE=local`: use Ollama.
- `AKURA_AI_MODE=both`: try the preferred cloud provider and fall back to Ollama.

Supported cloud providers are Gemini, Groq, and OpenAI. Keep API keys in the local `.env` file; never commit that file.

## Security notes

- Renderer Node integration is disabled and context isolation is enabled.
- Browser navigation accepts HTTPS URLs only; network-level DNS rebinding protection still needs hardening before treating it as a security boundary.
- Agent tool authorization and approval callbacks deny operations by default.
- No arbitrary shell execution is exposed.
- Do not use this build to automate sensitive or destructive desktop actions.

## Project status

The repository is under active development. Run the typecheck and build locally before relying on a packaged release. Provider connectivity also depends on valid credentials and, for local mode, a running Ollama service.
