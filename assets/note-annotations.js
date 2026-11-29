function enableNoteAnnotations() {
  const note = document.getElementById('note-text');
  const tools = document.getElementById('annotation-tools');
  const hint = document.getElementById('annotation-hint');
  const fallback = document.getElementById('annotation-copy-fallback');
  const copy = document.getElementById('copy-annotation-prompt');
  let selectedText = '';

  function rememberSelection() {
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    if (fallback.contains(range.commonAncestorContainer)) return;
    selectedText = note.contains(range.commonAncestorContainer) ? selection.toString().trim() : '';
  }

  document.addEventListener('selectionchange', rememberSelection);
  copy.addEventListener('pointerdown', rememberSelection);
  copy.addEventListener('click', async () => {
    if (!selectedText) {
      hint.textContent = '请先选中一段笔记正文。';
      return;
    }

    const privateArticle = document.getElementById('private-note-gate');
    const destination = privateArticle
      ? `私有正文文件：cs336-private/正文/${privateArticle.dataset.chapter}.html`
      : `笔记文件：${tools.dataset.notePath}`;
    const instructions = privateArticle
      ? '如果选中的是私有正文，请在私有文件添加批注并重新打包密文。按 cs336-private/维护说明.md 操作，勿提交明文。若选中的是学习补充，请先核对它在原 Markdown 的位置。'
      : `请按 NOTES.md 的约定，在 ${tools.dataset.qaPath} 增加问答，并将原文标记为批注链接。`;
    const prompt = [
      '请在这个个人主页项目里添加一条笔记问答批注。',
      destination,
      `选中的原文：${JSON.stringify(selectedText)}`,
      '问题：[填入我的问题，或使用本对话中我针对这段原文提出的问题]。',
      '答案：[填入答案，或整理本对话中与该问题对应的回答]。',
      instructions,
      '如果原文有多处匹配，请先确认位置。'
    ].join('\n');

    try {
      await navigator.clipboard.writeText(prompt);
      fallback.hidden = true;
      hint.textContent = '已复制，可粘贴给能编辑项目的 AI。';
    } catch {
      fallback.value = prompt;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      hint.textContent = '请复制文本框中的指令。';
    }
  });
  tools.hidden = false;

  const preview = document.getElementById('qa-preview');
  if (!preview) return;
  const previewQuestion = preview.querySelector('.qa-preview-question');
  const previewAnswer = preview.querySelector('.qa-preview-answer');
  let activeLink;
  let hideTimer;

  function hidePreview() {
    window.clearTimeout(hideTimer);
    if (activeLink) activeLink.removeAttribute('aria-describedby');
    activeLink = undefined;
    preview.hidden = true;
  }

  function queueHide() {
    window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(hidePreview, 180);
  }

  function positionPreview() {
    if (!activeLink) return;
    const margin = 12;
    const gap = 6;
    const anchor = activeLink.getBoundingClientRect();
    if (anchor.bottom < 0 || anchor.top > window.innerHeight) {
      hidePreview();
      return;
    }
    const spaceBelow = window.innerHeight - anchor.bottom - margin - gap;
    const spaceAbove = anchor.top - margin - gap;
    const placeBelow = spaceBelow >= Math.min(preview.scrollHeight, 280) || spaceBelow >= spaceAbove;
    preview.style.maxHeight = `${Math.min(320, Math.max(0, placeBelow ? spaceBelow : spaceAbove))}px`;
    const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - preview.offsetWidth - margin));
    const top = placeBelow ? anchor.bottom + gap : anchor.top - gap - preview.offsetHeight;
    preview.style.left = `${left}px`;
    preview.style.top = `${top}px`;
  }

  function showPreview(link, details) {
    hidePreview();
    activeLink = link;
    previewQuestion.textContent = details.querySelector('.qa-question').textContent;
    const answer = details.querySelector('.qa-answer').cloneNode(true);
    answer.querySelectorAll('[id]').forEach((element) => element.removeAttribute('id'));
    answer.querySelectorAll('a').forEach((element) => element.replaceWith(...element.childNodes));
    previewAnswer.replaceChildren(...answer.childNodes);
    preview.hidden = false;
    preview.scrollTop = 0;
    link.setAttribute('aria-describedby', preview.id);
    positionPreview();
  }

  const annotationByHash = new Map();
  note.querySelectorAll('a[href^="#qa-"]').forEach((link) => {
    const hash = link.getAttribute('href');
    const details = document.getElementById(hash.slice(1));
    if (!(details instanceof HTMLDetailsElement)) return;
    annotationByHash.set(hash, details);
    link.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch') showPreview(link, details);
    });
    link.addEventListener('pointerleave', () => {
      if (activeLink === link && document.activeElement !== link) queueHide();
    });
    link.addEventListener('focus', () => showPreview(link, details));
    link.addEventListener('blur', () => {
      if (activeLink === link) queueHide();
    });
    link.addEventListener('click', () => {
      hidePreview();
      details.open = true;
      details.querySelector('summary').focus({ preventScroll: true });
    });
  });

  function openLinkedAnnotation() {
    const details = annotationByHash.get(window.location.hash);
    if (details) details.open = true;
  }

  preview.addEventListener('pointerenter', () => window.clearTimeout(hideTimer));
  preview.addEventListener('pointerleave', () => {
    if (document.activeElement !== activeLink) queueHide();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && activeLink) hidePreview();
  });
  window.addEventListener('hashchange', openLinkedAnnotation);
  window.addEventListener('resize', positionPreview);
  window.addEventListener('scroll', positionPreview, { passive: true });
  openLinkedAnnotation();
}

if (document.getElementById('private-note-gate')) {
  document.addEventListener('private-note-unlocked', enableNoteAnnotations, { once: true });
} else {
  enableNoteAnnotations();
}
