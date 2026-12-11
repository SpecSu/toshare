# 音频署名 / Audio Credits

| 文件 | 曲名 | 作者 | 来源 | 许可证 | 用途 |
|---|---|---|---|---|---|
| day1.mp3 | Lasting Hope | Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Lasting%20Hope.mp3 | CC BY 4.0 | 白天 BGM（原声吉他） |
| day2.mp3 | Carefree | Kevin MacLeod (incompetech.com) | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Carefree.mp3 | CC BY 4.0 | 白天 BGM（原声吉他） |
| night.mp3 | Gymnopedie No 1 | Kevin MacLeod (incompetech.com)（Erik Satie 作曲） | https://incompetech.com/music/royalty-free/mp3-royaltyfree/Gymnopedie%20No%201.mp3 | CC BY 4.0 | 夜晚 BGM（独奏钢琴） |

署名文本（需在游戏内/发布页展示）：

> "Lasting Hope", "Carefree", "Gymnopedie No 1" by Kevin MacLeod (incompetech.com)
> Licensed under Creative Commons: By Attribution 4.0 License — http://creativecommons.org/licenses/by/4.0/

处理：ffmpeg 转 64 kbps / 44.1 kHz 立体声 MP3，首尾 1.5 s / 3 s 淡入淡出（循环与交叉淡化用）。

环境音（风声、树叶、鸟鸣、虫鸣、蛙声、溪流/水波）全部由 `src/core/audio.js` 程序化合成，无第三方素材。
