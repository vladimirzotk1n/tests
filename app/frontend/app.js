const API_BASE = '/api';

const navTree        = document.getElementById('nav-tree');
const welcomeState   = document.getElementById('welcome-state');
const lectureContent = document.getElementById('lecture-content');
const chapterLabel   = document.getElementById('lecture-chapter-label');
const lectureTitle   = document.getElementById('lecture-title');
const markdownBody   = document.getElementById('markdown-body');
const breadcrumb     = document.getElementById('breadcrumb');
const actionBar      = document.getElementById('action-bar');
const testBtn        = document.getElementById('test-btn');
const testPanel      = document.getElementById('test-panel');
const testLoading    = document.getElementById('test-loading');
const testQuestions  = document.getElementById('test-questions');
const testFooter     = document.getElementById('test-footer');
const submitBtn      = document.getElementById('submit-btn');
const testScore      = document.getElementById('test-score');
const testSubtitle   = document.getElementById('test-subtitle');
const searchInput    = document.getElementById('search-input');

let currentChapter = null;
let currentLecture = null;
let allChapters    = {};   // {chapter: [lecture,...]}
let userAnswers    = {};   // {idx: letter}
let surveyData     = null;
let testSubmitted  = false;

marked.setOptions({ gfm: true, breaks: true });

function setBreadcrumb(chapter, lecture) {
  if (!chapter) { breadcrumb.innerHTML = ''; return; }
  let html = `<span class="bc-item">${escHtml(chapter)}</span>`;
  if (lecture) {
    html += `<span class="bc-sep">›</span><span class="bc-item last">${escHtml(lecture)}</span>`;
  }
  breadcrumb.innerHTML = html;
}

function escHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Safely render Markdown that contains LaTeX math blocks.
 *
 * Strategy:
 *  1. Extract all math spans ($$...$$, $...$, \[...\], \(...\), and the
 *     mixed $\(...\)$ variant) and replace them with unique placeholders
 *     BEFORE passing the text to marked, so the Markdown parser cannot
 *     break/wrap them.
 *  2. Parse the remaining Markdown with marked.
 *  3. Restore placeholders as KaTeX-rendered HTML.
 */
function renderMarkdownWithMath(el, mdText) {
  const mathBlocks = [];
  let counter = 0;

  const ph = (i) => `\x02MATH${i}\x03`;

  let safe = mdText;

  // 1. $$ ... $$ — display, multiline
  safe = safe.replace(/\$\$([\s\S]+?)\$\$/g, (_, inner) => {
    mathBlocks[counter] = { display: true, src: inner };
    return ph(counter++);
  });

  // 2. \[ ... \] — display, multiline
  safe = safe.replace(/\\\[([\s\S]+?)\\\]/g, (_, inner) => {
    mathBlocks[counter] = { display: true, src: inner };
    return ph(counter++);
  });

  // 3. $\( ... \)$ — mixed notation produced by some editors/LLMs
  safe = safe.replace(/\$\\\(([\s\S]+?)\\\)\$/g, (_, inner) => {
    mathBlocks[counter] = { display: false, src: inner };
    return ph(counter++);
  });

  // 4. \( ... \) — inline
  safe = safe.replace(/\\\(([\s\S]+?)\\\)/g, (_, inner) => {
    mathBlocks[counter] = { display: false, src: inner };
    return ph(counter++);
  });

  // 5. $ ... $ — inline, single line only (avoid false positives with prices etc.)
  safe = safe.replace(/\$([^\n$]+?)\$/g, (_, inner) => {
    mathBlocks[counter] = { display: false, src: inner };
    return ph(counter++);
  });

  // 6. Parse markdown (now free of math delimiters)
  let html = marked.parse(safe);

  // 7. Restore math placeholders as KaTeX-rendered HTML
  html = html.replace(/\x02MATH(\d+)\x03/g, (_, i) => {
    const { display, src } = mathBlocks[Number(i)];
    try {
      return window.katex
        ? katex.renderToString(src, { displayMode: display, throwOnError: false })
        : (display ? `$$${src}$$` : `$${src}$`);
    } catch (e) {
      return escHtml(display ? `$$${src}$$` : `$${src}$`);
    }
  });

  el.innerHTML = html;
}

