# CLAUDE.md

## Project Overview

Squidbox is an Expo/React Native app for content creators to manage media, posts and contacts, with a local-first architecture, cross-device sync and AI-assisted workflows. The repo holds the mobile app (iOS first) and web app in `apps/mobile/`, and the Fastify/PostgreSQL backend hosted on Fly.io in `apps/server/`.

What matters most, in order: a beautiful, intuitive UI, data integrity, performance and reliability.

## Code layout

- Follow the patterns of the code around you. Before writing a new component, hook or helper, check `src/components`, `src/hooks` and `src/lib` for one that already does the job
- One exported component or utility per file. Small private helpers may live in the same file
- Group by feature (`src/features/<feature>/`), next to where the code is used. Move code to `src/components`, `src/hooks` or `src/lib` only when more than one feature uses it
- An app-wide provider (Context, Provider, `use<X>`) lives in `src/providers/<name>/`; a read query in `src/sync/queries/`. `components`, `hooks`, `lib`, `providers`, `sync` and `utils` never import from a feature (eslint)
- Routes live in `src/app/` (Expo Router) as thin files that render a feature's screen. A screen that also opens inside a sheet has a copy in that sheet's group (`app/(main,new-post,compare)/post/[postId].tsx`), and Expo Router opens the copy of the sheet it is opened from (`test/routes.test.ts`)
- Every file is `.ts`/`.tsx`. Props as `type XProps` above the component, no `React.FC`, no `any` except at a third-party edge with a comment; types inferred from the repositories, the drizzle schema (`src/sync/db/schema.ts`) and `@squidbox/shared` over hand-written copies. API request, response and record types come from `packages/shared` (its zod contracts), on both sides: a type the server and the app both need that isn't there yet moves into `packages/shared` instead of being written twice. `npm run typecheck` checks every TypeScript file in `src` strictly, and `test` and `e2e` in their own program

## Where data is saved

Decide this before the app stores anything new:

- **Synced with the account**: what the user makes or sets up and would miss on another device: media, albums, posts, the assistant setup, prompts, and choices that change what the app produces (like the model the assistant uses). Add a collection (`docs/sync-design.md` §9). When unsure, sync it
- **On the device, in the library**: developer and testing tools (the model list and its testing) and data tied to this device's copy of the library. Local tables in `src/sync/db/schema.ts`, outside the collection registry
- **On the device, for the whole app**: how this device looks and behaves (sort orders, thumbnail style, autoplay, haptics), like iOS settings. `AppSettingsProvider`
- **On the server, for every account**: facts the admin sets for the whole app (which models are verified, the defaults, their Verify runs, the published instructions). Plain tables outside the collection registry, read through the API, never synced
- Sessions, sync bookkeeping and caches never sync

## React

- Exported components are function declarations, ordered hooks → derived values → handlers → early returns → JSX

## UI / Components

- Build screens from the components in `src/components`. Don't recreate their look with styles or use low-level primitives (raw `TextInput`, menu primitives) in features when a project component exists. If a UI pattern repeats, extract a component
- Don't spread style objects in screens or features
- One name per feature or label, in every text that mentions it (rows, footnotes, alerts, badges, errors), even when quoting a provider: Verify, never check or test; "Venice rates it uncensored", never unrestricted. Before writing UI text, grep for the name the app already uses
- Components define their appearance; parents define layout
- A text link beside a section label (See all, Ignored, All lists) is `ScreenSectionHeader`'s `link`: grey, never the accent. Only the assistant's offer there is violet (a sparkle `Button`, Tag it)
- Animate with the `motion` tokens in `styles/designTokens.ts` (`enter`, `exit`, `move`, `spring`), not ad-hoc durations, easings or spring values
- The accent and the `sparkle` icon mark the assistant: what it offers is a `Button` or `Chip` with `icon="sparkle"` (Tag it, Post ideas); a group of its actions is an `AssistantTray` (`components/AssistantTray`), the post's own ideas (Post ideas, Repost ideas) first, then the prompt buttons with their own icons, all regular chips, and Chat (`message-circle`) in the tray's header once there is a chat. The tray inks what sits on it violet through `InkContext` (a Card or BottomSheet resets it): never a violet variant of a component; its mark on a row is the white sparkle on the gradient disc (`features/assistant`). No other color for AI. See the gallery (Settings → Components → Surfaces)
- Give haptic feedback through `hooks/useHaptics`, never expo-haptics directly: it respects the Haptics setting and skips builds and web without the native module. Use it only for meaningful moments (a lift, a drop, a peek, a selection change, a success or an error), never for every tap
- Push a screen to go deeper (a photo, post or album, a Settings section, a list). Open a sheet (a route with `presentation: 'modal'`, framed by `components/sheet-route`) for a task that ends where it started: creating or editing one item (`components/EditSheet`, `TextEditSheet`), picking something, a flow. A sheet is a draft: × on the left (a `Button` with `icon="close"`) closes it without saving, Add (new item) or Save (edit) on the right saves and closes it, both off until the item is valid and changed; leaving with changes asks first (`hooks/useDiscardGuard`). Inside a sheet, more steps push inside it with Back, never a second sheet. Short info or a quick in-place edit about the current screen goes in a `BottomSheet`, one line of text in an alert prompt
- The header tells how a screen saves, for creating and editing alike: × and Add or Save make it a draft; a page without them saves its edits as you type wherever it opens, like iOS Settings (`hooks/useSaveAsYouType`), with no discard prompts. A step of a sheet's own item (Location, Lists in New contact) is part of its draft; an existing item opened from inside a sheet (a contact from the post editor) keeps its own saving, so the sheet's × discards only the sheet's item

