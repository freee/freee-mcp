---
"freee-mcp": minor
---

Remote モードで、ドメイン所有確認用のテキストを `/.well-known/` 配下で返せるようにする

- 環境変数 `WELL_KNOWN_FILES` に、パスと本文の対応を JSON で設定する（未設定なら何も返さない）
- 設定したパスと完全に一致する GET / HEAD だけに、認証なしの `text/plain` で返す
