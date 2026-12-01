document.getElementById('hdr').innerHTML = headerHtml('Admin (Laboratory Technician)');
const $ = id => document.getElementById(id);
const gm = $('globalMsg');
let lookups;
function fail(e) { showMsg(gm, 'error', e.message); window.scrollTo(0, 0); }
(async () => {
  if (!await requirePage(['Admin'])) return;
  try {
    lookups = await api('GET', '/api/lookups');
    const opt = (a, first) => `<option value="">${first}</option>` + a.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
    $('fStatus').innerHTML = opt(lookups.statuses.filter(s => s.name !== 'Pending' && s.name !== 'Disapproved'), 'All');
    $('fPriority').innerHTML = opt(lookups.priorities, 'All');
    $('fCategory').innerHTML = opt(lookups.categories, 'All');
    loadDash(); refreshApCount();
  } catch (e) { fail(e); }
})();
document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
  hideMsg(gm);
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
  ['dash', 'approval', 'reports', 'disapproved', 'labs', 'pcs', 'users'].forEach(n => $('tab-' + n).classList.toggle('hidden', n !== t.dataset.tab));
  ({ dash: loadDash, approval: loadApproval, reports: loadReports, disapproved: loadDisapproved, labs: loadLabs, pcs: loadPcs, users: loadUsers })[t.dataset.tab]();
}));

// ---------- dashboard
function bars(items) {
  const max = Math.max(1, ...items.map(i => i.count));
  return '<div class="bars">' + items.map(i => `<div class="bar-row"><span class="bar-label">${esc(i.label)}</span>
    <div class="bar-track">${i.count > 0 ? `<div class="bar" style="width:${Math.max(4, Math.round(i.count / max * 100))}%"></div>` : ''}</div><b class="bar-n">${i.count}</b></div>`).join('') + '</div>';
}
async function loadDash() {
  try {
    const d = await api('GET', '/api/admin/dashboard');
    $('tab-dash').innerHTML = `<div class="stats"><div class="stat stat-total"><b>${d.totalReports}</b>Total reports</div><div class="stat stat-open"><b>${d.openReports}</b>Open</div>
      <div class="stat stat-resolved"><b>${d.resolvedReports}</b>Resolved</div><div class="stat stat-warn"><b>${d.unprioritizedReports}</b>Awaiting approval</div></div>
      <div class="grid2"><div class="card"><h2>By status</h2>${bars(d.byStatus)}</div><div class="card"><h2>By priority</h2>${bars(d.byPriority)}</div>
      <div class="card"><h2>By problem</h2>${bars(d.byCategory)}</div><div class="card"><h2>By laboratory</h2>${bars(d.byLaboratory)}</div></div>
      <div class="card table-wrap"><h2>Latest reports</h2><table><thead><tr><th>Reference</th><th>Problem</th><th>Status</th><th>Priority</th><th>Submitted</th></tr></thead><tbody>
      ${d.recentReports.map(r => `<tr><td data-label="Reference">${esc(r.referenceNo)}</td><td data-label="Problem">${esc(r.category)}</td><td data-label="Status">${statusBadge(r.status)}</td><td data-label="Priority">${priorityBadge(r.priority)}</td><td data-label="Submitted">${fmtDate(r.createdAt)}</td></tr>`).join('')}</tbody></table></div>`;
  } catch (e) { fail(e); }
}

// ---------- approval
const pendingId = () => lookups.statuses.find(s => s.name === 'Pending').id;
async function refreshApCount() {
  try {
    const rows = await api('GET', '/api/admin/issues?statusId=' + pendingId());
    const c = $('apCount'); c.textContent = rows.length; c.classList.toggle('hidden', rows.length === 0);
    return rows;
  } catch (e) { return []; }
}
async function loadApproval() {
  try {
    const rows = await refreshApCount();
    $('apEmpty').classList.toggle('hidden', rows.length > 0);
    $('apBody').innerHTML = rows.map(r => `<tr class="click" data-id="${r.reportId}"><td data-label="Reference">${esc(r.referenceNo)}</td>
      <td data-label="Problem"><b>${esc(r.category)}</b><br><span class="muted">${esc(snippet(r.description))}</span></td>
      <td data-label="Reporter">${esc(r.reporterName)}<br><span class="muted">${esc(r.reporterRole)}</span></td><td data-label="Location">${esc(r.laboratoryName)}${r.computerLabel ? ' / ' + esc(r.computerLabel) : ''}</td>
      <td data-label="Submitted">${fmtDate(r.createdAt)}</td></tr>`).join('');
    $('apBody').querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => openManage(tr.dataset.id)));
  } catch (e) { fail(e); }
}

