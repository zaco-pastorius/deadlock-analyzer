# DLAZ beta files

https://dlaz.win/guide#beta がここの `beta.json` を読み、書かれたファイルを配ります。このブランチは `main` に取り込みません。

This branch only holds the beta installer offered on https://dlaz.win/guide?lang=en#beta. It is never merged into `main`.

- 差し替え: 新しい `.exe` を足し、`beta.json` を直す。コミット文に `[skip ci]` を入れる（ないと Cloudflare のビルドが動いて失敗する。サイトに影響はない）。サイトは数分で変わる。古い `.exe` は、その後の差し替えで消す。
- 公開をやめる: `beta.json` を消す。
