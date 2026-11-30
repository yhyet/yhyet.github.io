import {anchorFromRange, indexNote, locateMarks, paintMarks} from './note-mark-ranges.js';

function enableMarkEditor() {
  const get = (id) => document.getElementById(id);
  const note = get('note-text');
  const bar = get('note-modebar');
  const readMode = get('note-read-mode');
  const editMode = get('note-edit-mode');
  const actions = get('note-edit-actions');
  const comment = get('note-add-comment');
  const status = get('note-selection-status');
  const styleButtons = Array.from(actions.querySelectorAll('[data-mark-style]'));
  const dialog = get('note-mark-dialog');
  const form = get('note-mark-form');
  const view = get('note-mark-view');
  const close = get('note-mark-close');
  const remove = get('note-mark-remove');
  const formStatus = get('note-mark-form-status');
  const questionInput = get('note-mark-question-input');
  const answerInput = get('note-mark-answer-input');
  const questionView = get('note-mark-question');
  const answerView = get('note-mark-answer');
  const storageKey = `huiyu-note-marks:v1:${get('annotation-tools').dataset.notePath}`;
  const selectionHint = '选中正文来标记，或点已有标记来编辑。改动保存在此浏览器。';
  const legacyLinks = new Map();
  const legacyNotes = new Map();
  let editing = false;
  let records = [];
  let positioned = [];
  let selected = null;
  let draft = null;
  let selectionFrame = 0;

  for (const link of note.querySelectorAll('a[href^="#qa-"]')) {
    const id = link.hash.slice(1);
    const details = get(id);
    const question = details?.querySelector('.qa-question');
    const answer = details?.querySelector('.qa-answer');
    if (!question || !answer) continue;
    legacyLinks.set(link, id);
    if (!legacyNotes.has(id)) {
      legacyNotes.set(id, {
        question,
        answer,
        originalAnswer: answer.cloneNode(true),
        base: {
          id: `source:${id}`,
          legacyId: id,
          color: '',
          underline: true,
          question: question.textContent.trim(),
          answer: answer.textContent.trim()
        }
      });
    }
  }

  function readRecords() {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    if (!Array.isArray(data)) throw new Error('无法读取已有标记。');
    return data;
  }

  function render() {
    const overrides = new Map(records.filter((record) => record.legacyId).map((record) => [record.legacyId, record]));
    for (const [id, entry] of legacyNotes) {
      const record = overrides.get(id) ?? entry.base;
      entry.question.textContent = record.question;
      const plain = record.answer !== entry.base.answer;
      entry.answer.classList.toggle('note-mark-plain', plain);
      entry.answer.replaceChildren(...(plain ? [record.answer] : entry.originalAnswer.cloneNode(true).childNodes));
    }
    for (const [link, id] of legacyLinks) {
      const record = overrides.get(id);
      link.classList.toggle('has-personal-style', Boolean(record));
      link.dataset.color = record?.color ?? '';
      link.classList.toggle('is-underlined', record?.underline ?? false);
    }
    positioned = paintMarks(note, records, editing);
  }

  function getRecord(target) {
    if (!target) return null;
    if (target.id) return records.find((record) => record.id === target.id) ?? (target.legacyId ? legacyNotes.get(target.legacyId)?.base : null);
    return null;
  }

  function updateActions(message = selectionHint) {
    const record = getRecord(selected);
    for (const button of styleButtons) {
      const style = button.dataset.markStyle;
      button.disabled = !selected;
      button.setAttribute('aria-pressed', String(Boolean(style === 'underline' ? record?.underline : record?.color === style)));
    }
    comment.disabled = !selected;
    status.textContent = message;
  }

  function rememberSelection() {
    if (!editing || dialog.open) return;
    const selection = document.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return;
    const range = selection.getRangeAt(0);
    if (!note.contains(range.commonAncestorContainer)) return;

    const anchor = anchorFromRange(range, indexNote(note));
    selected = null;
    if (!anchor) {
      updateActions('请选中一段正文。');
      return;
    }
    for (const [link, id] of legacyLinks) {
      if (!range.intersectsNode(link)) continue;
      if (link.contains(range.commonAncestorContainer) || anchor.quote === link.textContent.trim()) {
        selected = {id: legacyNotes.get(id).base.id, legacyId: id, quote: link.textContent.trim()};
        updateActions('已选中已有批注。');
        return;
      }
      updateActions('选区跨过已有批注。请缩小选区，或点标记编辑。');
      return;
    }

    const end = anchor.start + anchor.quote.length;
    const overlap = positioned.filter((item) => item.start < end && item.end > anchor.start);
    if (overlap.length === 1 && overlap[0].start === anchor.start && overlap[0].end === end) {
      selected = {id: overlap[0].record.id, anchor};
    } else if (!overlap.length) {
      selected = {anchor};
    }
    updateActions(selected ? '已选中文字，可以添加标记或批注。' : '选区与已有标记重叠。请缩小选区，或点标记编辑。');
  }

  function setMode(nextEditing) {
    if (editing === nextEditing) return;
    editing = nextEditing;
    selected = null;
    readMode.setAttribute('aria-pressed', String(!editing));
    editMode.setAttribute('aria-pressed', String(editing));
    actions.hidden = !editing;
    updateActions();
    rememberSelection();
    render();
  }

  function persist(record, erase = false) {
    if (!editing) return false;
    try {
      const next = readRecords().filter((item) => item.id !== record.id);
      if (!erase && record.anchor) {
        const entries = locateMarks([...next, record], indexNote(note).text);
        const target = entries.find((part) => part.record === record);
        if (!target || entries.some((part) => part !== target && part.start < target.end && part.end > target.start)) {
          showError('这段标记已变动。请重新选中文字后再试。');
          return false;
        }
      }
      if (!erase) next.push(record);
      localStorage.setItem(storageKey, JSON.stringify(next));
      records = next;
    } catch {
      showError('此浏览器暂时无法保存批注。');
      return false;
    }

    document.getSelection()?.removeAllRanges();
    render();
    updateActions(erase ? '已移除标记。' : '已保存到此浏览器。');
    return true;
  }

  function showError(message) {
    if (dialog.open) formStatus.textContent = message;
    else updateActions(message);
  }

  function newRecord(anchor) {
    return {id: crypto.randomUUID(), anchor, color: '', underline: false, question: '', answer: ''};
  }

  function changeStyle(style) {
    if (!editing || !selected) return;
    const record = {...(getRecord(selected) ?? newRecord(selected.anchor))};
    if (style === 'underline') record.underline = !record.underline;
    else record.color = record.color === style ? '' : style;
    const erase = !record.legacyId && !record.color && !record.underline && !record.question && !record.answer;
    if (persist(record, erase)) {
      selected = {...selected, id: erase ? undefined : record.id};
      updateActions(erase ? '已移除标记。' : '已保存到此浏览器。');
    }
  }

  function openDialog(target) {
    if (dialog.open) return;
    const record = getRecord(target);
    if (!editing && (!record || (!record.question && !record.answer))) return;
    const quote = target.quote ?? record?.anchor?.quote ?? target.anchor?.quote ?? '';
    get('note-mark-quote').textContent = quote.trim();
    get('note-mark-dialog-title').textContent = editing ? '编辑标记与批注' : '问答批注';
    form.hidden = !editing;
    view.hidden = editing;
    formStatus.textContent = '';

    if (editing) {
      draft = record ?? {...newRecord(target.anchor), underline: true};
      const inputs = form.elements;
      inputs.namedItem('color').value = draft.color;
      inputs.namedItem('underline').checked = draft.underline;
      questionInput.value = draft.question;
      answerInput.value = draft.answer;
      remove.hidden = !records.some((item) => item.id === draft.id);
      remove.textContent = draft.legacyId ? '恢复原批注' : '移除标记';
    } else {
      const legacy = legacyNotes.get(record.legacyId);
      questionView.hidden = !record.question;
      questionView.textContent = record.question;
      answerView.hidden = !record.answer;
      answerView.classList.toggle('note-mark-plain', !legacy || legacy.answer.classList.contains('note-mark-plain'));
      answerView.replaceChildren(...(legacy ? legacy.answer.cloneNode(true).childNodes : [record.answer]));
      answerView.querySelectorAll('[id]').forEach((item) => item.removeAttribute('id'));
    }
    dialog.showModal();
  }

  function markerTarget(element) {
    const mark = element.closest('[data-personal-mark]');
    if (mark) return {id: mark.dataset.personalMark};
    const link = element.closest('a[href^="#qa-"]');
    const id = legacyLinks.get(link);
    return id ? {id: legacyNotes.get(id).base.id, legacyId: id, quote: link.textContent.trim()} : null;
  }

  readMode.addEventListener('click', () => setMode(false));
  editMode.addEventListener('click', () => setMode(true));
  document.addEventListener('selectionchange', () => {
    if (!editing || selectionFrame) return;
    selectionFrame = requestAnimationFrame(() => {
      selectionFrame = 0;
      rememberSelection();
    });
  });
  actions.addEventListener('pointerdown', rememberSelection);
  note.addEventListener('pointerdown', () => {
    if (!editing) return;
    selected = null;
    updateActions();
  });
  styleButtons.forEach((button) => button.addEventListener('click', () => changeStyle(button.dataset.markStyle)));
  comment.addEventListener('click', () => {
    if (editing && selected) openDialog(selected);
  });

  note.addEventListener('click', (event) => {
    const target = markerTarget(event.target);
    if (!target) return;
    const selection = document.getSelection();
    const selecting = !selection.isCollapsed && note.contains(selection.getRangeAt(0).commonAncestorContainer);
    const record = getRecord(target);
    if (selecting || editing || record?.question || record?.answer) {
      event.preventDefault();
      event.stopPropagation();
      if (!selecting) openDialog(target);
    }
  }, true);
  note.addEventListener('keydown', (event) => {
    if (!event.target.matches('[data-personal-mark][role="button"]') || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    openDialog(markerTarget(event.target));
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => { draft = null; });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!editing || !draft) return;
    const record = {
      ...draft,
      color: form.elements.namedItem('color').value,
      underline: form.elements.namedItem('underline').checked,
      question: questionInput.value.trim(),
      answer: answerInput.value.replace(/\s+$/, '')
    };
    if (!record.legacyId && !record.color && !record.underline && !record.question && !record.answer) {
      showError('请选择标记样式，或填写一条批注。');
      return;
    }
    if (persist(record)) dialog.close();
  });
  remove.addEventListener('click', () => {
    if (draft && persist(draft, true)) {
      selected = null;
      updateActions(draft.legacyId ? '已恢复原批注。' : '已移除标记。');
      dialog.close();
    }
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    loadMarks();
  });

  function loadMarks() {
    try {
      records = readRecords();
    } catch {
      updateActions('此浏览器暂时无法读取个人标记。');
      return;
    }
    render();
  }

  bar.hidden = false;
  loadMarks();
}

if (document.getElementById('private-note-reader')?.hidden) {
  document.addEventListener('private-note-unlocked', enableMarkEditor, {once: true});
} else {
  enableMarkEditor();
}
