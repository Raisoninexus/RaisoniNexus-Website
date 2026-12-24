(function () {
  'use strict';

  const THEORY_LIMITS = { tae1: 10, tae2: 10, cae1: 20, cae2: 20, ese: 60 };
  const STATUS_RULES = {
    present: { include: true, gradePointFromMarks: true },
    failed: { include: true, gradePointFromMarks: false, gradePoint: 0, grade: 'F' },
    absent: { include: true, gradePointFromMarks: false, gradePoint: 0, grade: 'AB' },
    incomplete: { include: true, gradePointFromMarks: false, gradePoint: 0, grade: 'I' }
  };
  const GRADING_SCALE = [
    { min: 90, grade: 'O', point: 10 },
    { min: 80, grade: 'A+', point: 9 },
    { min: 70, grade: 'A', point: 8 },
    { min: 60, grade: 'B+', point: 7 },
    { min: 50, grade: 'B', point: 6 },
    { min: 45, grade: 'C', point: 5 },
    { min: 40, grade: 'P', point: 4 },
    { min: 0, grade: 'F', point: 0 }
  ];

  const groups = [
    {
      id: 'g1',
      branches: ['CSE (AI)', 'CSE (AI & ML)'],
      theory: [
        ['Engineering Physics', '23UBSL1204', 3], ['English for Engineers', '23USCL1202', 2],
        ['Foundation of Data Analytics', '23UESL1206', 3], ['Indian Knowledge System', '23UHSL1202', 2],
        ['Matrices and Differential Calculus', '23UBSL1101', 3]
      ],
      practical: [
        ['Basics of Web Technology', '23UESP1207', 1, 25], ['Digital Fabrication', '23UHSP1203', 2, 50],
        ['Engineering Physics', '23UBSP1204', 1, 25], ['Foundation of Data Analytics', '23UESP1206', 1, 25],
        ['Liberal Learning-II', '23UCCP1202', 2, 50]
      ],
      audit: []
    },
    {
      id: 'g2',
      branches: ['EnTC', 'Electrical Engineering'],
      theory: [
        ['Engineering Physics', '23UBSL1204', 3], ['English for Engineers', '23USCL1202', 2],
        ['Electronics Devices and Circuits', '23UESL1203', 3], ['Indian Knowledge System', '23UHSL1202', 2],
        ['Matrices and Differential Calculus', '23UBSL1101', 3]
      ],
      practical: [
        ['Drone Technology', '23UESP1204', 1, 25], ['Digital Fabrication', '23UHSP1203', 2, 50],
        ['Engineering Physics', '23UBSP1204', 1, 25], ['Electronics Devices and Circuits', '23UESP1203', 1, 25],
        ['Liberal Learning-II', '23UCCP1202', 2, 50]
      ],
      audit: []
    },
    {
      id: 'g3',
      branches: ['Mechanical Engineering', 'Civil Engineering'],
      theory: [
        ['Matrices and Differential Calculus', '23UBSL1101', 3], ['Environmental Chemistry', '23UBSL1102', 2],
        ['Basic Electrical Engineering', '23UESL1101', 3], ['Programming for Problem Solving', '23UESL1102', 3],
        ['Universal Human Values', '23UHSL1101', 3]
      ],
      practical: [
        ['Environmental Chemistry', '23UBSP1102', 1, 25], ['Basic Electrical Engineering', '23UESP1101', 1, 25],
        ['Programming for Problem Solving', '23UESP1102', 1, 25], ['Design Thinking & Idea Lab', '23USCP1101', 1, 25],
        ['Liberal Learning-I', '23UCCP1101', 2, 50]
      ],
      audit: [['Foreign Language', '23UAUP1101']]
    },
    {
      id: 'g4',
      branches: ['Computer Engineering', 'Information Technology', 'CSE (Data Science)', 'CSE (Cyber Security)'],
      theory: [
        ['Matrices and Differential Calculus', '23UBSL1101', 3], ['Environmental Chemistry', '23UBSL1102', 2],
        ['Digital Logic Design', '23UESL1105', 3], ['Programming for Problem Solving', '23UESL1102', 3],
        ['Universal Human Values', '23UHSL1101', 3]
      ],
      practical: [
        ['Environmental Chemistry', '23UBSP1102', 1, 25], ['Digital Logic Design', '23UESP1105', 1, 25],
        ['Programming for Problem Solving', '23UESP1102', 1, 25], ['Design Thinking & Idea Lab', '23USCP1101', 1, 25],
        ['Liberal Learning-I', '23UCCP1101', 2, 50]
      ],
      audit: [['Foreign Language', '23UAUP1101']]
    }
  ];

  const $ = (id) => document.getElementById(id);
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const round2 = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  const clampMark = (value) => value === '' ? NaN : Number(value);

  function gradeForPercentage(percentage) {
    for (const rule of GRADING_SCALE) if (percentage >= rule.min) return { grade: rule.grade, point: rule.point };
    return { grade: 'F', point: 0 };
  }

  function statusSelect(prefix, index) {
    return `<select class="select sgpa-status" id="${prefix}-${index}-status" data-status="${prefix}" aria-label="Subject status">
      <option value="present">Present</option><option value="failed">Failed</option><option value="absent">Absent</option><option value="incomplete">Incomplete</option>
    </select>`;
  }

  function selectedGroup() {
    const branch = $('sgpaBranch')?.value || '';
    return groups.find((g) => g.branches.includes(branch)) || null;
  }

  function renderSubjects() {
    const group = selectedGroup();
    if (!group) {
      $('theorySubjects').innerHTML = '<tr><td colspan="11" class="small muted">Select a branch to load theory subjects.</td></tr>';
      $('practicalSubjects').innerHTML = '<tr><td colspan="6" class="small muted">Select a branch to load practical subjects.</td></tr>';
      $('auditSubjects').innerHTML = '';
      $('creditSummary').textContent = '20 total credits';
      return;
    }

    $('theorySubjects').innerHTML = group.theory.map((subject, i) => {
      const id = `theory-${i}`;
      return `<tr data-theory-index="${i}">
        <td data-label="Subject"><strong>${esc(subject[0])}</strong><small>${esc(subject[1])}</small></td>
        <td data-label="TAE-1"><input class="input sgpa-mark" id="${id}-tae1" data-field="tae1" type="number" min="0" max="10" step="0.01" inputmode="decimal" aria-label="${esc(subject[0])} TAE-1"></td>
        <td data-label="TAE-2"><input class="input sgpa-mark" id="${id}-tae2" data-field="tae2" type="number" min="0" max="10" step="0.01" inputmode="decimal" aria-label="${esc(subject[0])} TAE-2"></td>
        <td data-label="CAE-1"><input class="input sgpa-mark" id="${id}-cae1" data-field="cae1" type="number" min="0" max="20" step="0.01" inputmode="decimal" aria-label="${esc(subject[0])} CAE-1"></td>
        <td data-label="CAE-2"><input class="input sgpa-mark" id="${id}-cae2" data-field="cae2" type="number" min="0" max="20" step="0.01" inputmode="decimal" aria-label="${esc(subject[0])} CAE-2"></td>
        <td data-label="Avg CAE"><strong class="sgpa-auto" data-output="avg-cae">0.00</strong></td>
        <td data-label="Internal"><strong class="sgpa-auto" data-output="internal">0.00</strong></td>
        <td data-label="Expected ESE"><input class="input sgpa-mark" id="${id}-ese" data-field="ese" type="number" min="0" max="60" step="0.01" inputmode="decimal" aria-label="${esc(subject[0])} Expected ESE"></td>
        <td data-label="Total"><strong class="sgpa-auto" data-output="total">0.00</strong></td>
        <td data-label="Credit">${subject[2]}</td>
        ${statusSelect(id, i).replace('<select', '<td data-label="Status"><select').replace('</select>', '</select></td>')}
      </tr>`;
    }).join('');

    $('practicalSubjects').innerHTML = group.practical.map((subject, i) => {
      const id = `practical-${i}`;
      return `<tr data-practical-index="${i}">
        <td data-label="Subject"><strong>${esc(subject[0])}</strong><small>${esc(subject[1])}</small></td>
        <td data-label="Marks obtained"><input class="input sgpa-mark" id="${id}-marks" data-field="practical" type="number" min="0" max="${subject[3]}" step="0.01" inputmode="decimal" aria-label="${esc(subject[0])} marks out of ${subject[3]}"></td>
        <td data-label="Maximum">${subject[3]}</td>
        <td data-label="Percentage"><strong class="sgpa-auto" data-output="practical-percentage">0.00%</strong></td>
        <td data-label="Credit">${subject[2]}</td>
        ${statusSelect(id, i).replace('<select', '<td data-label="Status"><select').replace('</select>', '</select></td>')}
      </tr>`;
    }).join('');

    if (group.audit.length) {
      $('auditSubjects').innerHTML = group.audit.map((item) => `<div class="sgpa-audit-item"><span class="badge b-gray">Audit course</span><strong>${esc(item[0])}</strong><span>${esc(item[1])}</span><span>Excluded from SGPA</span></div>`).join('');
    } else {
      $('auditSubjects').innerHTML = '<div class="sgpa-audit-item sgpa-audit-none"><span class="badge b-gray">Audit course</span><span>No audit course in this branch group.</span></div>';
    }

    const creditTotal = group.theory.reduce((sum, s) => sum + s[2], 0) + group.practical.reduce((sum, s) => sum + s[2], 0);
    $('creditSummary').textContent = `${creditTotal} total credits`;
  }

  function updateTheoryRow(row) {
    const get = (field) => clampMark(row.querySelector(`[data-field="${field}"]`)?.value);
    const tae1 = get('tae1'), tae2 = get('tae2'), cae1 = get('cae1'), cae2 = get('cae2'), ese = get('ese');
    const allKnown = [tae1, tae2, cae1, cae2, ese].every(Number.isFinite);
    if (!allKnown) {
      row.querySelector('[data-output="avg-cae"]').textContent = [cae1, cae2].every(Number.isFinite) ? ((cae1 + cae2) / 2).toFixed(2) : '0.00';
      row.querySelector('[data-output="internal"]').textContent = [tae1, tae2, cae1, cae2].every(Number.isFinite) ? (tae1 + tae2 + (cae1 + cae2) / 2).toFixed(2) : '0.00';
      row.querySelector('[data-output="total"]').textContent = '0.00';
      return;
    }
    const avgCae = (cae1 + cae2) / 2;
    const internal = tae1 + tae2 + avgCae;
    const total = internal + ese;
    row.querySelector('[data-output="avg-cae"]').textContent = avgCae.toFixed(2);
    row.querySelector('[data-output="internal"]').textContent = internal.toFixed(2);
    row.querySelector('[data-output="total"]').textContent = total.toFixed(2);
  }

  function updatePracticalRow(row) {
    const input = row.querySelector('[data-field="practical"]');
    const maximum = Number(input.max);
    const mark = clampMark(input.value);
    row.querySelector('[data-output="practical-percentage"]').textContent = Number.isFinite(mark) ? `${((mark / maximum) * 100).toFixed(2)}%` : '0.00%';
  }

  function readTheory(group) {
    const items = [];
    const errors = [];
    group.theory.forEach((subject, i) => {
      const row = document.querySelector(`[data-theory-index="${i}"]`);
      const status = row.querySelector('.sgpa-status').value;
      const values = {};
      ['tae1', 'tae2', 'cae1', 'cae2', 'ese'].forEach((field) => {
        const input = row.querySelector(`[data-field="${field}"]`);
        values[field] = clampMark(input.value);
        if (STATUS_RULES.present.include && status === 'present') {
          const max = THEORY_LIMITS[field];
          input.setAttribute('aria-invalid', 'false');
          if (!Number.isFinite(values[field])) errors.push(`${subject[0]}: enter ${field.toUpperCase().replace('TAE', 'TAE-').replace('CAE', 'CAE-')}.`);
          else if (values[field] < 0 || values[field] > max) {
            input.setAttribute('aria-invalid', 'true');
            errors.push(`${subject[0]}: ${field.toUpperCase()} must be between 0 and ${max}.`);
          }
        }
      });
      if (status === 'present') {
        const avgCae = (values.cae1 + values.cae2) / 2;
        const internal = values.tae1 + values.tae2 + avgCae;
        const total = internal + values.ese;
        if (Number.isFinite(total)) items.push({
          name: subject[0], code: subject[1], credit: subject[2], max: 100, total: round2(total), status, kind: 'Theory',
          tae1: round2(values.tae1), tae2: round2(values.tae2), cae1: round2(values.cae1),
          cae2: round2(values.cae2), avgCae: round2(avgCae), internal: round2(internal), ese: round2(values.ese)
        });
      } else {
        items.push({
          name: subject[0], code: subject[1], credit: subject[2], max: 100, total: 0, status, kind: 'Theory',
          tae1: 0, tae2: 0, cae1: 0, cae2: 0, avgCae: 0, internal: 0, ese: 0
        });
      }
    });
    return { items, errors };
  }

  function readPractical(group) {
    const items = [];
    const errors = [];
    group.practical.forEach((subject, i) => {
      const row = document.querySelector(`[data-practical-index="${i}"]`);
      const input = row.querySelector('[data-field="practical"]');
      const status = row.querySelector('.sgpa-status').value;
      const mark = clampMark(input.value);
      if (status === 'present') {
        input.setAttribute('aria-invalid', 'false');
        if (!Number.isFinite(mark)) errors.push(`${subject[0]}: enter practical marks.`);
        else if (mark < 0 || mark > subject[3]) {
          input.setAttribute('aria-invalid', 'true');
          errors.push(`${subject[0]}: practical marks must be between 0 and ${subject[3]}.`);
        }
      }
      items.push({
        name: subject[0], code: subject[1], credit: subject[2], max: subject[3],
        total: status === 'present' && Number.isFinite(mark) ? round2(mark) : 0,
        status, kind: 'Practical', practicalMarks: status === 'present' && Number.isFinite(mark) ? round2(mark) : 0
      });
    });
    return { items, errors };
  }

  function calculate() {
    const validation = $('validationSummary');
    validation.hidden = true;
    validation.textContent = '';
    const errors = [];
    if (!$('studentName').value.trim()) errors.push('Enter the student name.');
    if (!$('sgpaBranch').value) errors.push('Select a branch.');
    if (!$('sgpaSemester').value) errors.push('Select a semester.');
    const group = selectedGroup();
    if (!group) {
      showValidation(errors);
      return null;
    }

    const theory = readTheory(group);
    const practical = readPractical(group);
    errors.push(...theory.errors, ...practical.errors);
    if (errors.length) {
      showValidation(errors);
      return null;
    }

    const subjects = [...theory.items, ...practical.items];
    let weightedPoints = 0;
    let totalCredits = 0;
    let totalMarks = 0;
    let maxMarks = 0;

    subjects.forEach((subject) => {
      totalCredits += subject.credit;
      totalMarks += subject.total;
      maxMarks += subject.max;
      const statusRule = STATUS_RULES[subject.status];
      let result;
      if (statusRule && statusRule.gradePointFromMarks === false) result = { grade: statusRule.grade, point: statusRule.gradePoint };
      else result = gradeForPercentage((subject.total / subject.max) * 100);
      subject.grade = result.grade;
      subject.point = result.point;
      weightedPoints += subject.credit * subject.point;
    });

    const sgpa = totalCredits ? round2(weightedPoints / totalCredits) : 0;
    const percentage = maxMarks ? round2((totalMarks / maxMarks) * 100) : 0;
    return { sgpa, percentage, totalMarks: round2(totalMarks), maxMarks, totalCredits, subjects };
  }

  function showValidation(errors) {
    const validation = $('validationSummary');
    validation.hidden = false;
    validation.innerHTML = `<strong>Please correct the following:</strong><ul>${errors.map((error) => `<li>${esc(error)}</li>`).join('')}</ul>`;
    validation.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function performanceStatus(sgpa) {
    if (sgpa >= 9) return 'Excellent';
    if (sgpa >= 8) return 'Very good';
    if (sgpa >= 7) return 'Good';
    if (sgpa >= 6) return 'Satisfactory';
    if (sgpa >= 5) return 'Needs improvement';
    return 'At-risk';
  }

  function renderResults(result) {
    $('resultSgpa').textContent = result.sgpa.toFixed(2);
    $('resultStatus').textContent = performanceStatus(result.sgpa);
    $('resultTotalMarks').textContent = result.totalMarks.toFixed(2);
    $('resultMaxMarks').textContent = `out of ${result.maxMarks}`;
    $('resultPercentage').textContent = `${result.percentage.toFixed(2)}%`;
    $('resultCredits').textContent = result.totalCredits;
    $('subjectBreakdown').innerHTML = result.subjects.map((subject) => `<tr>
      <td data-label="Subject"><strong>${esc(subject.name)}</strong><small>${esc(subject.kind)}</small></td>
      <td data-label="Code">${esc(subject.code)}</td>
      <td data-label="Marks">${subject.total.toFixed(2)}</td>
      <td data-label="Maximum">${subject.max}</td>
      <td data-label="Credits">${subject.credit}</td>
      <td data-label="Grade"><span class="badge ${subject.grade === 'F' || subject.grade === 'AB' || subject.grade === 'I' ? 'b-red' : 'b-mint'}">${esc(subject.grade)}</span></td>
      <td data-label="Grade point">${subject.point}</td>
    </tr>`).join('');
    $('sgpaResult').hidden = false;
    $('sgpaResult').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetAll() {
    $('sgpaForm').reset();
    $('sgpaBranch').value = '';
    $('sgpaSemester').value = '';
    $('validationSummary').hidden = true;
    $('sgpaResult').hidden = true;
    renderSubjects();
  }

  async function loadImageDataUrl(url) {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (_) {
      return null;
    }
  }

  async function ensureJsPdf() {
    if (window.jspdf?.jsPDF) return window.jspdf.jsPDF;
    return await new Promise((resolve, reject) => {
      const script = document.querySelector('script[data-sgpa-pdf]');
      if (script) {
        script.addEventListener('load', () => resolve(window.jspdf?.jsPDF), { once: true });
        script.addEventListener('error', () => reject(new Error('PDF library unavailable')), { once: true });
        return;
      }
      const next = document.createElement('script');
      next.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      next.defer = true;
      next.dataset.sgpaPdf = 'true';
      next.onload = () => resolve(window.jspdf?.jsPDF);
      next.onerror = () => reject(new Error('PDF library unavailable'));
      document.head.appendChild(next);
    });
  }

  async function downloadPdf() {
    const result = calculate();
    if (!result) return;
    try {
      const JsPDF = await ensureJsPdf();
      if (!JsPDF) throw new Error('PDF library unavailable');
      const doc = new JsPDF({ unit: 'mm', format: 'a4' });
      const logo = await loadImageDataUrl(document.documentElement.dataset.root + 'assets/icons/raisoni-nexus-logo.png');
      if (logo) doc.addImage(logo, 'PNG', 15, 10, 18, 18);
      doc.setTextColor(112, 71, 235);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.text('Raisoni Nexus', 38, 18);
      doc.setTextColor(23, 21, 45);
      doc.setFontSize(15);
      doc.text('SGPA Predictor Report', 38, 26);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(74, 72, 104);
      doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 38, 32);
      doc.text('ESTIMATED RESULT - Verify against official university records.', 15, 40);

      doc.setDrawColor(230, 231, 242);
      doc.line(15, 44, 195, 44);
      doc.setTextColor(23, 21, 45);
      doc.setFontSize(10);
      const details = [
        ['Student', $('studentName').value.trim()],
        ['Enrollment', $('studentEnrollment').value.trim() || 'Not provided'],
        ['Branch', $('sgpaBranch').value],
        ['Semester', $('sgpaSemester').value],
        ['Academic year', $('academicYear').value.trim() || 'Not provided']
      ];
      let y = 52;
      details.forEach(([label, value]) => {
        doc.setFont('helvetica', 'bold'); doc.text(`${label}:`, 15, y);
        doc.setFont('helvetica', 'normal'); doc.text(String(value).slice(0, 80), 48, y);
        y += 7;
      });

      y += 3;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Subject breakdown', 15, y);
      y += 6;
      doc.setFontSize(8);
      result.subjects.forEach((subject) => {
        if (y > 278) { doc.addPage(); y = 18; }
        doc.setFont('helvetica', 'bold');
        doc.text(String(subject.name).slice(0, 48), 15, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`${subject.code}`, 92, y);
        doc.text(`${subject.kind}`, 127, y);
        doc.text(`${subject.total.toFixed(2)} / ${subject.max}`, 150, y);
        doc.text(`Cr ${subject.credit}`, 174, y);
        doc.text(`${subject.grade} (${subject.point})`, 188, y);
        y += 6;
        if (subject.kind === 'Theory') {
          if (y > 278) { doc.addPage(); y = 18; }
          doc.setFontSize(7);
          doc.setTextColor(74, 72, 104);
          doc.text(
            `TAE-1 ${subject.tae1.toFixed(2)} / 10  |  TAE-2 ${subject.tae2.toFixed(2)} / 10  |  CAE-1 ${subject.cae1.toFixed(2)} / 20  |  CAE-2 ${subject.cae2.toFixed(2)} / 20`,
            15,
            y
          );
          y += 5;
          if (y > 278) { doc.addPage(); y = 18; }
          doc.text(
            `Avg CAE ${subject.avgCae.toFixed(2)} / 20  |  Internal ${subject.internal.toFixed(2)} / 40  |  Expected ESE ${subject.ese.toFixed(2)} / 60`,
            15,
            y
          );
          y += 7;
          doc.setTextColor(23, 21, 45);
          doc.setFontSize(8);
        } else {
          doc.setFontSize(7);
          doc.setTextColor(74, 72, 104);
          doc.text(`Practical marks: ${subject.practicalMarks.toFixed(2)} / ${subject.max}`, 15, y);
          y += 7;
          doc.setTextColor(23, 21, 45);
          doc.setFontSize(8);
        }
      });

      const audit = selectedGroup()?.audit || [];
      if (audit.length) {
        if (y > 278) { doc.addPage(); y = 18; }
        doc.setFont('helvetica', 'bold');
        doc.text('Audit course', 15, y);
        doc.setFont('helvetica', 'normal');
        doc.text(`${audit[0][0]} - ${audit[0][1]} - AU - excluded from SGPA`, 48, y);
        y += 8;
      }

      if (y > 260) { doc.addPage(); y = 18; }
      doc.setDrawColor(230, 231, 242);
      doc.line(15, y + 2, 195, y + 2);
      y += 10;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text(`Estimated SGPA: ${result.sgpa.toFixed(2)}`, 15, y);
      doc.setFontSize(10);
      doc.text(`Total marks: ${result.totalMarks.toFixed(2)} / ${result.maxMarks}`, 15, y + 8);
      doc.text(`Percentage: ${result.percentage.toFixed(2)}%`, 15, y + 15);
      doc.text(`Total credits: ${result.totalCredits}`, 15, y + 22);
      doc.text(`Performance: ${performanceStatus(result.sgpa)}`, 15, y + 29);
      doc.setFontSize(8);
      doc.setTextColor(74, 72, 104);
      doc.text('Provisional grade scale: 90+=10, 80+=9, 70+=8, 60+=7, 50+=6, 45+=5, 40+=4, below 40=0.', 15, y + 38);
      doc.text('Official university grading rules must replace this scale before relying on the result.', 15, y + 44);
      doc.save(`Raisoni-Nexus-SGPA-${$('studentName').value.trim().replace(/[^a-z0-9]+/gi, '-') || 'Report'}.pdf`);
      if (window.NX) NX.toast('PDF report downloaded.');
    } catch (error) {
      if (window.NX) NX.toast(error.message || 'Could not generate the PDF.', 'error');
    }
  }

  function init() {
    const branchSelect = $('sgpaBranch');
    const branches = groups.flatMap((group) => group.branches);
    branchSelect.innerHTML += branches.map((branch) => `<option value="${esc(branch)}">${esc(branch)}</option>`).join('');
    const semesterSelect = $('sgpaSemester');
    semesterSelect.innerHTML += Array.from({ length: 8 }, (_, i) => `<option value="${i + 1}">Semester ${i + 1}</option>`).join('');

    renderSubjects();
    document.addEventListener('input', (event) => {
      const row = event.target.closest('[data-theory-index]');
      if (row) updateTheoryRow(row);
      const practicalRow = event.target.closest('[data-practical-index]');
      if (practicalRow) updatePracticalRow(practicalRow);
      if (event.target.className && event.target.className.includes('sgpa-mark')) event.target.setAttribute('aria-invalid', 'false');
    });
    branchSelect.addEventListener('change', () => {
      renderSubjects();
      $('sgpaResult').hidden = true;
    });
    $('sgpaForm').addEventListener('submit', (event) => {
      event.preventDefault();
      const result = calculate();
      if (result) renderResults(result);
    });
    $('resetSgpa').addEventListener('click', resetAll);
    $('editMarks').addEventListener('click', () => {
      $('marksEntryHeading').scrollIntoView({ behavior: 'smooth', block: 'start' });
      $('theorySubjects').querySelector('input')?.focus();
    });
    $('downloadPdf').addEventListener('click', downloadPdf);

    window.SGPAEngine = { groups, GRADING_SCALE, STATUS_RULES, gradeForPercentage, calculate, round2 };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
