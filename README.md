# Games

A mobile-first React home for small games.

## Commands

```sh
pnpm dev
pnpm check
pnpm test
pnpm build
```

## Structure

- `src/app` owns routing, providers, the collection screen, and the application shell.
- `src/games` owns the registry and one self-contained module per game.
- `src/platform` owns capabilities available to games, such as sound and future persistence.
- `src/theme` owns global appearance and theme preference.
- `src/ui` is reserved for shared visual modules and shadcn primitives.

The game-agnostic QWERTY keyboard lives in `src/ui/game`. Games supply optional leading and trailing
action keys plus neutral key tones; the keyboard owns its letter layout, touch interaction, and
accessibility. Map domain states such as Wordle's letter results to keyboard tones inside the game,
not inside the shared module. Shared `game-*` color tokens define positive, warning, negative,
muted, active, and focused states for boards and keyboards; the neutral `keyboard-*` tokens only
define key surfaces.

Sound is an app-level preference provided once above the router. Use `data-cuelume-*` attributes for
ordinary interface feedback such as navigation, menus, and toggles. Games should call `useSound()`
only for domain feedback whose meaning is known after an action, such as an invalid guess, a win, or
a loss. This keeps one mute setting effective before, during, and between games without teaching the
sound module about individual game rules.

Each game exposes one small `GameDefinition` to the registry. Everything else remains private to
that game. Add `domain`, `application`, and `screens` directories inside a game as they become
useful:

- `domain`: pure rules and state transitions without React.
- `application`: orchestration, persistence, and React hooks.
- `screens`: route-level rendering.

Do not extract a module into `platform` or `ui` until at least two games need the same behavior.

## Citizenship study additions

`/leben-in-deutschland` retains its original centered question, four answer buttons,
score counter, feedback, and reset control. It uses the 300 general questions and Bayern's
10 questions. The added settings icon opens study options without introducing new screens.

- New rounds put due questions before unseen questions and questions that are not due yet.
- Incorrect answers can reappear after three other questions, at most once more per round.
- “Geraten?” records a correct guess as uncertain, for review tomorrow.
- The bookmark beside the question number saves/removes it from your reminder list.
- Settings can practise saved questions or open the saved list to revisit/remove individual questions.
- Bookmarks are independent of answers and round resets, stored locally and synced to D1.
- Settings can also restrict practice to mistakes and uncertain questions.
- Reset starts a new round while retaining learning history.
- The original local-storage progress key is preserved. Selected answers are now saved too,
  so reloading an answered question does not award the same point again.

Study attempts are stored separately from the old score. Review intervals grow through
1, 3, 7, 14, 30, and 60 days; mistakes are due after 10 minutes and guesses the next day.
These are scheduling heuristics, not a prediction of exam success.

### Progress storage

`pnpm dev:web` serves the app and a local SQLite learning API at
`.alchemy/learning-local.sqlite` (ignored by Git; Node 24+ required). `pnpm dev` uses
Alchemy's Cloudflare environment and a separate development D1 database. The next deployment
provisions the `Learning` D1 database, applies `migrations/`, and binds it as `LEARNING_DB`
to the existing Website Worker. Production has not been deployed by this task.

Attempts use unique IDs for safe retries. Pending writes remain on the device when offline.
A private device-generated sync key identifies the learner; only its hash is stored on the
server. A copy can be saved from Study settings → Saved progress. Keep the key private;
clearing browser storage without saving it loses access to that learning profile.

Existing self-rated and mission history remains stored for compatibility, but does not
count toward the quiz review schedule. The new schema also stores selected answers.

### Question-data corrections

20 entries needed repair: 15 typography mismatches between answer keys and choices, three
sets of choices embedded in prompts, and outdated choices in questions 72–73. The current
choices for 72–73 were checked against the official BAMF catalogue downloaded on 2026-10-21:
<https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile&v=22>.
Other Bundesländer's missing keys were not generated. This is not an independent audit of
all answer keys.

On 2026-11-04, all 300 general questions and 10 Bayern questions were compared with a fresh
download of the BAMF PDF (catalogue dated 07.05.2025). Wording and image-answer labels in
84 entries were updated to match it. Existing correct-answer positions, question IDs, and
images were preserved. Image credits remain outside question text, and the correct spelling
“Niedersachsen” is retained despite a typo in the PDF. This refresh does not independently
validate answer keys or image contents. Other Bundesländer were outside the scope of that refresh.

On 2026-12-05, all 460 entries were compared with a fresh download of the
[BAMF catalogue](https://www.bamf.de/SharedDocs/Anlagen/DE/Integration/Einbuergerung/gesamtfragenkatalog-lebenindeutschland.pdf?__blob=publicationFile)
(dated 07.05.2025). The refresh updated wording and answer labels in 89 entries,
including 43 in the playable quiz. Question IDs, image assets and correct-answer
positions were retained. All 43 playable updates were to general questions.
