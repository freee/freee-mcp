---
"freee-mcp": patch
---

経費申請レシピの作成例を OpenAPI スキーマに合わせて修正（明細を `purchase_lines[].expense_application_lines[]` にネストし、証憑を `receipt_id` で添付する流れを追記）
