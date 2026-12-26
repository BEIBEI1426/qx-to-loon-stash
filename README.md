# qx-to-stash

把 ZenmoFeiShi/Qx 的 Quantumult X 规则（59 条）转换成 **Stash 覆写**，并附带 QX 脚本 API 的兼容层。

- 规则、脚本、思路全部来自原作者 **怎么肥事（TG @Nzmgs / GitHub ZenmoFeiShi）**，本仓库只做格式转换与 API 适配，没有改动规则的实际行为。
- 贴吧相关脚本来自 app2smile/rules；汤小嘟来自 Xhy333/QuantumultX。
- 规则本身的合法性、账号风险请自行判断：签到类脚本会处理你的登录态。

## 目录

    scripts/   转换后的 JS（含 QX → Stash API 兼容层）
    stash/     逐条规则的 .stoverride（59 条）+ 若干合并/专用覆写
    docs/      导览页（GitHub Pages）

## 用法

Stash → 覆写 → 右上角 + → 粘贴地址 → 保存 → 启用。

导览页：https://beibei1426.github.io/qx-to-loon-stash/

## 常用覆写

| 名称 | 文件 |
| --- | --- |
| 壹品仓 签到+抽奖 | stash/ypc.stoverride |
| 卫岗牛奶 | stash/weigang.stoverride |
| 小度 去开屏/推广 | stash/xiaodu-ad.stoverride |
| 签到面板 | stash/panel.stoverride |
| 支付与网银直连 | stash/payment-direct.stoverride |
| 茉莉奶白（打开即签） | stash/mlnb-inline2.stoverride |
| 中国移动（打开即签） | stash/cmcc-inline.stoverride |
| 汤小嘟养成记 | stash/tangdaren.stoverride |

脚本地址带版本号（?vN），改动后在 Stash 覆写页下拉刷新即可。

## 已知差异

- 黑料不打烊：3 条改 Accept-Encoding 的 request-header 无等价动作。
- YouTube：1 条 302 目标含正则捕获，已跳过。
- 哈啰：script-echo-response 无对应能力。
- 腾讯体育：一条 url-and-header 的附加请求头条件被简化为只看 URL。
- 美团：一条 host-wildcard 按 Stash 语法写出，是否支持需实测。

## 已验证实现

- 壹品仓：完整还原签名算法（md5 + 固定密钥），签到 / 领机会 / 抽奖全自动。
- 小度：开屏广告与会员推广横幅通过响应脚本清理；screenStyle=SHAKE 与广告同源，摇一摇一并消失。
- 微信 WeTalk：签名与视频奖励接口验证通过。