// ---------- reports
$('fGo').addEventListener('click', loadReports);
async function loadLabSelect(sel, first) {
  const labs = await api('GET', '/api/admin/laboratories');
  sel.innerHTML = (first ? `<option value="">${first}</option>` : '') + labs.map(l => `<option value="${l.laboratoryId}">${esc(l.labName)}${l.active ? '' : ' (inactive)'}</option>`).join('');
  return labs;
}
async function loadReports() {
  try {
    if ($('fLab').options.length === 0) await loadLabSelect($('fLab'), 'All');
    const p = new URLSearchParams(); p.set('excludeStatusId', pendingId());
    [['statusId', 'fStatus'], ['priorityId', 'fPriority'], ['categoryId', 'fCategory'], ['laboratoryId', 'fLab'], ['q', 'fq']]
      .forEach(([k, id]) => { if ($(id).value.trim() !== '') p.set(k, $(id).value.trim()); });
    const rows = (await api('GET', '/api/admin/issues?' + p)).filter(r => r.status !== 'Disapproved');
    $('repEmpty').classList.toggle('hidden', rows.length > 0);
    $('repBody').innerHTML = rows.map(r => `<tr class="click" data-id="${r.reportId}"><td data-label="Reference">${esc(r.referenceNo)}</td><td data-label="Problem">${esc(r.category)}</td>
      <td data-label="Reporter">${esc(r.reporterName)}<br><span class="muted">${esc(r.reporterRole)}</span></td><td data-label="Location">${esc(r.laboratoryName)}${r.computerLabel ? ' / ' + esc(r.computerLabel) : ''}</td>
      <td data-label="Details">${esc(snippet(r.description, 50))}</td><td data-label="Status">${statusBadge(r.status)}</td><td data-label="Priority">${priorityBadge(r.priority)}</td><td data-label="Submitted">${fmtDate(r.createdAt)}</td></tr>`).join('');
    $('repBody').querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => openManage(tr.dataset.id)));
  } catch (e) { fail(e); }
}
async function loadDisapproved() {
  try {
    const rows = await api('GET', '/api/admin/issues?statusId=' + lookups.statuses.find(s => s.name === 'Disapproved').id);
    $('disEmpty').classList.toggle('hidden', rows.length > 0);
    $('disBody').innerHTML = rows.map(r => `<tr class="click" data-id="${r.reportId}"><td data-label="Reference">${esc(r.referenceNo)}</td>
      <td data-label="Problem">${esc(r.category)}</td>
      <td data-label="Reporter">${esc(r.reporterName)}<br><span class="muted">${esc(r.reporterRole)}</span></td><td data-label="Location">${esc(r.laboratoryName)}${r.computerLabel ? ' / ' + esc(r.computerLabel) : ''}</td>
      <td data-label="Details">${esc(snippet(r.description, 50))}</td><td data-label="Submitted">${fmtDate(r.createdAt)}</td></tr>`).join('');
    $('disBody').querySelectorAll('tr').forEach(tr => tr.addEventListener('click', () => openManage(tr.dataset.id)));
  } catch (e) { fail(e); }
}
async function openManage(id) {
  const dlg = $('dlg');
  try {
    const d = await api('GET', '/api/issues/' + id), i = d.issue;
    const st = n => lookups.statuses.find(s => s.name === n).id;
    const final = i.status === 'Resolved' || i.status === 'Disapproved', pending = i.status === 'Pending';
    const prOpts = (sel, first) => (first ? `<option value="">${first}</option>` : '') + lookups.priorities.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
    let form = '';
    if (final) {
      form = `<div class="alert ok">This report is ${esc(i.status)} and can no longer be changed.</div>`;
    } else if (pending) {
      form = `<h3>Review this report</h3><form id="mf" novalidate>
        <label>Priority (required to approve)</label><select name="priorityId">${prOpts(null, '-- Choose a priority --')}</select>
        <label>Remarks / reason (required to disapprove)</label><textarea name="remarks" maxlength="255" placeholder="e.g. Duplicate or not a computer problem"></textarea>
        <div id="mm" class="alert error hidden"></div>
        <div class="confirm-actions"><button type="button" class="btn danger" id="btnNo">Disapprove</button><button type="button" class="btn" id="btnYes">Approve</button></div></form>`;
    } else {
      const next = i.status === 'Approved' ? ['In Progress', 'Resolved'] : ['Resolved'];
      const opts = `<option value="${i.statusId}" selected>${esc(i.status)} (current)</option>` + next.map(n => `<option value="${st(n)}">${esc(n)}</option>`).join('');
      form = `<h3>Manage this report</h3><form id="mf" novalidate><div class="row"><div><label>Status (can only move forward)</label><select name="statusId">${opts}</select></div>
        <div><label>Priority</label><select name="priorityId">${prOpts(i.priorityId, '')}</select></div></div>
        <label>Remarks (optional)</label><input name="remarks" maxlength="255" placeholder="e.g. Waiting for a part">
        <div id="actBox" class="hidden"><label>Action taken (required to resolve)</label><textarea name="actionTaken" maxlength="2000" placeholder="e.g. Replaced the keyboard"></textarea></div>
        <div id="mm" class="alert error hidden"></div><button class="btn">Save changes</button></form>`;
    }
    dlg.innerHTML = detailHtml(d) + form + '<div style="text-align:right;margin-top:10px"><button class="btn ghost" id="closeDlg">Close</button></div>';
    dlg.showModal(); $('closeDlg').onclick = () => dlg.close();
    const mf = $('mf'); if (!mf) return;
    const send = async body => {
      try { await api('PATCH', '/api/admin/issues/' + id, body); dlg.close(); refreshApCount(); loadActive(); }
      catch (err) { showMsg($('mm'), 'error', err.message); }
    };
    if (pending) {
      $('btnYes').onclick = async () => {
        hideMsg($('mm'));
        if (!mf.priorityId.value) return showMsg($('mm'), 'error', 'Choose a priority before approving.');
        if (!await confirmBox('Approve this report with ' + mf.priorityId.options[mf.priorityId.selectedIndex].text + ' priority?', 'Yes, approve')) return;
        send({ statusId: st('Approved'), priorityId: +mf.priorityId.value, remarks: mf.remarks.value.trim() });
      };
      $('btnNo').onclick = async () => {
        hideMsg($('mm'));
        if (!mf.remarks.value.trim()) return showMsg($('mm'), 'error', 'Write the reason for disapproving this report.');
        if (!await confirmBox('Disapprove this report? The reporter will see your reason. This cannot be undone.', 'Yes, disapprove', true)) return;
        send({ statusId: st('Disapproved'), remarks: mf.remarks.value.trim() });
      };
      return;
    }
    mf.statusId.addEventListener('change', () => $('actBox').classList.toggle('hidden', +mf.statusId.value !== st('Resolved')));
    mf.addEventListener('submit', async e => {
      e.preventDefault(); hideMsg($('mm'));
      const body = { statusId: +mf.statusId.value, priorityId: mf.priorityId.value === '' ? null : +mf.priorityId.value,
        remarks: mf.remarks.value.trim(), actionTaken: mf.actionTaken ? mf.actionTaken.value.trim() : '' };
      if (body.statusId === st('Resolved') && !body.actionTaken) return showMsg($('mm'), 'error', 'Describe the action taken before resolving.');
      const res = body.statusId === st('Resolved');
      if (!await confirmBox(res ? 'Mark this report as Resolved? It can no longer be changed afterwards.' : 'Save the changes to this report?', res ? 'Yes, resolve' : 'Yes, save')) return;
      send(body);
    });
  } catch (e) { fail(e); }
}
function loadActive() { const t = document.querySelector('.tab.active').dataset.tab; if (t === 'approval') loadApproval(); else if (t === 'reports') loadReports(); else if (t === 'disapproved') loadDisapproved(); else if (t === 'dash') loadDash(); }

