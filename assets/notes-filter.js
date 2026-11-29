(() => {
  const filters = document.getElementById('note-filters');
  const buttons = filters.querySelectorAll('button');
  const entries = Array.from(document.querySelectorAll('#standalone-notes .note-row'), (row) => ({
    row,
    tags: JSON.parse(row.dataset.tags) || []
  }));

  buttons.forEach((button) => {
    button.addEventListener('click', () => {
      const tag = button.dataset.tag;
      buttons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      entries.forEach((entry) => {
        entry.row.hidden = Boolean(tag) && !entry.tags.includes(tag);
      });
    });
  });
  filters.hidden = false;
})();
