# AGENTS.md — Antigravity 用の入口

このファイルは Antigravity が自動で読み込みます。ルールの本体は `CLAUDE.md` です。ルールを変えるときは `CLAUDE.md` だけを編集し、このファイルには書き写さないでください。

作業を始める前に、必ず次の順で確認してください。

1. `git pull --rebase origin main` を実行する。
2. `PROGRESS.md` を読み、ほかの担当が作業中のファイルを確認する。
3. `CLAUDE.md` のセクション 3 に従って、自分の作業を `PROGRESS.md` に登録する。

## 「引き継いで」と言われたら

ZACO さんに「引き継いで」「Claude から引き継いで」と言われたら、次の順で行ってください。

1. `git status` を見る。未コミットの変更があれば、消したり退避したりせず ZACO さんに伝えて止まる。
2. `git pull --rebase origin main` を実行し、`PROGRESS.md` と `docs/HANDOFF.md`（これまでの決定、やめた案、未確認の点）を全文読む。
3. コードを変えずに、いまの状態、残っている作業、最初にやるべきことを日本語で短く報告し、指示を待つ。

以下は `CLAUDE.md` の全文です。表示されていない場合は、リポジトリ直下の `CLAUDE.md` を直接読んでください。

@[CLAUDE.md](CLAUDE.md)