// ---------- laboratories
const labForm = $('labForm');
function clearLab() { labForm.reset(); labForm.id.value = ''; $('labFormTitle').textContent = 'Add a laboratory'; showFieldErrors(labForm, null); hideMsg($('labMsg')); }
$('labCancel').onclick = clearLab;
async function loadLabs() {
  try {
    const labs = await api('GET', '/api/admin/laboratories');
    $('labBody').innerHTML = labs.map(l => `<tr><td data-label="Name">${esc(l.labName)}</td><td data-label="Building">${esc(l.building)}</td><td data-label="Room">${esc(l.roomNumber)}</td><td data-label="Computers">${l.computerCount}</td><td data-label="Reports">${l.reportCount}</td>
      <td data-label="Active">${l.active ? 'Yes' : 'No'}</td><td class="actions" data-label="Actions"><button class="btn small ghost" data-a="edit" data-id="${l.laboratoryId}">Edit</button>
      <button class="btn small gold" data-a="toggle" data-id="${l.laboratoryId}" data-active="${l.active}">${l.active ? 'Make inactive' : 'Make active'}</button>
      <button class="btn small danger" data-a="del" data-id="${l.laboratoryId}">Delete</button></td></tr>`).join('');
    $('labBody').querySelectorAll('button').forEach(b => b.addEventListener('click', async () => {
      hideMsg(gm); const id = b.dataset.id;
      try {
        if (b.dataset.a === 'edit') { const l = labs.find(x => x.laboratoryId == id); labForm.id.value = id; labForm.labName.value = l.labName; labForm.building.value = l.building; labForm.roomNumber.value = l.roomNumber; $('labFormTitle').textContent = 'Edit laboratory'; window.scrollTo(0, 0); }
        else if (b.dataset.a === 'toggle') { if (!await confirmBox((b.dataset.active === 'true' ? 'Make this laboratory inactive?' : 'Make this laboratory active?'))) return; await api('PATCH', `/api/admin/laboratories/${id}/active`, { active: b.dataset.active !== 'true' }); loadLabs(); }
        else if (await confirmBox('Delete this laboratory and its computers? This cannot be undone.', 'Yes, delete', true)) { await api('DELETE', '/api/admin/laboratories/' + id); loadLabs(); }
      } catch (e) { fail(e); }
    }));
  } catch (e) { fail(e); }
}
labForm.addEventListener('submit', async e => {
  e.preventDefault(); hideMsg($('labMsg')); showFieldErrors(labForm, null);
  const b = { labName: labForm.labName.value.trim(), building: labForm.building.value.trim(), roomNumber: labForm.roomNumber.value.trim() };
  const errs = {}; if (!b.labName) errs.labName = 'Laboratory name is required.'; if (!b.building) errs.building = 'Building is required.'; if (!b.roomNumber) errs.roomNumber = 'Room number is required.';
  if (Object.keys(errs).length) return showFieldErrors(labForm, errs);
  if (!await confirmBox(labForm.id.value ? 'Save the changes to this laboratory?' : 'Add this laboratory?', 'Yes, save')) return;
  try {
    const id = labForm.id.value;
    await (id ? api('PUT', '/api/admin/laboratories/' + id, b) : api('POST', '/api/admin/laboratories', b));
    clearLab(); loadLabs();
  } catch (err) { showMsg($('labMsg'), 'error', err.message); showFieldErrors(labForm, err.fieldErrors); }
});

