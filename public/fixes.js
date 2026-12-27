// Small progressive enhancements that keep bulk attendance actions in-place.
document.addEventListener('click', (event) => {
  const button = event.target.closest('#mark-all');
  if (!button) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!state.attendance) return;
  state.attendance.students.forEach((student) => { student.status = 'present'; });
  document.querySelectorAll('.attendance-row').forEach((row) => {
    row.querySelectorAll('.status-button').forEach((statusButton) => {
      statusButton.classList.toggle('selected', statusButton.dataset.status === 'present');
    });
  });
  const summary = document.querySelector('.submit-summary');
  if (summary) summary.innerHTML = `<b>${state.attendance.students.length}/${state.attendance.students.length}</b><span>চিহ্নিত</span>`;
}, true);

// Student options in monthly reports are fetched lazily when that filter is shown.
const reportOptionObserver = new MutationObserver(() => {
  const select = document.getElementById('report-student');
  if (!select || select.dataset.loaded) return;
  select.dataset.loaded = 'loading';
  api('/api/students').then((students) => {
    const selected = select.value;
    select.innerHTML = '<option value="">সব শিক্ষার্থী</option>' + students.map((student) =>
      `<option value="${student.id}">${esc(student.name)} · ${esc(student.className)}</option>`
    ).join('');
    select.value = selected;
    select.dataset.loaded = 'true';
  }).catch(() => { select.dataset.loaded = ''; });
});
reportOptionObserver.observe(document.body, { childList: true, subtree: true });
