# qx-to-stash（自用整合）

个人自用整合：把 ZenmoFeiShi/Qx 的 Quantumult X 规则（59 条）转换成 **Stash 覆写**，并附带 QX 脚本 API 的兼容层。

> 本仓库是个人自用整理，非上述任何项目的官方仓库；转载或使用请保留原作者信息。

- 规则、脚本、思路全部来自原作者 **怎么肥事（TG @Nzmgs / GitHub ZenmoFeiShi）**，本仓库只做格式转换与 API 适配，没有改动规则的实际行为。
- 贴吧相关脚本来自 app2smile/rules；汤小嘟来自 Xhy333/QuantumultX。
- 另有 44 条来自 **MaYIHEI/paperclip**（TG @mayihei）：上游把各端配置写在脚本注释的
  `===== Stash =====` 段里，`scripts/import-paperclip.py` 负责转成本仓库的覆写格式。
- 规则本身的合法性、账号风险请自行判断：签到类脚本会处理你的登录态。

## 目录

    scripts/   转换后的 JS（含 QX → Stash API 兼容层）
    stash/     逐条规则的 .stoverride（132 条）+ 若干合并/专用覆写
    docs/      导览页（GitHub Pages）

## 用法

Stash → 覆写 → 右上角 + → 粘贴地址 → 保存 → 启用。

导览页：https://beibei1426.github.io/qx-to-loon-stash/

导览页由 `scripts/gen-site.py` 扫描 `stash/` 生成，新增或修改覆写后重跑一次即可，
`docs/stash/` 是同一批文件的镜像，也由它同步。CI 会用 `--check` 校验页面是否过期。

## 常用覆写

| 名称 | 文件 |
| --- | --- |
| 壹品仓 签到+抽奖 | stash/ypc.stoverride |
| 卫岗牛奶 | stash/weigang.stoverride |
| 小度 去开屏/推广 | stash/xiaodu-ad.stoverride |
| 签到面板 | stash/panel.stoverride |
| 支付与网银直连 | stash/payment-direct.stoverride |
| 汤小嘟养成记 | stash/tangdaren.stoverride |

脚本地址带版本号（?vN），改动后在 Stash 覆写页下拉刷新即可。

## 可调参数（Stash 5.0+）

部分覆写把「因人而异」的值做成了表单，安装后在 Stash 的「覆写 → 详情 → 参数」里改，
改完 `Save & Apply` 立即生效；改回默认值会跟随作者后续更新。

| 覆写 | 参数 | 默认 |
| --- | --- | --- |
| 壹品仓 | `draw` 签到后抽奖次数（0-3） | 2 |
| 小度 去开屏 | `block_splash` 拦截开屏广告 | 开 |
| WeTalk | `video` 视频奖励次数（0-10） | 5 |

脚本侧统一用 `$argument` 读这些值（例如 `draw=2`），新增参数时先用
`python scripts/check_overrides.py` 验证声明与 `${args.x}` 引用是否对得上。

## paperclip 合集

44 条覆写（31 个 App + 13 个微信小程序）来自 MaYIHEI/paperclip，脚本地址直接指向上游
`refs/heads/main`，上游更新即生效；本仓库只维护覆写外壳，不复制脚本源码。

- 每条都有 `merge` 参数（默认关）：打开后该脚本不单独弹通知，改由「签到汇总」统一播报
- 「签到汇总」（`stash/summary.stoverride`，每天 11:30）读各脚本写进 `checkin_registry`
  的结果，一条通知看完今天成功/失败/需重抓
- 上游已归档的（CASETiFY、滔搏运动、小程序版驴充充）没导入；AgentRouter 要填账号密码，
  Stash 没有对应表单，也没导入
- 重新导入：`python scripts/import-paperclip.py --src <paperclip 本地路径>`

## 战报里有本仓库自己的脚本

「签到战报」原来只认 paperclip 那套 `checkin_registry` 协议，本仓库 QX 转来的脚本不会出现。
`scripts/add-report-hook.py` 在 29 个签到脚本开头注入了一小段钩子：包装 `$notify` /
`$notification.post`，跑完把结果写进 `<slug>_status` 并登记到 `checkin_registry`，脚本本身
的逻辑一行没动。

- 只是抓 Cookie/凭证的提示不算签到结果，只登记不写状态
- 判定：含「失效/过期/重新抓」记 `需重抓`，含「❌/失败/异常」记 `失败`，其余记 `成功`
- 重新注入：`python scripts/add-report-hook.py`（幂等，会顺便升 provider 的 ?vN）

## 已知差异

抓包分流、探针、调试类覆写（`capture-*`、`route-mitm`、`probe-*`、`min-probe`、`cron-test` 等）
不进仓库也不上导览页：它们会暴露内网地址和分流结构。这类文件只留在本地
`work/local-overrides/`，需要时在 Stash 里新建「本地覆写」粘进去。

- 黑料不打烊：3 条改 Accept-Encoding 的 request-header 无等价动作。
- YouTube：1 条 302 目标含正则捕获，已跳过。
- 哈啰：script-echo-response 无对应能力。
- 腾讯体育：一条 url-and-header 的附加请求头条件被简化为只看 URL。
- 美团：一条 host-wildcard 按 Stash 语法写出，是否支持需实测。

## 已验证实现

- 壹品仓：完整还原签名算法（md5 + 固定密钥），签到 / 领机会 / 抽奖全自动。
- 小度：开屏广告与会员推广横幅通过响应脚本清理；screenStyle=SHAKE 与广告同源，摇一摇一并消失。
- 微信 WeTalk：签名与视频奖励接口验证通过。