// ---------- computers
const pcForm = $('pcForm');
function clearPc() { pcForm.reset(); pcForm.id.value = ''; showFieldErrors(pcForm, null); hideMsg($('pcMsg')); }
$('pcCancel').onclick = clearPc;
$('pcLab').addEventListener('change', () => { clearPc(); loadPcs(); });
async function loadPcs() {
  try {
    if ($('pcLab').options.length === 0) await loadLabSelect($('pcLab'));
    if (!$('pcLab').value) return;
    const pcs = await api('GET', `/api/admin/laboratories/${$('pcLab').value}/computers`);
    $('pcBody').innerHTML = pcs.map(c => `<tr><td data-label="Unit">${esc(c.unitLabel)}</td><td data-label="Reports">${c.reportCount}</td><td data-label="Active">${c.active ? 'Yes' : 'No'}</td>
      <td class="actions" data-label="Actions"><button class="btn small ghost" data-a="edit" data-id="${c.computerId}">Edit</button>
      <button class="btn small gold" data-a="toggle" data-id="${c.computerId}" data-active="${c.active}">${c.active ? 'Make inactive' : 'Make active'}</button>
      <button class="btn small danger" data-a="del" data-id="${c.computerId}">Delete</button></td></tr>`).join('');
    $('pcBody').querySelectorAll('button').forEach(b => b.addEventListener('click', async () => {
      hideMsg(gm); const id = b.dataset.id;
      try {
        if (b.dataset.a === 'edit') { const c = pcs.find(x => x.computerId == id); pcForm.id.value = id; pcForm.unitLabel.value = c.unitLabel; }
        else if (b.dataset.a === 'toggle') { if (!await confirmBox((b.dataset.active === 'true' ? 'Make this computer inactive?' : 'Make this computer active?'))) return; await api('PATCH', `/api/admin/computers/${id}/active`, { active: b.dataset.active !== 'true' }); loadPcs(); }
        else if (await confirmBox('Delete this computer? This cannot be undone.', 'Yes, delete', true)) { await api('DELETE', '/api/admin/computers/' + id); loadPcs(); }
      } catch (e) { fail(e); }
    }));
  } catch (e) { fail(e); }
}
pcForm.addEventListener('submit', async e => {
  e.preventDefault(); hideMsg($('pcMsg')); showFieldErrors(pcForm, null);
  const b = { laboratoryId: +$('pcLab').value, unitLabel: pcForm.unitLabel.value.trim(), };
  if (!b.unitLabel) return showFieldErrors(pcForm, { unitLabel: 'Unit label is required.' });
  if (!await confirmBox(pcForm.id.value ? 'Save the changes to this computer?' : 'Add this computer?', 'Yes, save')) return;
  try {
    const id = pcForm.id.value;
    await (id ? api('PUT', '/api/admin/computers/' + id, b) : api('POST', '/api/admin/computers', b));
    clearPc(); loadPcs();
  } catch (err) { showMsg($('pcMsg'), 'error', err.message); showFieldErrors(pcForm, err.fieldErrors); }
});

