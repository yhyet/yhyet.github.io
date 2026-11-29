# 添加笔记

在仓库根目录的 `_notes/` 下创建一个 Markdown 文件。文件名用简短的英文 slug，例如 `my-first-note.md`，访问地址为 `/notes/my-first-note/`。复制下面的示例，替换标题、日期、简介和正文。

```markdown
---
title_zh: "笔记标题"
title_en: "Note title"
summary_zh: "一句话摘要。"
summary_en: "A short summary."
date: 2026-11-28
content_lang: zh-CN
tags: ["持续学习", "论文精读"]
---

* 目录
{:toc}

## 背景

从这里开始写正文。

## 参考资料
```

- 标题和简介可以只填一种语言。界面会在另一种语言下显示已有文本，正文可自由选择语言。目录是可选的，删除 `* 目录` 和 `{:toc}` 即可。
- 默认归入「独立散记」，按日期倒序显示。同一个标签下的散记可一起筛选。
- 要加入专题，在两个 `---` 之间再加 `series: multimodal-continual-learning` 或 `series: self-improving-agents`，并用 `order: 10`、`order: 20` 等数字指定阅读顺序。
- 要新建专题，复制 `_note_series/` 下任意一个文件，修改文件名、`series_id`、中英文标题、简介和 `order`。笔记中的 `series` 对应这个 `series_id`。
- 提交到 GitHub Pages 的发布分支后，首页、专题目录和文章页会自动生成。

## 添加问答批注

在文章里选中一句话，点「复制批注指令」，然后把指令粘贴给能编辑网站项目的 AI。它会带上选中的原文和文件路径。可以把你的问答也贴过去，或让 AI 使用同一对话里的问答。

手动添加时，例如要给 `_notes/my-first-note.md` 中的一段文字加批注，保留原文并用 Markdown 链接标记：

```markdown
[选中的原文](#qa-my-question)
```

在 `_data/note_qa/my-first-note.yml` 加入：

```yaml
- id: my-question
  question: "这里写用户的问题"
  answer: |
    这里写答案。支持 **Markdown**、列表和代码块。
```

数据文件的文件名与笔记文件名相同，正文锚点用 `#qa-` 加上该条 `id`。每篇笔记内使用不同的 ID，建议用小写英文、数字和短横线。批注跟随 Markdown 里明确标记的文字，编辑段落时保留该链接即可。问答会随笔记公开，写入前可以检查内容。示例见 `_notes/cs336-01.md`。
