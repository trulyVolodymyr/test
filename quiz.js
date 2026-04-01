// ── EmailJS Config ─────────────────────────────────────────────────────────
const EMAILJS_PUBLIC_KEY  = 'uNbDNk-6v4kdxxcyG';   // replace after setup
const EMAILJS_SERVICE_ID  = 'service_r6pyv3x';   // replace after setup
const EMAILJS_TEMPLATE_ID = 'template_0xbijqt';  // replace after setup
const RECIPIENT_EMAIL     = 'vvvychikov@gmail.com';

// ── State ──────────────────────────────────────────────────────────────────
const answers   = new Array(QUESTIONS.length).fill(null);
const LETTERS   = ['А', 'Б', 'В'];
let submitted   = false;
console.log(1)
// ── Build UI ───────────────────────────────────────────────────────────────
function buildQuiz() {
  const container = document.getElementById('questions-container');
  container.innerHTML = '';

  TOPICS.forEach(topic => {
    // Topic heading
    const hdr = document.createElement('div');
    hdr.className = 'topic-header';
    hdr.textContent = topic.title;
    container.appendChild(hdr);

    // Questions for this topic
    for (let i = topic.start - 1; i < topic.end; i++) {
      const q = QUESTIONS[i];

      const card = document.createElement('div');
      card.className = 'q-card';
      card.id = 'qcard-' + i;

      const header = document.createElement('div');
      header.className = 'q-header';
      header.innerHTML = `
        <span class="q-num">${i + 1}.</span>
        <span class="q-text">${q.text}</span>
      `;

      const opts = document.createElement('div');
      opts.className = 'options';

      q.options.forEach((optText, oi) => {
        const btn = document.createElement('button');
        btn.className = 'opt-btn';
        btn.id = `opt-${i}-${oi}`;
        btn.innerHTML = `
          <span class="opt-letter">${LETTERS[oi]}</span>
          <span>${optText}</span>
        `;
        btn.addEventListener('click', () => selectAnswer(i, oi));
        opts.appendChild(btn);
      });

      card.appendChild(header);
      card.appendChild(opts);
      container.appendChild(card);
    }
  });
}

// ── Answer Selection ───────────────────────────────────────────────────────
function selectAnswer(qi, oi) {
  if (submitted) return;

  answers[qi] = oi;

  // Update button states
  QUESTIONS[qi].options.forEach((_, i) => {
    const btn = document.getElementById(`opt-${qi}-${i}`);
    btn.classList.toggle('selected', i === oi);
  });

  // Mark card answered
  document.getElementById('qcard-' + qi).classList.add('is-answered');

  updateProgress();
}

// ── Progress ───────────────────────────────────────────────────────────────
function updateProgress() {
  const done = answers.filter(a => a !== null).length;
  const total = QUESTIONS.length;
  const pct = Math.round((done / total) * 100);

  document.getElementById('prog-fill').style.width = pct + '%';
  document.getElementById('prog-text').textContent = `${done} з ${total} відповідей`;
  document.getElementById('prog-pct').textContent = pct + '%';

  const hint = document.getElementById('submit-hint');
  if (done === total) {
    hint.textContent = 'Всі питання заповнені — можна завершувати.';
  } else {
    hint.textContent = `Залишилось: ${total - done} питань`;
  }
}

