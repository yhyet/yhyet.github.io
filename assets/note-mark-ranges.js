const ignored = 'script, style, template, math, svg, details[id^="qa-"], [hidden]';
const contextLength = 32;

export function indexNote(note) {
  const walker = document.createTreeWalker(note, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      return node.length && !node.parentElement.closest(ignored)
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    }
  });
  const nodes = [];
  let text = '';
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const start = text.length;
    text += node.data;
    nodes.push({node, start, end: text.length});
  }
  return {nodes, text};
}

export function anchorFromRange(range, index) {
  let start, end;
  for (const part of index.nodes) {
    if (!range.intersectsNode(part.node)) continue;
    const from = part.start + (range.startContainer === part.node ? range.startOffset : 0);
    const to = range.endContainer === part.node ? part.start + range.endOffset : part.end;
    if (from >= to) continue;
    start ??= from;
    end = to;
  }
  if (start === undefined) return null;

  const raw = index.text.slice(start, end);
  const quote = raw.trim();
  if (!quote) return null;
  start += raw.indexOf(quote);
  end = start + quote.length;
  return {
    start,
    quote,
    prefix: index.text.slice(Math.max(0, start - contextLength), start),
    suffix: index.text.slice(end, end + contextLength)
  };
}

function matchingPosition(text, {start, quote, prefix, suffix}) {
  const contextScore = (position) =>
    Number(Boolean(prefix) && text.slice(Math.max(0, position - prefix.length), position) === prefix) +
    Number(Boolean(suffix) && text.startsWith(suffix, position + quote.length));

  const matches = [];
  for (let position = text.indexOf(quote); position >= 0; position = text.indexOf(quote, position + 1)) {
    matches.push({position, score: contextScore(position)});
  }
  if (matches.length === 1) return matches[0].position;
  matches.sort((a, b) => b.score - a.score);
  if (matches[0]?.score > (matches[1]?.score ?? 0)) return matches[0].position;

  // The original offset breaks a tie only while some surrounding text still agrees.
  const original = matches.find((match) => match.position === start);
  return original?.score > 0 && original.score === matches[0].score ? start : -1;
}

export function locateMarks(records, text) {
  return records.filter((record) => record.anchor?.quote).flatMap((record) => {
    const start = matchingPosition(text, record.anchor);
    return start < 0 ? [] : [{record, start, end: start + record.anchor.quote.length}];
  }).sort((a, b) => a.start - b.start || a.end - b.end);
}

export function paintMarks(note, records, editing) {
  note.querySelectorAll('[data-personal-mark]').forEach((mark) => mark.replaceWith(...mark.childNodes));
  note.normalize();
  const index = indexNote(note);
  const located = [];
  for (const part of locateMarks(records, index.text)) {
    if (part.start >= (located.at(-1)?.end ?? 0)) located.push(part);
  }

  const focusableIds = new Set();
  for (const {node, start, end} of index.nodes) {
    const parts = located.filter((part) => part.start < end && part.end > start);
    if (!parts.length) continue;
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const part of parts) {
      const from = Math.max(0, part.start - start);
      const to = Math.min(node.length, part.end - start);
      const record = part.record;
      const interactive = editing || Boolean(record.question || record.answer);

      fragment.append(node.data.slice(cursor, from));
      const mark = document.createElement('mark');
      mark.className = 'personal-note-mark';
      mark.dataset.personalMark = record.id;
      mark.dataset.color = record.color;
      mark.classList.toggle('is-underlined', record.underline);
      mark.classList.toggle('has-comment', Boolean(record.question || record.answer));
      mark.classList.toggle('is-interactive', interactive);
      mark.textContent = node.data.slice(from, to);
      if (interactive && !focusableIds.has(record.id) && !node.parentElement.closest('a, button')) {
        focusableIds.add(record.id);
        mark.tabIndex = 0;
        mark.setAttribute('role', 'button');
        mark.setAttribute('aria-label', `${editing ? '编辑标记' : '查看批注'}：${record.anchor.quote.replace(/\s+/g, ' ').slice(0, 90)}`);
      }
      fragment.append(mark);
      cursor = to;
    }
    fragment.append(node.data.slice(cursor));
    node.replaceWith(fragment);
  }
  return located;
}