## Code Quality

- Run `npm run check` from the repo root while working and before each commit: it checks only what changed since the branch left main and prints only the failures. Run `npm run check:all` (every check over the whole repo, knip too) before opening a PR or merging into main. Keep both clean. The DB suites run as `README.md` says
- Add to `knip.json` only files Expo or Metro load by convention. Delete code that is merely unused
- Every installed build keeps working against today's server: the contract only grows (`docs/sync-design.md` §15). `apps/server/test/contract.test.ts` fails a change an installed build couldn't survive; each App build's contract is snapshotted before it builds (`npm run ios:app`, ios-build skill)

## Tests

- Test behavior a user or another module relies on, one rule per test, named as that rule. Don't test constants, config values or what the types already guarantee
- Before adding a test, look for one that already covers the case and extend it instead of copying it
- A fixed bug gets the smallest case that failed: a pinned seed or one scenario, not another round of random cases
- Size seeded fuzz tests with `fuzzRuns` (mobile) or `cases` (server): a plain run takes a few seconds, `FUZZ_DEEP=1` (CI) runs them all
- Check performance by counting work (statements, rows read, query plans), never by timing it
- A test file that takes over a second in a plain run needs a reason: put the large-scale part behind `FUZZ_DEEP` or the DB suites

## AI prompts

- Every prompt the app sends to the AI is editable by an `ai_admin` account (Settings → Assistant → Admin → Instructions): an edit is an override only that account uses, to try it in the app; Apply changes for everyone publishes it as the app's text for every account (`app_instructions`, served with the catalog). Give new prompts the same treatment
- The built-in texts in `packages/shared` are the fallback for a kind nothing was published for. Change one only in a PR, after the new text was tried as an override
- An instruction says what to write; how to answer (the reply's JSON shape, how a mention is marked) is the server's fixed block after it (`withFormat` in `apps/server/src/ai/prompts.ts`), never part of an editable text, so an edit can't break what the app reads. Placeholders are for data only

## TODO list

`todo.md` is the single list of open work, ideas, and steps only the owner can do. Keep it current:

- Never add an entry on your own. When you find a bug, a weakness or a missing piece you don't fix, propose the entry to the owner and add it only when they say yes
- Remove an entry when it's done, in the same commit as the work
- Keep entries short: what's wrong or wanted, where in the code, and why it matters
- After committing a change to `todo.md`, republish its page as the comment at the top of `todo.md` says

## Builds, preview and the dev client

- The Expo app lives in `apps/mobile/`: run app commands and read its env files there. `npm install` runs once at the repo root (npm workspaces)
- For builds, signing and credentials, follow the `ios-build` skill. Build the dev client only when native code changes; "start the dev client" means `npm run dev:local` (`README.md` → "Dev client")
- The dev client never runs against the live backend, unless the owner explicitly asks for it in that conversation (say, to look into a problem in their own account). Then, and only then, add `--live-backend-on-owner-request`
- To see a UI change without a phone, use the web preview (`README.md` → "Web preview"). Check native-only behavior (camera roll, uploads, gestures) on a device
- Run anything that takes more than a few seconds (`dev:local`, builds, deploys) in the background and poll its output in short checks, never one long blocking wait: the owner's messages can't reach you while a command blocks
- If `dev:local` can't write `.env.local`, don't start Metro by hand: ask the owner for the missing values
- Stop it with SIGTERM or Ctrl+C on the script, and end your reply with the URL it prints to open in Squidbox (Dev), not the startup logs or localhost URLs
- Mock data (`apps/server/scripts/seed-mock.ts`) is one guy posting his outdoor photos on Bluesky: keep new mock content in that persona