// ── Submit ─────────────────────────────────────────────────────────────────
function submitTest() {
  // Validate required student fields
  const requiredFields = ['f-name', 'f-spec', 'f-group', 'f-date'];
  let hasEmpty = false;
  requiredFields.forEach(id => {
    const el = document.getElementById(id);
    if (!el.value.trim()) {
      el.classList.add('field-error');
      hasEmpty = true;
    } else {
      el.classList.remove('field-error');
    }
  });
  if (hasEmpty) {
    document.getElementById('student-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  const done = answers.filter(a => a !== null).length;

  if (done < QUESTIONS.length) {
    const remaining = QUESTIONS.length - done;
    const ok = confirm(
      `Є ${remaining} питань без відповіді.\nЗавершити тест зараз?`
    );
    if (!ok) return;
  }

  submitted = true;
  document.getElementById('submit-btn').disabled = true;

  // Score
  let correct = 0;
  answers.forEach((a, i) => {
    if (a === QUESTIONS[i].correct) correct++;
  });

  const wrong   = answers.filter((a, i) => a !== null && a !== QUESTIONS[i].correct).length;
  const skipped = answers.filter(a => a === null).length;
  const pct     = Math.round((correct / QUESTIONS.length) * 100);

  // Grade label
  let grade;
  if (pct >= 90)      grade = 'Відмінно (A)';
  else if (pct >= 75) grade = 'Добре (B)';
  else if (pct >= 60) grade = 'Задовільно (C)';
  else                grade = 'Незадовільно (F)';

  // Show results panel
  document.getElementById('res-score').textContent  = `${correct} / ${QUESTIONS.length} балів`;
  document.getElementById('res-grade').textContent   = grade + ' — ' + pct + '%';
  document.getElementById('stat-correct').textContent = correct;
  document.getElementById('stat-wrong').textContent   = wrong;
  document.getElementById('stat-skip').textContent    = skipped;
  document.getElementById('stat-pct').textContent     = pct + '%';

  const panel = document.getElementById('results-panel');
  panel.style.display = 'block';

  // Highlight answers
  QUESTIONS.forEach((q, qi) => {
    const correctBtn = document.getElementById(`opt-${qi}-${q.correct}`);
    correctBtn.classList.add('correct');

    if (answers[qi] !== null && answers[qi] !== q.correct) {
      const wrongBtn = document.getElementById(`opt-${qi}-${answers[qi]}`);
      wrongBtn.classList.add('wrong');
    }

    // Disable all buttons for this question
    q.options.forEach((_, oi) => {
      document.getElementById(`opt-${qi}-${oi}`).disabled = true;
    });

    document.getElementById('qcard-' + qi).classList.add('is-submitted');
  });

  // Send results by email
  sendResultsByEmail(correct, wrong, skipped, pct, grade);

  // Scroll to results
  setTimeout(() => {
    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
}

// ── Send Results by Email ──────────────────────────────────────────────────
function sendResultsByEmail(correct, wrong, skipped, pct, grade) {
  const name    = document.getElementById('f-name').value  || '—';
  const spec    = document.getElementById('f-spec').value  || '—';
  const group   = document.getElementById('f-group').value || '—';
  const dateVal = document.getElementById('f-date').value;
  const date    = dateVal
    ? new Date(dateVal).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : '—';

  emailjs.init(EMAILJS_PUBLIC_KEY);

  emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, {
    to_email:  RECIPIENT_EMAIL,
    student_name:  name,
    specialty:     spec,
    group:         group,
    date:          date,
    score:         `${correct} / ${QUESTIONS.length}`,
    correct:       correct,
    wrong:         wrong,
    skipped:       skipped,
    percent:       pct + '%',
    grade:         grade,
  }).catch(err => {
    console.error('EmailJS error:', err);
  });
}

// ── Reset ──────────────────────────────────────────────────────────────────
function resetTest() {
  answers.fill(null);
  submitted = false;

  document.getElementById('submit-btn').disabled = false;
  document.getElementById('results-panel').style.display = 'none';

  buildQuiz();
  updateProgress();

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Set today's date as default ────────────────────────────────────────────
function setDefaultDate() {
  const dateInput = document.getElementById('f-date');
  if (dateInput) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
  }
}

// ── Init ───────────────────────────────────────────────────────────────────
buildQuiz();
updateProgress();
setDefaultDate();

['f-name', 'f-spec', 'f-group', 'f-date'].forEach(id => {
  document.getElementById(id).addEventListener('input', function () {
    this.classList.remove('field-error');
  });
});
