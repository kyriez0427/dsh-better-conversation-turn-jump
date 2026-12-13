# Better jump to prompt · 跳转按钮

<p align="center"><img src="icon.svg" width="72" height="72" alt="插件图标"></p>

一个 DeepSeek Harness 小插件：给对话加一对简单的**上下跳转**按钮——回到上一条提问，或者前进到下一条。

[English](README.md)

---

![轮次点阵上的上下跳转按钮](docs/preview.svg)

## 两个按钮

| | |
|---|---|
| `↑` | 跳回你的提问：第一下回到「你正在读的这一轮」的那条提问，继续按就往更早一条走。 |
| `↓` | 前进到下一条提问；已经是最后一条时，滚到会话底部。 |
| 滚轮 | 光标停在点阵上时，滚轮或两指滑动一次手势前进/后退一条。 |

走不动的方向会置灰。

触控板上也更好用：点阵上每条横条的命中区域只有 28×10，得瞄准；这两个按钮是 28×28，而且就在你视线落点的两端。

## 安装

需要 **DeepSeek Harness 0.3.0-rc.1**。

```sh
git clone https://github.com/kyriez0427/better-jump-to-prompt-buttons.git
```

然后在 Harness 里：**Plugins → Add plugin → 选择克隆下来的目录**。如果按钮没有马上出现，刷新一下页面。

卸载：**Plugins** 里对应条目点移除。

## 隐私

不发网络请求、不写存储、不做遥测。只读页面上元素的位置，不读消息正文。

## 许可

MIT
