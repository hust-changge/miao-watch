# 喵王别眨眼

**[立即试玩](https://hust-changge.github.io/miao-watch/)**　·　[保存二维码](https://hust-changge.github.io/miao-watch/qr.png)　·　[分享海报](https://hust-changge.github.io/miao-watch/share.png)　·　[实战演示](喵王别眨眼-玩法演示.mp4)

<p align="center"><a href="https://hust-changge.github.io/miao-watch/"><img src="喵王别眨眼-扫码游玩.png" width="370" alt="喵王别眨眼。扫码或点图进入海港，捞鱼、招弓手、开炮。"></a></p>

望远镜对准哪只猫，哪只猫才开工。鼠海盗冲进海湾时，你会先喊醒谁？

## 第一局

1. 点 **捞鱼**，等鲜鱼增加到 6 条。
2. 点 **招弓手**，等第一只弓手站上码头。它会自动射箭。
3. 点 **开炮**。三个岗位各完成一次工作就能召唤锦鲤，击退整排敌船。
4. 每波结束选一份补给。守住五波，解锁下一片海域和无尽远航。

手机可点按或滑动换岗。电脑可用数字键 `1`、`2`、`3`，空格暂停，`S` 切换倍速。浏览器使用本地存档。

## 工程和成品

| 文件 | 用法 |
| --- | --- |
| [微信小游戏工程](喵王别眨眼/) | 用微信开发者工具直接导入此目录。当前为游客 AppID，上传微信前需改成自己的小游戏 AppID |
| [微信工程包](喵王别眨眼-微信小游戏.zip) | 解压后导入包含 `game.js` 的目录 |
| [离线试玩](喵王别眨眼-点我试玩.html) | 下载 HTML 后用浏览器打开，无需启动服务器 |
| [玩法与解锁](喵王别眨眼-开发资料/先看这里.md) | 关卡、造型、操作和手机试玩说明 |
| [开发与测试](喵王别眨眼-开发资料/开发与测试说明.md) | 代码结构、资源生成、平衡测试、构建和发布步骤 |

## 构建和验证

使用 Node.js 22.12 或更高版本、npm 和 Chrome 或 Edge。在仓库根目录运行以下 PowerShell 命令。

```powershell
Set-Location "喵王别眨眼-开发资料"
npm.cmd ci
npm.cmd run build
npm.cmd test
npm.cmd run test:browser
npm.cmd run pack:game
npm.cmd run pages
```

`main` 保存微信源码、工具和交付文件。GitHub Pages 从 `gh-pages` 根目录公开提供网页、图标和扫码图片。运行 `npm.cmd run pages` 在仓库根目录的 `dist` 中生成这些文件并校验二维码。线上部署完成后，可用 `npm.cmd run test:pages` 验证已发布的版本和触控流程。

## 代码许可与素材范围

[MIT + NO CLAUDE（MITNC-1.0）](./LICENSE) 是一份源码可见许可，仅适用于 hust-changge 拥有版权且有权授权的原创代码。符合许可条件的使用者可商用，复制、修改和分发时须遵守声明保留和第 2 节的传递要求。

第 2 节排除 Anthropic、其关联方及该节定义的其他主体和系统。独立使用者可按第 2(c) 节为自身与 Anthropic 无关的目的选择工具，这不会赋予 Anthropic 或其关联方使用作品的权利。

美术、图片、字体与字形、音效、音乐、其他音视频、文档、文案、数据等素材以及第三方软件和依赖均不在本许可范围内，即使已嵌入代码或随包分发。既有许可、声明和此前授予的权利继续有效。局域网试玩工具中的 qrcode-generator 沿用其 [MIT 许可](喵王别眨眼-开发资料/手机试玩/QR-LICENSE.txt)。
