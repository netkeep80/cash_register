# Инструкции разработки Cash Register

Перед постановкой, изменением или реализацией требований, анализом влияния, проверкой трассировки и разбором CI прочитай [.agents/skills/repo-guard-requirements/SKILL.md](.agents/skills/repo-guard-requirements/SKILL.md) и применяй этот проектный скил. Примеры поставляются рядом в `references/examples.md`.

Канонические требования — `requirements/**/*.rg.yaml`; основание авторских решений — актуальные issue и PR. Не ослабляй нормы или тесты ради GREEN. RepoGuard не заменяет предметную проверку.

RepoGuard и его скил поставляются совместно из закреплённого SHA в `.github/workflows/repo-guard.yml`. Не редактируй поставляемый скил локально. При обновлении используй штатный `sync-skill` по [инструкции соответствующей поставки](https://github.com/netkeep80/repo-guard/blob/e6525dc4033f08e7c8b04f2a4695b529f6a0a2eb/docs/skill-integration.md).

Перед работой проверь актуальные GitHub issue/PR/CI и [.anet/memory.json](.anet/memory.json). HTML_DBMS — внешняя платформа; не изменяй её и не переноси реальные финансовые данные в GitHub. Не объединяй R0 до авторской приёмки.
