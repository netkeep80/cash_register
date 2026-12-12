# Cash Register

Самостоятельное приложение для учёта денежных операций, фондов и контрагентов на платформе [HTML_DBMS](https://github.com/netkeep80/html_dbms).

**R0 — исходная функциональная контрольная точка, не профессиональный релиз.** Разработка профессиональной кассы ведётся здесь. Демонстрационная касса HTML_DBMS остаётся в исходном репозитории без изменений.

## Сборка и проверки

Node.js 24, Python 3, Git. Единственная зависимость исполнения — закреплённая HTML_DBMS v5.1.0 (см. `platform-lock.json`). Ядро и шаблон не входят в исходники данного репозитория.

```sh
npm run setup
npm test
npm run build -- dist/cash_register.html
```

Выходной HTML должен быть новым файлом. Сборка R0 содержит только синтетические данные (720 операций, 10 справочников). Открыть HTML в Chromium, явно запустить приложение. Использовать сохранение HTML для переноса состояния. Реальные исторические данные и XLSX в репозиторий не переносятся.

[CI](https://github.com/netkeep80/cash_register/actions) · [CR-01](https://github.com/netkeep80/cash_register/issues/1) · [Требования R0](requirements/CR-01.rg.yaml) · [Происхождение](docs/R0.md).

Публикация синтетической кассы после успешных проверок и merge в main; готовность к эксплуатации требует отдельной приёмки. Не является подтверждением соответствия фискальным требованиям.

## Инженерия требований

[RepoGuard 6.3.0](https://github.com/netkeep80/repo-guard/tree/e6525dc4033f08e7c8b04f2a4695b529f6a0a2eb) и [проектный скил repo-guard-requirements](.agents/skills/repo-guard-requirements/SKILL.md) закреплены одной поставкой. [AGENTS.md](AGENTS.md) задаёт порядок работы агента; [CR-03](requirements/CR-03.rg.yaml) фиксирует требования к интеграции. Скил обновляется вместе с инструментом согласно [штатной инструкции](https://github.com/netkeep80/repo-guard/blob/e6525dc4033f08e7c8b04f2a4695b529f6a0a2eb/docs/skill-integration.md).

## Показ и версии

[Открыть кассу в GitHub Pages](https://netkeep80.github.io/cash_register/). Версия в заголовке берётся из package.json. Каждый merge повышает patch ровно на 1 (первая версия 0.1.0); после merge CI публикует точный протестированный HTML и проверяет HTTPS SHA-256 и видимую версию. Следующий merge — после успешной публикации. [CR-04](requirements/CR-04.rg.yaml).
