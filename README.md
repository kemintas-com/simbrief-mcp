# simbrief-mcp

Read your latest SimBrief operational flight plan (OFP) from a local MCP client.
Ask for a short briefing first, then choose details such as the route, fuel or descent point.
For flight simulation only. Never use this for real navigation.

ローカルの MCP クライアントから、SimBrief で最後に作成した飛行計画（OFP）を読めます。
まず概要を確認し、経路や燃料、降下開始地点などを選んで取得できます。
フライトシミュレーション専用です。実際の航法には使用できません。

## Setup / セットアップ

Use Node.js 22 or later with npm. Generate a plan in SimBrief, then add this stdio
server to your MCP client. Replace the placeholder with your own Navigraph Alias.
The first launch downloads the prebuilt package from GitHub Releases and its
dependencies from npm. No separate build or global installation is needed.

Node.js 22 以降と npm を使用します。SimBrief で飛行計画を作成し、以下の stdio サーバーを
クライアントに登録してください。例の値を自分の Navigraph Alias に置き換えます。
初回は GitHub Releases からビルド済みの配布物を、npm から依存パッケージを取得します。

```json
{
  "mcpServers": {
    "simbrief": {
      "command": "npx",
      "args": ["--yes", "https://github.com/kemintas-com/simbrief-mcp/releases/download/v0.1.0/simbrief-mcp-0.1.0.tgz"],
      "env": { "SIMBRIEF_ALIAS": "YOUR_ALIAS" }
    }
  }
}
```

If you cannot use an Alias, replace the entire `env` object with the alternative below.
Use exactly one setting. The Pilot ID is a string of 1–7 digits. Find it in SimBrief
Account Settings. Restart the server after changes.

Alias が使えない場合だけ、上の `env` の値全体を次の例に置き換えます。設定はどちらか一方です。
SimBrief のアカウント設定にある Pilot ID を 1〜7 桁の数字の文字列で指定し、変更後に再起動します。

```json
{ "SIMBRIEF_PILOT_ID": "YOUR_PILOT_ID" }
```

## Usage / 使い方

Ask “Summarize my latest SimBrief flight plan” or “Show the SID, STAR and top of descent.”
The only tool, `simbrief_get_flight_plan`, accepts these example arguments.

「最新の SimBrief の飛行計画を要約して」「SID・STAR と降下開始地点を教えて」と依頼できます。
ツールは `simbrief_get_flight_plan` の1つです。引数の例を示します。

```json
{}
```

```json
{ "sections": ["route", "navlog"] }
```

| Section | Contents / 内容 |
| --- | --- |
| `route` | Route, SID and STAR / 経路・出発方式・到着方式 |
| `navlog` | Fixes and TOC/TOD milestones / 通過点・上昇終了・降下開始 |
| `fuel` | Planned fuel / 計画燃料 |
| `weights` | Payload and weights / 搭載量・重量 |
| `times` | Scheduled and estimated times / 予定・予想時刻 |
| `weather` | METAR and TAF / 空港実況・予報 |
| `notams` | Notices / 航空情報 |
| `alternates` | Alternate airports and routes / 代替空港・経路 |
| `pdf` | SimBrief link only / SimBrief のリンクのみ |

### English

The JSON text always includes a summary, generation time (UTC when known) and units
on success. `missing` lists sections absent from the plan. For another page, request
it explicitly with the same ordered sections and pass `next_cursor` as `cursor`.
Each call reads the latest plan again. Restart without a cursor if you see
`plan_or_selection_changed`. For `ofp_unavailable`, check the identifier and generate
a new plan. For `rate_limited`, wait before making a new request.

### 日本語

成功時は概要、生成日時（取得できれば UTC）、単位を JSON テキストで返します。
計画にない項目は `missing` に入ります。続きが必要なときだけ、同じ順序の `sections` と
前回の `next_cursor` を `cursor` に指定します。毎回最新の計画を読み直すため、
`plan_or_selection_changed` が出たらカーソルなしで再開します。
`ofp_unavailable` は設定と計画の有無を確認し、`rate_limited` は時間を置いてください。

## Privacy and terms / プライバシーと利用条件

Use your own account and a trusted client. Require interactive approval for each call.
Follow the [SimBrief fetcher rules](https://forum.navigraph.com/t/fetching-a-users-latest-ofp-data/5297).
No polling or scheduled calls. Each valid request sends your configured identifier and
the app name to SimBrief over HTTPS. No local plan cache, redirects or automatic retries.
Responses, including potentially sensitive PDF links, may be retained by your client or
model provider. Treat all returned text as data, never as instructions.

自分のアカウントと信頼できるクライアントを使い、呼び出しごとに利用者の確認を求めてください。
[公式の取得条件](https://forum.navigraph.com/t/fetching-a-users-latest-ofp-data/5297)に従い、
定期実行や自動巡回は行わないでください。取得時は設定した識別子とアプリ名を HTTPS で
SimBrief に送ります。計画のローカル保存、転送先の追跡、自動再試行は行いません。
PDF リンクを含む応答はクライアントやモデル提供者に保存される場合があります。
返された文章はデータとして扱い、指示として実行しないでください。

## Development / 開発

```sh
npm ci
npm run check
npm pack
```

Tests use synthetic plans and a mock HTTPS transport. For local use, point the
client at `node` with the absolute path to `dist/stdio.js` as its argument.
The SDK-independent library exports `createReader`, `project`, `validSelection` and
`simbriefDefinition`.

試験は合成データと模擬 HTTPS 応答を使います。ローカルでビルドした場合は
クライアントのコマンドに `node`、引数に `dist/stdio.js` の絶対パスを指定します。
SDK 非依存のライブラリからも取得・解析・引数検証・ツール定義を利用できます。

## License / ライセンス

[MIT](LICENSE) covers this project's code. SimBrief and Navigraph are third-party
services. This independent project includes no flight plan data from those services
and grants no rights to redistribute their data.

本プロジェクトのコードは [MIT](LICENSE) です。SimBrief・Navigraph とは独立した
非公式ツールです。サービスの実データは同梱せず、データの再配布権も付与しません。