/* ── Sidebar build ── */
async function loadChapters() {
  navTree.innerHTML = `<div class="sidebar-loading">Loading…</div>`;
  try {
    const res = await fetch(`${API_BASE}/lectures`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    allChapters = await res.json();
    buildSidebar(allChapters);
  } catch (err) {
    console.error(err);
    navTree.innerHTML = `<div class="sidebar-error">Failed to load course structure.<br><small>${err.message}</small></div>`;
  }
}

function buildSidebar(chapters, filter = '') {
  navTree.innerHTML = '';
  const filterLow = filter.toLowerCase();

  for (const chapter in chapters) {
    const lectures = chapters[chapter];
    const filteredLectures = filter
      ? lectures.filter(l => l.toLowerCase().includes(filterLow) || chapter.toLowerCase().includes(filterLow))
      : lectures;

    if (filter && filteredLectures.length === 0) continue;

    const group = document.createElement('div');
    group.className = 'chapter-group';

    /* Toggle button */
    const toggle = document.createElement('button');
    toggle.className = 'chapter-toggle';
    const isOpen = !filter || filteredLectures.length > 0;
    if (isOpen) toggle.classList.add('open');

    toggle.innerHTML = `
      <svg class="chapter-arrow" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2.5">
        <path d="M6 4l4 4-4 4"/>
      </svg>
      ${escHtml(chapter)}
    `;

    /* Lectures list */
    const lectureList = document.createElement('div');
    lectureList.className = 'chapter-lectures' + (isOpen ? ' open' : '');

    filteredLectures.forEach(lecture => {
      const item = document.createElement('div');
      item.className = 'lecture-item';
      if (chapter === currentChapter && lecture === currentLecture) {
        item.classList.add('active');
      }
      item.dataset.chapter = chapter;
      item.dataset.lecture = lecture;
      item.innerHTML = `
        <svg class="item-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M3 3h10M3 6.5h10M3 10h7"/>
        </svg>
        ${escHtml(lecture)}
      `;
      item.addEventListener('click', () => loadLecture(chapter, lecture));
      lectureList.appendChild(item);
    });

    /* Toggle open/close */
    toggle.addEventListener('click', () => {
      const isNowOpen = lectureList.classList.toggle('open');
      toggle.classList.toggle('open', isNowOpen);
    });

    group.appendChild(toggle);
    group.appendChild(lectureList);
    navTree.appendChild(group);
  }
}

/* ── Search ── */
searchInput.addEventListener('input', () => {
  buildSidebar(allChapters, searchInput.value.trim());
});

/* ── Load lecture ── */
async function loadLecture(chapter, lecture) {
  if (currentChapter === chapter && currentLecture === lecture) return;

  currentChapter = chapter;
  currentLecture = lecture;
  userAnswers    = {};
  surveyData     = null;
  testSubmitted  = false;

  /* Update active state */
  document.querySelectorAll('.lecture-item').forEach(el => {
    el.classList.toggle(
      'active',
      el.dataset.chapter === chapter && el.dataset.lecture === lecture
    );
  });

  /* Reset UI */
  welcomeState.classList.add('hidden');
  lectureContent.classList.remove('hidden');
  testPanel.classList.add('hidden');
  testQuestions.innerHTML = '';
  testFooter.classList.add('hidden');
  testScore.classList.add('hidden');
  actionBar.classList.remove('hidden');
  testBtn.disabled = false;
  testBtn.innerHTML = `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
      <path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>
    </svg>
    Make a test
  `;

  chapterLabel.textContent = chapter;
  lectureTitle.textContent = lecture;
  setBreadcrumb(chapter, lecture);
  markdownBody.innerHTML = '<div class="sidebar-loading" style="padding:40px 0">Loading…</div>';

  /* Scroll top */
  document.getElementById('content-wrap').scrollTo({ top: 0, behavior: 'smooth' });

  try {
    const res = await fetch(`${API_BASE}/lectures/${encodeURIComponent(chapter)}/${encodeURIComponent(lecture)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const md = await res.text();
    renderMarkdownWithMath(markdownBody, md);
  } catch (err) {
    console.error(err);
    markdownBody.innerHTML = `<p style="color:var(--red)">Failed to load lecture: ${escHtml(err.message)}</p>`;
  }
}

/* ── Load & render test ── */
testBtn.addEventListener('click', async () => {
  if (!currentChapter || !currentLecture) return;

  testPanel.classList.remove('hidden');
  testLoading.classList.remove('hidden');
  testQuestions.innerHTML = '';
  testFooter.classList.add('hidden');
  testScore.classList.add('hidden');
  userAnswers   = {};
  testSubmitted = false;
  surveyData    = null;

  testSubtitle.textContent = `${currentChapter} › ${currentLecture}`;

  /* Scroll to test */
  setTimeout(() => testPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);

  try {
    const res = await fetch(
      `${API_BASE}/lectures/${encodeURIComponent(currentChapter)}/${encodeURIComponent(currentLecture)}/test`
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    surveyData = await res.json();
    testLoading.classList.add('hidden');
    renderTest(surveyData);
  } catch (err) {
    console.error(err);
    testLoading.classList.add('hidden');
    testQuestions.innerHTML = `<p style="color:var(--red);padding:12px 0">Failed to load test: ${escHtml(err.message)}</p>`;
  }
});

function renderTest(survey) {
  testQuestions.innerHTML = '';
  submitBtn.disabled = true;
  
  console.log('=== API Response Debug ===');
  console.log('Raw survey:', JSON.stringify(survey, null, 2));
  console.log('First question options:', survey.tests[0]?.options);
  console.log('Type of options[0]:', typeof survey.tests[0]?.options?.[0]);
  console.log('=========================');

  survey.tests.forEach((q, idx) => {
    const card = document.createElement('div');
    card.className = 'question-card';
    card.dataset.idx = idx;

    const num = document.createElement('div');
    num.className = 'question-num';
    num.textContent = `Question ${idx + 1} of ${survey.tests.length}`;

    const qText = document.createElement('div');
    qText.className = 'question-text';
    qText.textContent = q.question;

    card.appendChild(num);
    card.appendChild(qText);

    q.options.forEach(opt => {
      const letter = (typeof opt === 'string' && opt.length > 0) ? opt[0] : '?';
      // 2. Извлекаем текст (пропускаем "A) " — 3 символа)
      const text = (typeof opt === 'string' && opt.length > 3) 
        ? opt.slice(3).trim() 
        : (typeof opt === 'string' ? opt : 'Invalid option');

      const row = document.createElement('div');
      row.className = 'option-row';
      row.dataset.letter = letter;

      row.innerHTML = `
        <span class="option-letter">${letter}</span>
        <span class="option-text">${escHtml(text)}</span>
      `;

      row.addEventListener('click', () => {
        if (testSubmitted) return;
        card.querySelectorAll('.option-row').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
        userAnswers[idx] = letter;
        submitBtn.disabled = Object.keys(userAnswers).length < survey.tests.length;
      });

      card.appendChild(row);
    });

    testQuestions.appendChild(card);
  });

  testFooter.classList.remove('hidden');
  testScore.classList.add('hidden');
  submitBtn.disabled = true;
  submitBtn.textContent = 'Submit answers';
  submitBtn.onclick = submitTest;
}

function submitTest() {
  if (!surveyData || testSubmitted) return;
  testSubmitted = true;
  submitBtn.disabled = true;

  let correct = 0;
  const total = surveyData.tests.length;

  surveyData.tests.forEach((q, idx) => {
    const card     = testQuestions.querySelector(`.question-card[data-idx="${idx}"]`);
    const chosen   = userAnswers[idx];
    const rightAns = q.correct_answer; // single letter like "B"

    card.querySelectorAll('.option-row').forEach(row => {
      const letter = row.dataset.letter;

      if (letter === rightAns && letter === chosen) {
        row.classList.add('correct');
        correct++;
      } else if (letter === chosen && letter !== rightAns) {
        row.classList.add('wrong');
      } else if (letter === rightAns) {
        row.classList.add('reveal-correct');
      }
      row.style.cursor = 'default';
    });
  });

  const pct  = Math.round((correct / total) * 100);
  const pass = pct >= 60;

  testScore.classList.remove('hidden', 'pass', 'fail');
  testScore.classList.add(pass ? 'pass' : 'fail');
  testScore.textContent = `${correct} / ${total} correct (${pct}%)`;
}

/* ── Boot ── */
loadChapters();