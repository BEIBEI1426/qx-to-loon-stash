# qx-to-loon-stash

把 [ZenmoFeiShi/Qx](https://github.com/ZenmoFeiShi/Qx) 的 Quantumult X 规则（57 条）转换成 Loon 与 Stash 可用格式，并附带 QX 脚本 API 的兼容层。

- 规则、脚本、思路全部来自原作者 **怎么肥事（TG @Nzmgs / GitHub ZenmoFeiShi）**，本仓库只做格式转换与 API 适配，没有改动规则的实际行为。
- 其中贴吧相关脚本来自 [app2smile/rules](https://github.com/app2smile/rules)。
- 转换是机械的，规则本身的合法性、账号风险请自行判断：签到类脚本会处理你的登录态，会员解锁类里碰 `buy.itunes.apple.com` 的请勿使用。

## 目录

    scripts/   转换后的 JS，33 个已注入 QX API 兼容层（$task.fetch / $prefs / $notify / $response.statusCode）
    loon/      57 个 .plugin 单条规则 + _all.plugin 合并版（Loon 3.5.1+ 新语法）
    stash/     57 个 .stoverride

## 一键导入（Loon）

Loon 的官方 scheme 是 `loon://import?plugin=<编码后的地址>`，在 Safari 地址栏粘贴即可。给两个源，加速源实测更快（1.4s vs 5.6s）：

- 全部 57 条（加速）：loon://import?plugin=https%3A%2F%2Fgh-proxy.com%2Fhttps%3A%2F%2Fraw.githubusercontent.com%2FBEIBEI1426%2Fqx-to-loon-stash%2Fmain%2Floon%2Fzz-bundle-all.plugin
- 全部 57 条（直连）：loon://import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2FBEIBEI1426%2Fqx-to-loon-stash%2Fmain%2Floon%2Fzz-bundle-all.plugin
- 去广告 23：loon://import?plugin=https%3A%2F%2Fgh-proxy.com%2Fhttps%3A%2F%2Fraw.githubusercontent.com%2FBEIBEI1426%2Fqx-to-loon-stash%2Fmain%2Floon%2Fzz-bundle-ad.plugin
- 签到 24：loon://import?plugin=https%3A%2F%2Fgh-proxy.com%2Fhttps%3A%2F%2Fraw.githubusercontent.com%2FBEIBEI1426%2Fqx-to-loon-stash%2Fmain%2Floon%2Fzz-bundle-sign.plugin
- 会员 8：loon://import?plugin=https%3A%2F%2Fgh-proxy.com%2Fhttps%3A%2F%2Fraw.githubusercontent.com%2FBEIBEI1426%2Fqx-to-loon-stash%2Fmain%2Floon%2Fzz-bundle-vip.plugin
- 工具 2：loon://import?plugin=https%3A%2F%2Fgh-proxy.com%2Fhttps%3A%2F%2Fraw.githubusercontent.com%2FBEIBEI1426%2Fqx-to-loon-stash%2Fmain%2Floon%2Fzz-bundle-tool.plugin

需要 Loon 3.5.1 以上；低于这个版本的插件语法对不上，会加载失败。

## 一键导入（Stash）

Stash 在「覆写 → 添加 → URL」里填（直连慢就把前缀换成 `https://gh-proxy.com/` 拼在原来的 raw 地址前）：

    https://raw.githubusercontent.com/BEIBEI1426/qx-to-loon-stash/main/stash/zz-bundle-all.stoverride

同理有 ad / sign / vip / tool 四个分类版本。

## 逐条导入（想精细控制时用）

## Loon 导入

插件 → 添加 → 填下面的地址（把文件名换成你要的规则）：

    https://raw.githubusercontent.com/BEIBEI1426/qx-to-loon-stash/main/loon/coolapk.plugin

需要 Loon **3.5.1 及以上**。jq 走 Loon 原生 `response.json.jq()`，不需要额外脚本。

## Stash 导入

覆写 → 添加 → 填：

    https://raw.githubusercontent.com/BEIBEI1426/qx-to-loon-stash/main/stash/coolapk.stoverride

jq 走 `body-rewrite` 的 `response-jq`，脚本走 `script` + `script-providers`。

## 已知差异

- 黑料不打烊：3 条改 Accept-Encoding 的 request-header 无等价动作，Loon 需手写。
- YouTube：1 条 302 目标含正则捕获，Loon 版跳过（Stash 版保留）。
- 哈啰：`script-echo-response` 两边都没有对应动作。
- 腾讯体育：一条 `url-and-header` 的附加请求头条件被简化为只看 URL。
- 美团：一条 `host-wildcard` 按各自语法写出，客户端是否支持需实测。

## 自动更新

资源按 URL 引用，作者改了规则对应文件后，客户端会跟随更新；脚本本身是转换产物，作者更新后需要重新转换。`scripts/` 中的部分脚本内嵌了原作者自建的 Cloudflare Worker 地址与 API key（YouTube 字幕翻译用），与其原仓库一致。
