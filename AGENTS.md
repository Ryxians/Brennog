# AGENTS.md

## Build & Run Commands
- `bun start:dev` - Start dev server with hot reload
- `bun start:prod` - Start production server
- `bunx drizzle-kit push` - Push schema changes to database
- `bunx drizzle-kit generate` - Generate migrations

## Code Style
- **TypeScript**: Strict mode enabled with `noUncheckedIndexedAccess`
- **Imports**: Use path aliases `@/*` (client), `#/*` (server), `$/*` (db), `%/*` (public)
- **Formatting**: 4-space indentation, no semicolons in some files (be consistent with existing)
- **Types**: Prefer explicit types; use `React.FC<PropsWithChildren>` for components
- **Naming**: camelCase for variables/functions, PascalCase for components/types
- **Error handling**: Use Zod for runtime validation (e.g., `z.string().parse()`)

## Stack
- **Runtime**: Bun
- **Server**: Hono with `/api` base path
- **Client**: React 19, TanStack Router, TanStack Query, Tailwind CSS v4
- **Database**: MySQL with Drizzle ORM
- **Styling**: Tailwind with `cn()` utility from `@/lib/utils`

## State Management Prioritization
Follow this strict order of priority when managing state. Choose the first option that fits:
1. Database-owned state (e.g., fetched/cached data): Use @tanstack/react-query.
2. App-wide state (shared across components/routes): Use @tanstack/react-store.
3. User flow state (e.g., steps, modes, filters that drive navigation/behavior): Store in URL Search Params.
4. Local/ephemeral state (component-specific, safe to lose on remount): Use useState.
Never use React Context. It leads to unnecessary re-renders and complexity.
# AGENTS.md: UI Component Guidelines

## Core Prioritization Rules

Follow these rules **in strict order** when selecting, implementing, or recommending UI components:

1. **React Aria Components** (primary choice):
    - Use [React Aria Components](https://react-spectrum.adobe.com/react-aria/) for all interactive UI elements (buttons, modals, tabs, etc.).
    - They provide the highest accessibility (ARIA-compliant), performance, and customization.
    - Import directly: `import { Button } from 'react-aria-components';`.

2. **Jolly UI** (Shadcn-compatible layer):
    - Use [Jolly UI](https://www.jollyui.dev) as the **exclusive** Shadcn UI implementation.
    - Jolly UI builds on React Aria Components with Tailwind CSS styling, perfect for Shadcn workflows.
    - **Never** use vanilla Shadcn components from [ui.shadcn.com](https://ui.shadcn.com). Always route through Jolly UI.
    - Install via Shadcn CLI:
      ```bash
      bunx --bun shadcn@latest add https://jollyui.dev/default/button
      ```
      Replace `button` with the desired component (e.g., `dialog`, `select`).

3. **Tailwind CSS** (styling layer):
    - Style all components with Tailwind utilities.
    - No custom CSS unless absolutely necessary (document justification).

4. **Fallbacks** (only if above unavailable):
    - Radix UI primitives (unstyled, then style with Tailwind).
    - Avoid: Headless UI, Reach UI, or other libraries.

## Installation Workflow

- **Always use Bun** for speed: `bunx --bun`.
- Command template for Jolly UI components:
  ```bash
  bunx --bun shadcn@latest add https://jollyui.dev/default/[component-name]
  ```
  Examples:
  ```bash
  bunx --bun shadcn@latest add https://jollyui.dev/default/button
  bunx --bun shadcn@latest add https://jollyui.dev/default/dialog
  bunx --bun shadcn@latest add https://jollyui.dev/default/select
  ```

- After installation:
    1. Review generated files in `components/ui/`.
    2. Ensure React Aria Components are imported (Jolly UI wraps them).
    3. Customize with Tailwind classes only.

## Enforcement for Agents
- **Audit every PR/component**: Scan for non-Jolly UI/Shadcn or non-React Aria usage.
- **Reject violations**: Suggest exact Jolly UI replacement with install command.
- **Consistency check**: All components must support dark mode via Tailwind (`dark:` classes).

## Why This Stack?
- **Accessibility-first**: React Aria handles ARIA roles/states.
- **Shadcn-native**: Jolly UI integrates seamlessly with `shadcn@latest`.
- **Copy-paste friendly**: Pre-styled, fully customizable.
- **Future-proof**: Adobe-backed primitives + Tailwind.