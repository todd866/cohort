# Handoff to your portfolio site

After the local [semantic project entry](02-html-fundamentals/2.16-combine-structure-and-navigation/README.md) and [responsive card](06-mobile-web-development/6.6-adapt-a-project-entry/README.md), close the examples. Build a fresh card for an unrelated project in a private copy. Predict its Tab sequence and test it at 320 and 900 CSS pixels. Write a short unaided explanation of one design choice. If you used help, record it and try another variation later.

## Choose one home-page card

On the portfolio home page, find a project entry whose wording or behavior you can improve. At the inspected revision, the home card already used an article labeled by its h3 and a project link to `/work/#<slug>`. Inspect the current page before choosing an edit. Examples include making one project summary easier to understand at narrow width or clarifying the visible destination of its link. The shared component and its project records have different scopes. Choose the smallest change that serves the visitor. [Home page](https://github.com/rmems/raulcardenasmontoya.me/blob/8bb5ebdfae5553e41c3df339bc78062a7f9de1d5/src/pages/index.astro) · [Project records](https://github.com/rmems/raulcardenasmontoya.me/blob/8bb5ebdfae5553e41c3df339bc78062a7f9de1d5/src/data/projects.ts) · [Card component](https://github.com/rmems/raulcardenasmontoya.me/blob/8bb5ebdfae5553e41c3df339bc78062a7f9de1d5/src/components/home/HomeProjectCard.astro)

Write your handoff before opening the website repository for implementation.

- **Target.** Name the home page, chosen project and link destination.
- **Behavior.** Describe one observable change for a visitor.
- **Keyboard.** Tab to the card's link. Check that focus is visible, the name makes sense on its own and Enter reaches that project's actual destination. Repeat with Shift+Tab.
- **Narrow screen.** At 320px and 900px, check wrapping, visible link text, reading order and horizontal scrolling. Record what you actually observed.
- **Ownership.** Save the original, your edit and your explanation privately. Implement and review the production change as a separate learner-owned task.

OpenAI Codex (GPT-6.2 Astra), 2026-12-09, verified the target repository paths at the linked revision and authored this handoff. The learner chooses the change, implements it and provides site-specific evidence.
