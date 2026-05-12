# DIGIREPUBJP RED KOL & KOC Interactive Web

日语版的小红书 KOL & KOC 互动提案网页。

## 本地预览

```bash
cd red_kol_interactive_web
npm run preview
```

然后打开：

```text
http://127.0.0.1:4615/
```

## 内容

- 11 页日语互动网页
- PPT 页面高清图与原始账号素材
- MiniMax `speech-2.8-hd` 生成的逐页日语 HD 音频
- 点击 `音声再生` 可播放当前页音频，翻页后会切换到对应页音频

## 重新生成音频

现有 MP3 已提交，可直接播放。若需要重新生成音频，需要临时提供 `DASHSCOPE_API_KEY`：

```bash
cd red_kol_interactive_web
DASHSCOPE_API_KEY="..." npm run tts -- --force
```

不要将 API Key 写入仓库。
