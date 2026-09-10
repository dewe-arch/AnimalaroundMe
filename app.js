(() => {
  const cfg = window.APP_CONFIG || {};
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, BUCKET_NAME = 'animal-around-me' } = cfg;

  if (!SUPABASE_URL || SUPABASE_URL.includes('YOUR_PROJECT_REF') || !SUPABASE_PUBLISHABLE_KEY || SUPABASE_PUBLISHABLE_KEY.includes('YOUR_PUBLISHABLE_KEY')) {
    document.body.innerHTML = `
      <div style="max-width:760px;margin:60px auto;padding:24px;font-family:system-ui">
        <h2>ยังไม่ได้ตั้งค่า Supabase</h2>
        <p>เปิดไฟล์ <code>config.js</code> แล้วใส่ Project URL และ Publishable key ของ Supabase ก่อนใช้งาน</p>
      </div>`;
    return;
  }

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  });

  const state = {
    students: [],
    submissions: [],
    selectedStudentId: '',
    teacherRows: [],
    teacherFilter: 'all',
    teacherSearch: ''
  };

  const $ = (id) => document.getElementById(id);
  const els = {
    studentSelect: $('studentSelect'),
    refreshStudentBtn: $('refreshStudentBtn'),
    studentProgress: $('studentProgress'),
    selectedStudentName: $('selectedStudentName'),
    progressText: $('progressText'),
    progressBar: $('progressBar'),
    completeMessage: $('completeMessage'),
    uploadSection: $('uploadSection'),
    uploadSlots: $('uploadSlots'),
    uploadStatusBadge: $('uploadStatusBadge'),
    refreshGalleryBtn: $('refreshGalleryBtn'),
    galleryStats: $('galleryStats'),
    galleryGrid: $('galleryGrid'),
    teacherLogin: $('teacherLogin'),
    teacherDashboard: $('teacherDashboard'),
    teacherPin: $('teacherPin'),
    teacherLoginBtn: $('teacherLoginBtn'),
    teacherLoginError: $('teacherLoginError'),
    teacherLogoutBtn: $('teacherLogoutBtn'),
    teacherStats: $('teacherStats'),
    newStudentNames: $('newStudentNames'),
    addStudentBtn: $('addStudentBtn'),
    teacherSearch: $('teacherSearch'),
    teacherTableBody: $('teacherTableBody'),
    refreshTeacherBtn: $('refreshTeacherBtn'),
    toast: $('toast'),
    imageDialog: $('imageDialog'),
    dialogImage: $('dialogImage'),
    dialogCaption: $('dialogCaption'),
    closeDialogBtn: $('closeDialogBtn')
  };

  function escapeHtml(value = '') {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function toast(message, type = 'ok') {
    els.toast.textContent = message;
    els.toast.className = `toast show ${type === 'error' ? 'error' : ''}`;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => els.toast.className = 'toast', 3200);
  }

  function publicUrl(path) {
    return client.storage.from(BUCKET_NAME).getPublicUrl(path).data.publicUrl;
  }

  async function fetchStudentsAndSubmissions() {
    const [{ data: students, error: studentError }, { data: submissions, error: submissionError }] = await Promise.all([
      client.from('students').select('id,name,created_at').order('name', { ascending: true }),
      client.from('submissions').select('id,student_id,slot,image_path,created_at').order('created_at', { ascending: true })
    ]);

    if (studentError) throw studentError;
    if (submissionError) throw submissionError;
    state.students = students || [];
    state.submissions = submissions || [];
  }

  async function loadStudentList(preserveSelection = true) {
    try {
      const old = preserveSelection ? els.studentSelect.value : '';
      await fetchStudentsAndSubmissions();
      els.studentSelect.innerHTML = '<option value="">— เลือกชื่อนักเรียน —</option>' +
        state.students.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('');
      if (old && state.students.some(s => s.id === old)) els.studentSelect.value = old;
      await renderStudentSubmission();
    } catch (err) {
      console.error(err);
      toast('โหลดรายชื่อนักเรียนไม่สำเร็จ: ' + (err.message || err), 'error');
    }
  }

  function selectedStudent() {
    return state.students.find(s => s.id === state.selectedStudentId);
  }

  function submissionsFor(studentId) {
    return state.submissions.filter(s => s.student_id === studentId).sort((a, b) => a.slot - b.slot);
  }

  async function renderStudentSubmission() {
    state.selectedStudentId = els.studentSelect.value;
    const student = selectedStudent();
    if (!student) {
      els.studentProgress.classList.add('hidden');
      els.uploadSection.classList.add('hidden');
      return;
    }

    const rows = submissionsFor(student.id);
    els.studentProgress.classList.remove('hidden');
    els.uploadSection.classList.remove('hidden');
    els.selectedStudentName.textContent = student.name;
    els.progressText.textContent = `${rows.length}/5 ภาพ`;
    els.progressBar.style.width = `${Math.min(100, rows.length * 20)}%`;
    els.completeMessage.classList.toggle('hidden', rows.length < 5);
    els.uploadStatusBadge.textContent = rows.length >= 5 ? 'ส่งครบแล้ว' : `ส่งแล้ว ${rows.length}/5`;
    els.uploadStatusBadge.className = `status-badge ${rows.length >= 5 ? 'complete' : 'pending'}`;

    const bySlot = new Map(rows.map(r => [Number(r.slot), r]));
    els.uploadSlots.innerHTML = '';
    for (let slot = 1; slot <= 5; slot++) {
      const item = bySlot.get(slot);
      const box = document.createElement('div');
      if (item) {
        const url = publicUrl(item.image_path);
        box.className = 'upload-slot filled';
        box.innerHTML = `<img src="${url}" alt="ภาพที่ ${slot} ของ ${escapeHtml(student.name)}"><span class="done-overlay">✓ ภาพที่ ${slot}</span>`;
      } else {
        box.className = 'upload-slot empty';
        box.innerHTML = `
          <label>
            <input type="file" accept="image/jpeg,image/png,image/webp" data-slot="${slot}">
            <div>
              <div class="upload-plus">＋</div>
              <div class="slot-no">ภาพที่ ${slot}</div>
              <div class="slot-hint">แตะเพื่อเลือกภาพ</div>
            </div>
          </label>`;
        const input = box.querySelector('input');
        input.addEventListener('change', () => uploadImage(slot, input.files?.[0], box));
      }
      els.uploadSlots.appendChild(box);
    }
  }

  async function uploadImage(slot, file, box) {
    const student = selectedStudent();
    if (!student || !file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast('รองรับเฉพาะ JPG, PNG และ WebP', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('ไฟล์ใหญ่เกิน 5 MB กรุณาลดขนาดภาพก่อน', 'error');
      return;
    }

    const oldHtml = box.innerHTML;
    box.className = 'upload-slot uploading';
    box.textContent = 'กำลังอัปโหลด...';

    try {
      const form = new FormData();
      form.append('student_id', student.id);
      form.append('slot', String(slot));
      form.append('file', file);

      const res = await fetch(`${SUPABASE_URL}/functions/v1/submit-image`, {
        method: 'POST',
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
        body: form
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(payload.error || 'อัปโหลดไม่สำเร็จ');

      toast(`ส่งภาพที่ ${slot} สำเร็จ`);
      await fetchStudentsAndSubmissions();
      await renderStudentSubmission();
    } catch (err) {
      console.error(err);
      toast(err.message || 'อัปโหลดไม่สำเร็จ', 'error');
      box.className = 'upload-slot empty';
      box.innerHTML = oldHtml;
      const input = box.querySelector('input');
      if (input) input.addEventListener('change', () => uploadImage(slot, input.files?.[0], box));
    }
  }

  async function loadGallery() {
    els.galleryGrid.innerHTML = '<div class="empty-state">กำลังโหลดแกลเลอรี่...</div>';
    try {
      await fetchStudentsAndSubmissions();
      const submittedStudents = state.students.filter(s => submissionsFor(s.id).length > 0);
      const complete = state.students.filter(s => submissionsFor(s.id).length >= 5).length;
      els.galleryStats.innerHTML = `
        <div class="mini-stat"><strong>${state.students.length}</strong><span>นักเรียนทั้งหมด</span></div>
        <div class="mini-stat"><strong>${submittedStudents.length}</strong><span>คนที่เริ่มส่งแล้ว</span></div>
        <div class="mini-stat"><strong>${complete}</strong><span>คนที่ส่งครบ 5 ภาพ</span></div>
        <div class="mini-stat"><strong>${state.submissions.length}</strong><span>ภาพทั้งหมด</span></div>`;

      if (!submittedStudents.length) {
        els.galleryGrid.innerHTML = '<div class="empty-state">ยังไม่มีผลงานในแกลเลอรี่</div>';
        return;
      }

      els.galleryGrid.innerHTML = submittedStudents.map(student => {
        const rows = submissionsFor(student.id);
        const photos = rows.map(r => {
          const url = publicUrl(r.image_path);
          return `<button type="button" class="gallery-photo" data-url="${url}" data-caption="${escapeHtml(student.name)} · ภาพที่ ${r.slot}"><img loading="lazy" src="${url}" alt="${escapeHtml(student.name)} ภาพที่ ${r.slot}"></button>`;
        }).join('');
        return `
          <article class="student-gallery">
            <div class="student-gallery-head">
              <h3>${escapeHtml(student.name)}</h3>
              <span class="photo-count">${rows.length}/5 ภาพ</span>
            </div>
            <div class="photo-grid">${photos}</div>
          </article>`;
      }).join('');

      document.querySelectorAll('.gallery-photo').forEach(btn => {
        btn.addEventListener('click', () => openImage(btn.dataset.url, btn.dataset.caption));
      });
    } catch (err) {
      console.error(err);
      els.galleryGrid.innerHTML = `<div class="empty-state">โหลดแกลเลอรี่ไม่สำเร็จ<br>${escapeHtml(err.message || err)}</div>`;
    }
  }

  function openImage(url, caption) {
    els.dialogImage.src = url;
    els.dialogCaption.textContent = caption || '';
    if (typeof els.imageDialog.showModal === 'function') els.imageDialog.showModal();
  }

  async function teacherApi(body) {
    const pin = sessionStorage.getItem('animalTeacherPin') || els.teacherPin.value.trim();
    const res = await fetch(`${SUPABASE_URL}/functions/v1/teacher-admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_PUBLISHABLE_KEY
      },
      body: JSON.stringify({ ...body, pin })
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(payload.error || 'ดำเนินการไม่สำเร็จ');
    return payload;
  }

  async function teacherLogin() {
    const pin = els.teacherPin.value.trim();
    if (!pin) return;
    els.teacherLoginBtn.disabled = true;
    els.teacherLoginError.classList.add('hidden');
    try {
      await teacherApi({ action: 'verify' });
      sessionStorage.setItem('animalTeacherPin', pin);
      els.teacherPin.value = '';
      showTeacherDashboard();
      await loadTeacherDashboard();
    } catch (err) {
      els.teacherLoginError.textContent = err.message || 'รหัสผ่านไม่ถูกต้อง';
      els.teacherLoginError.classList.remove('hidden');
    } finally {
      els.teacherLoginBtn.disabled = false;
    }
  }

  function showTeacherDashboard() {
    els.teacherLogin.classList.add('hidden');
    els.teacherDashboard.classList.remove('hidden');
  }

  function showTeacherLogin() {
    els.teacherDashboard.classList.add('hidden');
    els.teacherLogin.classList.remove('hidden');
  }

  async function loadTeacherDashboard() {
    try {
      await fetchStudentsAndSubmissions();
      state.teacherRows = state.students.map(student => {
        const count = submissionsFor(student.id).length;
        return { ...student, count, status: count === 0 ? 'none' : count >= 5 ? 'complete' : 'partial' };
      });
      renderTeacherStats();
      renderTeacherTable();
    } catch (err) {
      console.error(err);
      toast('โหลดข้อมูลหน้าครูไม่สำเร็จ', 'error');
    }
  }

  function renderTeacherStats() {
    const total = state.teacherRows.length;
    const complete = state.teacherRows.filter(r => r.status === 'complete').length;
    const partial = state.teacherRows.filter(r => r.status === 'partial').length;
    const none = state.teacherRows.filter(r => r.status === 'none').length;
    els.teacherStats.innerHTML = `
      <div class="stat-card"><strong>${total}</strong><span>นักเรียนทั้งหมด</span></div>
      <div class="stat-card"><strong>${complete}</strong><span>ส่งครบแล้ว</span></div>
      <div class="stat-card"><strong>${partial}</strong><span>ส่งบางส่วน</span></div>
      <div class="stat-card"><strong>${none}</strong><span>ยังไม่ส่ง</span></div>`;
  }

  function renderTeacherTable() {
    const q = state.teacherSearch.toLocaleLowerCase('th');
    const rows = state.teacherRows.filter(r => {
      const matchFilter = state.teacherFilter === 'all' || r.status === state.teacherFilter;
      const matchSearch = !q || r.name.toLocaleLowerCase('th').includes(q);
      return matchFilter && matchSearch;
    });

    if (!rows.length) {
      els.teacherTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#647067;padding:28px">ไม่พบข้อมูลตามตัวกรอง</td></tr>';
      return;
    }

    const statusText = { complete: 'ส่งครบแล้ว', partial: 'ส่งบางส่วน', none: 'ยังไม่ส่ง' };
    els.teacherTableBody.innerHTML = rows.map((r, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td>
          <div class="row-progress"><strong>${r.count}/5</strong><div class="bar"><span style="width:${r.count * 20}%"></span></div></div>
        </td>
        <td><span class="table-status ${r.status}">${statusText[r.status]}</span></td>
        <td><button class="btn btn-danger delete-student" data-id="${r.id}" data-name="${escapeHtml(r.name)}">ลบ</button></td>
      </tr>`).join('');

    document.querySelectorAll('.delete-student').forEach(btn => {
      btn.addEventListener('click', () => deleteStudent(btn.dataset.id, btn.dataset.name));
    });
  }

  async function addStudents() {
    const names = [...new Set(els.newStudentNames.value.split(/\n|,/).map(v => v.trim()).filter(Boolean))];
    if (!names.length) {
      toast('กรุณากรอกชื่อนักเรียน', 'error');
      return;
    }
    els.addStudentBtn.disabled = true;
    try {
      const payload = await teacherApi({ action: 'addStudents', names });
      els.newStudentNames.value = '';
      toast(`เพิ่มรายชื่อสำเร็จ ${payload.added ?? names.length} คน`);
      await loadTeacherDashboard();
      await loadStudentList(false);
    } catch (err) {
      console.error(err);
      toast(err.message || 'เพิ่มนักเรียนไม่สำเร็จ', 'error');
    } finally {
      els.addStudentBtn.disabled = false;
    }
  }

  async function deleteStudent(id, name) {
    if (!confirm(`ยืนยันลบ “${name}” ?\nภาพและข้อมูลการส่งทั้งหมดของนักเรียนคนนี้จะถูกลบด้วย`)) return;
    try {
      await teacherApi({ action: 'deleteStudent', student_id: id });
      toast(`ลบ ${name} แล้ว`);
      await loadTeacherDashboard();
      await loadStudentList(false);
    } catch (err) {
      console.error(err);
      toast(err.message || 'ลบนักเรียนไม่สำเร็จ', 'error');
    }
  }

  function switchPage(page) {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    $(`page-${page}`).classList.add('active');

    if (page === 'gallery') loadGallery();
    if (page === 'teacher') {
      if (sessionStorage.getItem('animalTeacherPin')) {
        showTeacherDashboard();
        loadTeacherDashboard();
      } else showTeacherLogin();
    }
  }

  document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => switchPage(btn.dataset.page)));
  els.studentSelect.addEventListener('change', renderStudentSubmission);
  els.refreshStudentBtn.addEventListener('click', () => loadStudentList(true));
  els.refreshGalleryBtn.addEventListener('click', loadGallery);
  els.teacherLoginBtn.addEventListener('click', teacherLogin);
  els.teacherPin.addEventListener('keydown', e => { if (e.key === 'Enter') teacherLogin(); });
  els.teacherLogoutBtn.addEventListener('click', () => { sessionStorage.removeItem('animalTeacherPin'); showTeacherLogin(); });
  els.addStudentBtn.addEventListener('click', addStudents);
  els.refreshTeacherBtn.addEventListener('click', loadTeacherDashboard);
  els.teacherSearch.addEventListener('input', () => { state.teacherSearch = els.teacherSearch.value.trim(); renderTeacherTable(); });
  document.querySelectorAll('.filter').forEach(btn => btn.addEventListener('click', () => {
    state.teacherFilter = btn.dataset.filter;
    document.querySelectorAll('.filter').forEach(b => b.classList.toggle('active', b === btn));
    renderTeacherTable();
  }));
  els.closeDialogBtn.addEventListener('click', () => els.imageDialog.close());
  els.imageDialog.addEventListener('click', e => { if (e.target === els.imageDialog) els.imageDialog.close(); });

  loadStudentList(false);
})();
