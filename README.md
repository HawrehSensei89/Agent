
# AKURA

**AKURA** is a desktop AI assistant built for Windows.

It combines an AI chat interface, local and online AI providers,
conversation memory, and controlled desktop tools.

## Features

- Online AI through OpenAI-compatible APIs
- Local AI through Ollama
- Automatic provider selection
- Conversation history with SQLite
- Desktop application built with Electron
- React and TypeScript interface
- Controlled Windows desktop tools
- Confirmation before sensitive actions

## Technology Stack

- React
- TypeScript
- Vite
- Electron
- Node.js
- Express
- SQLite
- Ollama

## Requirements

- Windows 10 or Windows 11
- Node.js 20 or newer
- npm
- An online AI API key or a local Ollama installation

## Installation

Clone the project:

```bash
git clone YOUR_REPOSITORY_URL
cd AKURA
```

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
copy .env.example .env
```

Configure your AI provider inside `.env`.

## Development

Start the application:

```bash
npm run dev
```

## Production Build

Build the application:

```bash
npm run build
```

Create a Windows installer:

```bash
npm run dist
```

The installer will be generated in:

```text
release/
```

## AI Configuration

Set `AI_MODE` in `.env`:

- `online`: Use the online AI provider.
- `local`: Use the local Ollama provider.
- `auto`: Try the online provider and use the local provider as fallback.

## Security

AKURA uses controlled desktop tools.

- Sensitive actions require user confirmation.
- API keys must remain in local environment configuration.
- Desktop tools should use explicit permissions.
- Arbitrary shell command execution is not exposed.

## Project Status

AKURA is under active development.

Some features require additional implementation and testing
before production use.

## License

MIT