// ---------- users
async function loadUsers() {
  try {
    const u = await api('GET', '/api/admin/users');
    $('userBody').innerHTML = u.map(x => `<tr><td data-label="ID number">${esc(x.schoolId)}</td><td data-label="Name">${esc(x.firstName)} ${esc(x.lastName)}</td><td data-label="Email">${esc(x.email)}</td><td data-label="Role">${esc(x.role)}</td><td data-label="Reports">${x.reportCount}</td>
      <td data-label="Actions">${x.role === 'Admin' ? '' : `<button class="btn small danger" data-id="${x.userId}" data-name="${esc(x.firstName)} ${esc(x.lastName)}" data-n="${x.reportCount}">Delete</button>`}</td></tr>`).join('');
    $('userBody').querySelectorAll('button').forEach(b => b.addEventListener('click', async () => {
      hideMsg(gm);
      const n = +b.dataset.n;
      if (!await confirmBox(`Delete the account of ${b.dataset.name}?` + (n ? `\n\nThis also permanently deletes their ${n} report(s) and the history of those reports.` : '') + '\n\nThis cannot be undone.', 'Yes, delete', true)) return;
      try { await api('DELETE', '/api/admin/users/' + b.dataset.id); loadUsers(); } catch (e) { fail(e); }
    }));
  } catch (e) { fail(e); }
}
