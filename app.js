(() => {
  const cfg = window.APP_CONFIG || {};
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, BUCKET_NAME = 'flower-on-land' } = cfg;
  const MAX_IMAGES = 15;

  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !window.supabase) {
    document.body.innerHTML = `
      <div style="max-width:820px;margin:60px auto;padding:28px;font:18px/1.7 system-ui">
        <h2>ยังเชื่อมต่อ Supabase ไม่ได้</h2>
        <p>กรุณาตรวจสอบไฟล์ <code>config.js</code> และการโหลด Supabase JavaScript</p>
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
    studentEnterBtn: $('studentEnterBtn'),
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
    closeDialogBtn: $('closeDialogBtn'),
    teacherImagesDialog: $('teacherImagesDialog'),
    teacherImagesTitle: $('teacherImagesTitle'),
    teacherImagesMeta: $('teacherImagesMeta'),
    teacherImagesGrid: $('teacherImagesGrid'),
    closeTeacherImagesBtn: $('closeTeacherImagesBtn')
  };

  function escapeHtml(value = '') {
    return String(value)
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#039;');
  }

  function errorMessage(err, fallback = 'เกิดข้อผิดพลาด') {
    const text = String(err?.message || err || fallback);
    if (/Failed to fetch|NetworkError|Load failed/i.test(text)) {
      return 'เชื่อมต่อ Supabase ไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ต, Project URL และว่าโปรเจกต์ Supabase ยังทำงานอยู่';
    }
    if (/teacher_verify|teacher_add_students|teacher_delete_student|PGRST202|Could not find the function/i.test(text)) {
      return 'ระบบหน้าครูยังติดตั้งไม่ครบ กรุณารันไฟล์ supabase/setup.sql ใน Supabase SQL Editor 1 ครั้ง';
    }
    if (/relation .* does not exist|students.*does not exist|submissions.*does not exist|PGRST205/i.test(text)) {
      return 'ยังไม่พบตารางฐานข้อมูล กรุณารันไฟล์ supabase/setup.sql ใน Supabase SQL Editor 1 ครั้ง';
    }
    if (/row-level security|42501|permission denied/i.test(text)) {
      return 'สิทธิ์ฐานข้อมูลยังไม่ถูกต้อง กรุณารันไฟล์ supabase/setup.sql เวอร์ชันล่าสุดอีกครั้ง';
    }
    return text || fallback;
  }

  function toast(message, type = 'ok') {
    els.toast.textContent = message;
    els.toast.className = `toast show ${type === 'error' ? 'error' : ''}`;
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => { els.toast.className = 'toast'; }, 4200);
  }

  function publicUrl(path) {
    return client.storage.from(BUCKET_NAME).getPublicUrl(path).data.publicUrl;
  }

  async function fetchStudentsAndSubmissions() {
    const [{ data: students, error: studentError }, { data: submissions, error: submissionError }] = await Promise.all([
      client.from('students').select('id,name,student_code,title,first_name,last_name,class_room,class_number,sort_order,created_at').order('sort_order', { ascending: true }).order('name', { ascending: true }),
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
      els.studentSelect.innerHTML = '<option value="">— กำลังโหลดรายชื่อ —</option>';
      await fetchStudentsAndSubmissions();
      els.studentSelect.innerHTML = '<option value="">— เลือกชื่อของฉัน —</option>' +
        state.students.map((s, i) => `<option value="${s.id}">${String(s.sort_order || i + 1).padStart(2,'0')}. ${escapeHtml(s.name)}${s.class_room ? ` · ม.${escapeHtml(s.class_room)} เลขที่ ${escapeHtml(s.class_number ?? '-')}` : ''}</option>`).join('');
      if (old && state.students.some(s => s.id === old)) els.studentSelect.value = old;
      if (!state.students.length) {
        els.studentSelect.innerHTML = '<option value="">— ยังไม่มีรายชื่อนักเรียน —</option>';
      }
    } catch (err) {
      console.error(err);
      els.studentSelect.innerHTML = '<option value="">— โหลดรายชื่อไม่สำเร็จ —</option>';
      toast(errorMessage(err, 'โหลดรายชื่อนักเรียนไม่สำเร็จ'), 'error');
    }
  }

  function selectedStudent() {
    return state.students.find(s => s.id === state.selectedStudentId);
  }

  function submissionsFor(studentId) {
    return state.submissions.filter(s => s.student_id === studentId).sort((a, b) => a.slot - b.slot);
  }

  async function enterStudentArea() {
    const id = els.studentSelect.value;
    if (!id) {
      toast('กรุณาเลือกชื่อของนักเรียนก่อน', 'error');
      els.studentSelect.focus();
      return;
    }
    state.selectedStudentId = id;
    await renderStudentSubmission();
    els.uploadSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function renderStudentSubmission() {
    const student = selectedStudent();
    if (!student) {
      els.studentProgress.classList.add('hidden');
      els.uploadSection.classList.add('hidden');
      return;
    }

    const rows = submissionsFor(student.id);
    els.studentProgress.classList.remove('hidden');
    els.uploadSection.classList.remove('hidden');
    els.selectedStudentName.textContent = `${student.name}${student.class_room ? ` · ม.${student.class_room} เลขที่ ${student.class_number}` : ''}`;
    els.progressText.textContent = `${rows.length}/${MAX_IMAGES} ภาพ`;
    els.progressBar.style.width = `${Math.min(100, (rows.length / MAX_IMAGES) * 100)}%`;
    els.completeMessage.classList.toggle('hidden', rows.length < MAX_IMAGES);
    els.uploadStatusBadge.textContent = rows.length >= MAX_IMAGES ? '✅ ส่งครบแล้ว' : `ส่งแล้ว ${rows.length}/${MAX_IMAGES} ภาพ`;
    els.uploadStatusBadge.className = `status-badge ${rows.length >= MAX_IMAGES ? 'complete' : 'pending'}`;

    const bySlot = new Map(rows.map(r => [Number(r.slot), r]));
    els.uploadSlots.innerHTML = '';
    for (let slot = 1; slot <= MAX_IMAGES; slot++) {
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
              <div class="slot-hint">กดเพื่อเลือกหรือถ่ายภาพ</div>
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
    box.innerHTML = '<div class="uploading-text"><span class="spinner"></span>กำลังส่งภาพ...</div>';

    try {
      // ใช้ path คงที่ 15 ช่อง/นักเรียน ทำให้ Storage policy จำกัดพื้นที่ได้ชัดเจน
      const path = `${student.id}/${slot}`;
      const { error: uploadError } = await client.storage.from(BUCKET_NAME).upload(path, file, {
        contentType: file.type,
        cacheControl: '3600',
        upsert: true
      });
      if (uploadError) throw uploadError;

      const { error: insertError } = await client.from('submissions').insert({
        student_id: student.id,
        slot,
        image_path: path
      });
      // ถ้า row มีอยู่แล้วจากการกดซ้ำ ให้ถือว่าไฟล์อัปโหลดสำเร็จและโหลดสถานะใหม่
      if (insertError && insertError.code !== '23505') throw insertError;

      toast(`ส่งภาพที่ ${slot} สำเร็จ`);
      await fetchStudentsAndSubmissions();
      await renderStudentSubmission();
    } catch (err) {
      console.error(err);
      toast(errorMessage(err, 'อัปโหลดไม่สำเร็จ'), 'error');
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
      const complete = state.students.filter(s => submissionsFor(s.id).length >= MAX_IMAGES).length;
      els.galleryStats.innerHTML = `
        <div class="mini-stat"><strong>${state.students.length}</strong><span>นักเรียนทั้งหมด</span></div>
        <div class="mini-stat"><strong>${submittedStudents.length}</strong><span>คนที่เริ่มส่งแล้ว</span></div>
        <div class="mini-stat"><strong>${complete}</strong><span>คนที่ส่งครบ ${MAX_IMAGES} ภาพ</span></div>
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
              <div><h3>${escapeHtml(student.name)}</h3>${student.class_room ? `<div class="student-meta">ม.${escapeHtml(student.class_room)} · เลขที่ ${escapeHtml(student.class_number ?? '-')}</div>` : ''}</div>
              <span class="photo-count">${rows.length}/${MAX_IMAGES} ภาพ</span>
            </div>
            <div class="photo-grid">${photos}</div>
          </article>`;
      }).join('');

      document.querySelectorAll('.gallery-photo').forEach(btn => {
        btn.addEventListener('click', () => openImage(btn.dataset.url, btn.dataset.caption));
      });
    } catch (err) {
      console.error(err);
      els.galleryGrid.innerHTML = `<div class="empty-state">โหลดแกลเลอรี่ไม่สำเร็จ<br>${escapeHtml(errorMessage(err))}</div>`;
    }
  }

  function openImage(url, caption) {
    els.dialogImage.src = url;
    els.dialogCaption.textContent = caption || '';
    if (typeof els.imageDialog.showModal === 'function') els.imageDialog.showModal();
  }

  function currentTeacherPin() {
    return sessionStorage.getItem('folTeacherPin') || els.teacherPin.value.trim();
  }

  async function teacherLogin() {
    const pin = els.teacherPin.value.trim();
    if (!pin) {
      els.teacherLoginError.textContent = 'กรุณากรอกรหัสผ่านครู';
      els.teacherLoginError.classList.remove('hidden');
      els.teacherPin.focus();
      return;
    }
    els.teacherLoginBtn.disabled = true;
    els.teacherLoginBtn.textContent = 'กำลังตรวจสอบ...';
    els.teacherLoginError.classList.add('hidden');
    try {
      const { data, error } = await client.rpc('teacher_verify', { p_pin: pin });
      if (error) throw error;
      if (data !== true) throw new Error('รหัสผ่านไม่ถูกต้อง');
      sessionStorage.setItem('folTeacherPin', pin);
      els.teacherPin.value = '';
      showTeacherDashboard();
      await loadTeacherDashboard();
      toast('เข้าสู่หน้าครูสำเร็จ');
    } catch (err) {
      const msg = errorMessage(err, 'รหัสผ่านไม่ถูกต้อง');
      els.teacherLoginError.textContent = msg;
      els.teacherLoginError.classList.remove('hidden');
    } finally {
      els.teacherLoginBtn.disabled = false;
      els.teacherLoginBtn.textContent = 'เข้าสู่ระบบ';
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
        return { ...student, count, status: count === 0 ? 'none' : count >= MAX_IMAGES ? 'complete' : 'partial' };
      });
      renderTeacherStats();
      renderTeacherTable();
    } catch (err) {
      console.error(err);
      toast(errorMessage(err, 'โหลดข้อมูลหน้าครูไม่สำเร็จ'), 'error');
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
      const haystack = [r.name, r.student_code, r.class_room, r.class_number].filter(v => v !== null && v !== undefined).join(' ').toLocaleLowerCase('th');
      const matchSearch = !q || haystack.includes(q);
      return matchFilter && matchSearch;
    });

    if (!rows.length) {
      els.teacherTableBody.innerHTML = '<tr><td colspan="8" class="table-empty">ไม่พบข้อมูลตามตัวกรอง</td></tr>';
      return;
    }

    const statusText = { complete: 'ส่งครบแล้ว', partial: 'ส่งบางส่วน', none: 'ยังไม่ส่ง' };
    els.teacherTableBody.innerHTML = rows.map((r, i) => `
      <tr>
        <td>${r.sort_order || i + 1}</td>
        <td>${escapeHtml(r.student_code || '-')}</td>
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td>${r.class_room ? `ม.${escapeHtml(r.class_room)}` : '-'}</td>
        <td>${escapeHtml(r.class_number ?? '-')}</td>
        <td><div class="row-progress"><strong>${r.count}/${MAX_IMAGES}</strong><div class="bar"><span style="width:${Math.min(100, (r.count / MAX_IMAGES) * 100)}%"></span></div></div></td>
        <td><span class="table-status ${r.status}">${statusText[r.status]}</span></td>
        <td><div class="teacher-actions"><button class="btn btn-soft manage-images" data-id="${r.id}">🖼️ จัดการภาพ</button><button class="btn btn-danger delete-student" data-id="${r.id}" data-name="${escapeHtml(r.name)}">ลบนักเรียน</button></div></td>
      </tr>`).join('');

    document.querySelectorAll('.manage-images').forEach(btn => {
      btn.addEventListener('click', () => openTeacherImages(btn.dataset.id));
    });
    document.querySelectorAll('.delete-student').forEach(btn => {
      btn.addEventListener('click', () => deleteStudent(btn.dataset.id, btn.dataset.name));
    });
  }

  function renderTeacherImages(studentId) {
    const student = state.students.find(s => s.id === studentId);
    if (!student) return;
    const rows = submissionsFor(studentId);
    const bySlot = new Map(rows.map(r => [Number(r.slot), r]));
    els.teacherImagesTitle.textContent = `จัดการภาพ · ${student.name}`;
    els.teacherImagesMeta.textContent = `${student.class_room ? `ม.${student.class_room} · เลขที่ ${student.class_number ?? '-'}` : ''} · ส่งแล้ว ${rows.length}/${MAX_IMAGES} ภาพ`;
    els.teacherImagesGrid.innerHTML = Array.from({length: MAX_IMAGES}, (_, idx) => {
      const slot = idx + 1;
      const row = bySlot.get(slot);
      if (!row) return `<article class="teacher-image-card empty"><div class="teacher-image-placeholder">ภาพที่ ${slot}<br><span>ยังไม่ส่ง</span></div></article>`;
      const url = publicUrl(row.image_path);
      return `<article class="teacher-image-card">
        <button type="button" class="teacher-image-preview" data-url="${url}" data-caption="${escapeHtml(student.name)} · ภาพที่ ${slot}"><img loading="lazy" src="${url}" alt="${escapeHtml(student.name)} ภาพที่ ${slot}"></button>
        <div class="teacher-image-card-foot"><strong>ภาพที่ ${slot}</strong><button class="btn btn-danger delete-submission" data-submission-id="${row.id}" data-student-id="${studentId}" data-slot="${slot}">🗑️ ลบภาพ</button></div>
      </article>`;
    }).join('');

    els.teacherImagesGrid.querySelectorAll('.teacher-image-preview').forEach(btn => btn.addEventListener('click', () => openImage(btn.dataset.url, btn.dataset.caption)));
    els.teacherImagesGrid.querySelectorAll('.delete-submission').forEach(btn => btn.addEventListener('click', () => deleteTeacherImage(btn.dataset.submissionId, btn.dataset.studentId, Number(btn.dataset.slot), btn)));
  }

  function openTeacherImages(studentId) {
    renderTeacherImages(studentId);
    if (typeof els.teacherImagesDialog.showModal === 'function') els.teacherImagesDialog.showModal();
  }

  async function deleteTeacherImage(submissionId, studentId, slot, button) {
    const student = state.students.find(s => s.id === studentId);
    if (!student) return;
    if (!confirm(`ยืนยันลบภาพที่ ${slot} ของ ${student.name} ?\nภาพจะถูกลบออกจาก Storage และฐานข้อมูลถาวร`)) return;
    const pin = currentTeacherPin();
    if (!pin) return showTeacherLogin();
    const oldText = button.textContent;
    button.disabled = true;
    button.textContent = 'กำลังลบ...';
    try {
      const { data, error } = await client.functions.invoke('teacher-delete-image', {
        body: { pin, submission_id: submissionId }
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || 'ลบภาพไม่สำเร็จ');
      toast(`ลบภาพที่ ${slot} ของ ${student.name} แล้ว`);
      await fetchStudentsAndSubmissions();
      state.teacherRows = state.students.map(s => {
        const count = submissionsFor(s.id).length;
        return { ...s, count, status: count === 0 ? 'none' : count >= MAX_IMAGES ? 'complete' : 'partial' };
      });
      renderTeacherStats();
      renderTeacherTable();
      renderTeacherImages(studentId);
    } catch (err) {
      console.error(err);
      const msg = String(err?.context?.body || err?.message || err || '');
      if (/404|FunctionsFetchError|teacher-delete-image|Failed to send/i.test(msg)) {
        toast('ยังไม่ได้ Deploy ฟังก์ชัน teacher-delete-image ใน Supabase กรุณาทำตาม README เวอร์ชันนี้', 'error');
      } else {
        toast(errorMessage(err, 'ลบภาพไม่สำเร็จ'), 'error');
      }
      button.disabled = false;
      button.textContent = oldText;
    }
  }

  async function addStudents() {
    const names = [...new Set(els.newStudentNames.value.split(/\n|,/).map(v => v.trim()).filter(Boolean))];
    if (!names.length) {
      toast('กรุณากรอกชื่อนักเรียน', 'error');
      return;
    }
    const pin = currentTeacherPin();
    if (!pin) return showTeacherLogin();
    els.addStudentBtn.disabled = true;
    els.addStudentBtn.textContent = 'กำลังเพิ่มรายชื่อ...';
    try {
      const { data, error } = await client.rpc('teacher_add_students', { p_pin: pin, p_names: names });
      if (error) throw error;
      if (Number(data) < 0) throw new Error('รหัสผ่านไม่ถูกต้อง');
      els.newStudentNames.value = '';
      toast(`เพิ่มรายชื่อใหม่สำเร็จ ${Number(data) || 0} คน`);
      await loadTeacherDashboard();
      await loadStudentList(false);
    } catch (err) {
      console.error(err);
      toast(errorMessage(err, 'เพิ่มนักเรียนไม่สำเร็จ'), 'error');
    } finally {
      els.addStudentBtn.disabled = false;
      els.addStudentBtn.textContent = 'เพิ่มรายชื่อ';
    }
  }

  async function deleteStudent(id, name) {
    if (!confirm(`ยืนยันลบ “${name}” ?\nข้อมูลการส่งของนักเรียนคนนี้จะหายจากระบบ`)) return;
    const pin = currentTeacherPin();
    if (!pin) return showTeacherLogin();
    try {
      const { data, error } = await client.rpc('teacher_delete_student', { p_pin: pin, p_student_id: id });
      if (error) throw error;
      if (data !== true) throw new Error('รหัสผ่านไม่ถูกต้อง หรือไม่พบรายชื่อนักเรียน');
      toast(`ลบ ${name} แล้ว`);
      await loadTeacherDashboard();
      await loadStudentList(false);
    } catch (err) {
      console.error(err);
      toast(errorMessage(err, 'ลบนักเรียนไม่สำเร็จ'), 'error');
    }
  }

  function switchPage(page) {
    document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.page === page));
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    const target = $(`page-${page}`);
    if (target) target.classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (page === 'gallery') loadGallery();
    if (page === 'teacher') {
      if (sessionStorage.getItem('folTeacherPin')) {
        showTeacherDashboard();
        loadTeacherDashboard();
      } else {
        showTeacherLogin();
        setTimeout(() => els.teacherPin.focus(), 100);
      }
    }
  }

  document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => switchPage(btn.dataset.page)));
  els.studentEnterBtn.addEventListener('click', enterStudentArea);
  els.studentSelect.addEventListener('keydown', e => { if (e.key === 'Enter') enterStudentArea(); });
  els.studentSelect.addEventListener('change', () => {
    // ถ้าเปลี่ยนชื่อ ให้ซ่อนพื้นที่เดิมจนกดเข้าสู่พื้นที่ส่งงานอีกครั้ง ป้องกันส่งผิดชื่อ
    if (state.selectedStudentId && els.studentSelect.value !== state.selectedStudentId) {
      state.selectedStudentId = '';
      els.studentProgress.classList.add('hidden');
      els.uploadSection.classList.add('hidden');
    }
  });
  els.refreshStudentBtn.addEventListener('click', () => loadStudentList(true));
  els.refreshGalleryBtn.addEventListener('click', loadGallery);
  els.teacherLoginBtn.addEventListener('click', teacherLogin);
  els.teacherPin.addEventListener('keydown', e => { if (e.key === 'Enter') teacherLogin(); });
  els.teacherLogoutBtn.addEventListener('click', () => {
    sessionStorage.removeItem('folTeacherPin');
    showTeacherLogin();
    els.teacherPin.focus();
  });
  els.addStudentBtn.addEventListener('click', addStudents);
  els.refreshTeacherBtn.addEventListener('click', loadTeacherDashboard);
  els.teacherSearch.addEventListener('input', () => {
    state.teacherSearch = els.teacherSearch.value.trim();
    renderTeacherTable();
  });
  document.querySelectorAll('.filter').forEach(btn => btn.addEventListener('click', () => {
    state.teacherFilter = btn.dataset.filter;
    document.querySelectorAll('.filter').forEach(b => b.classList.toggle('active', b === btn));
    renderTeacherTable();
  }));
  els.closeDialogBtn.addEventListener('click', () => els.imageDialog.close());
  els.closeTeacherImagesBtn.addEventListener('click', () => els.teacherImagesDialog.close());
  els.teacherImagesDialog.addEventListener('click', e => { if (e.target === els.teacherImagesDialog) els.teacherImagesDialog.close(); });
  els.imageDialog.addEventListener('click', e => { if (e.target === els.imageDialog) els.imageDialog.close(); });

  loadStudentList(false);
})();
