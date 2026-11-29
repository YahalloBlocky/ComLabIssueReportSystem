document.getElementById('hdr').innerHTML = headerHtml('Student');
const f = document.getElementById('f'), msg = document.getElementById('msg');
let me;
(async () => {
  me = await requirePage(['Student', 'Instructor']); if (!me) return;
  document.querySelector('#hdr .sub').textContent = me.role;
  try {
    const l = await api('GET', '/api/lookups');
    f.laboratoryId.innerHTML = '<option value="">-- Choose a laboratory --</option>' +
      l.laboratories.map(x => `<option value="${x.laboratoryId}">${esc(x.labName)} (${esc(x.building)} ${esc(x.roomNumber)})</option>`).join('');
    f.categoryId.innerHTML = '<option value="">-- Choose a type --</option>' + l.categories.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    resetComputers();
  } catch (e) { showMsg(msg, 'error', e.message); }
})();
function resetComputers() { f.computerId.innerHTML = '<option value="">-- Choose a computer --</option>'; }
f.laboratoryId.addEventListener('change', async () => {
  resetComputers(); if (!f.laboratoryId.value) return;
  try {
    const cs = await api('GET', `/api/laboratories/${f.laboratoryId.value}/computers`);
    f.computerId.innerHTML += cs.map(c => `<option value="${c.computerId}">${esc(c.unitLabel)}</option>`).join('');
  } catch (e) { showMsg(msg, 'error', e.message); }
});
f.addEventListener('submit', async e => {
  e.preventDefault(); hideMsg(msg); showFieldErrors(f, null);
  const b = { laboratoryId: +f.laboratoryId.value || null, computerId: +f.computerId.value || null, categoryId: +f.categoryId.value || null,
    description: f.description.value.trim() };
  const errs = {};
  if (!b.laboratoryId) errs.laboratoryId = 'Choose a laboratory.';
  if (!b.computerId) errs.computerId = 'Choose a computer.';
  if (!b.categoryId) errs.categoryId = 'Choose a category.';
  if (b.description.length < 10) errs.description = 'Use 10 to 2000 characters.';
  if (Object.keys(errs).length) return showFieldErrors(f, errs);
  if (!await confirmBox('Submit this report to the laboratory technician?', 'Yes, submit')) return;
  try {
    const d = await api('POST', '/api/issues', b);
    showMsg(msg, 'ok', `Thank you! Your report was sent. Reference number: ${d.issue.referenceNo}`);
    f.reset(); resetComputers();
  } catch (err) { showMsg(msg, 'error', err.message); showFieldErrors(f, err.fieldErrors); }
});
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
  document.getElementById('tab-new').classList.toggle('hidden', t.dataset.tab !== 'new');
  document.getElementById('tab-mine').classList.toggle('hidden', t.dataset.tab !== 'mine');
  if (t.dataset.tab === 'mine') loadMine();
}));
async function loadMine() {
  const body = document.getElementById('mineBody'), em = document.getElementById('mineMsg');
  hideMsg(em);
  try {
    const rows = await api('GET', '/api/issues/mine');
    document.getElementById('mineEmpty').classList.toggle('hidden', rows.length > 0);
    body.innerHTML = rows.map(r => `<tr class="click" data-id="${r.reportId}"><td data-label="Reference">${esc(r.referenceNo)}</td><td data-label="Problem"><b>${esc(r.category)}</b><br><span class="muted">${esc(snippet(r.description))}</span></td>
      <td data-label="Laboratory">${esc(r.laboratoryName)}${r.computerLabel ? ' / ' + esc(r.computerLabel) : ''}</td><td data-label="Status">${statusBadge(r.status)}</td><td data-label="Priority">${priorityBadge(r.priority)}</td><td data-label="Submitted">${fmtDate(r.createdAt)}</td></tr>`).join('');
    body.querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => openDetail(tr.dataset.id)));
  } catch (e) { showMsg(em, 'error', e.message); }
}
async function openDetail(id) {
  const dlg = document.getElementById('dlg');
  try {
    const d = await api('GET', '/api/issues/' + id), i = d.issue;
    dlg.innerHTML = detailHtml(d) + '<div style="text-align:right"><button class="btn ghost" id="closeDlg">Close</button></div>';
    dlg.showModal(); document.getElementById('closeDlg').onclick = () => dlg.close();
  } catch (e) { alert(e.message); }
}
