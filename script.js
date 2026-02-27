/* ===========================
   STUDYFLOW — script.js
   =========================== */

// ── State
let tasks = [];
let currentFilter = 'all';

// ── DOM References
const subjectInput  = document.getElementById('subjectInput');
const taskInput     = document.getElementById('taskInput');
const diffSelect    = document.getElementById('diffSelect');
const examDate      = document.getElementById('examDate');
const addTaskBtn    = document.getElementById('addTaskBtn');
const taskList      = document.getElementById('taskList');
const emptyState    = document.getElementById('emptyState');
const generateBtn   = document.getElementById('generatePlanBtn');
const planSection   = document.getElementById('planSection');
const planCards     = document.getElementById('planCards');
const statTotal     = document.getElementById('statTotal');
const statDone      = document.getElementById('statDone');
const statPct       = document.getElementById('statPct');
const progressFill  = document.getElementById('progressFill');
const themeToggle   = document.getElementById('themeToggle');
const toast         = document.getElementById('toast');
const filterBtns    = document.querySelectorAll('.filter-btn');

// Pomodoro
const pomoToggle  = document.getElementById('pomoToggle');
const pomoPanel   = document.getElementById('pomoPanel');
const pomoDisplay = document.getElementById('pomoDisplay');
const pomoStart   = document.getElementById('pomoStart');
const pomoReset   = document.getElementById('pomoReset');
const pomoLabel   = document.getElementById('pomoLabel');

// ── Init
function init() {
  loadFromStorage();
  applyTheme();
  renderTasks();
  updateProgress();
  setMinDate();
}

// ── Local Storage
function loadFromStorage() {
  const stored = localStorage.getItem('studyflow_tasks');
  tasks = stored ? JSON.parse(stored) : [];
}

function saveToStorage() {
  localStorage.setItem('studyflow_tasks', JSON.stringify(tasks));
}

// ── Priority Logic
function calcPriority(task) {
  if (task.completed) return { score: -100, label: 'Low' };

  let score = 0;

  if (task.examDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exam = new Date(task.examDate);
    const diff = Math.ceil((exam - today) / (1000 * 60 * 60 * 24));
    if (diff <= 0)       score += 40; // overdue
    else if (diff <= 3)  score += 30;
    else if (diff <= 7)  score += 15;
  }

  if (task.difficulty === 'Hard')        score += 20;
  else if (task.difficulty === 'Medium') score += 10;

  let label = 'Low';
  if (score >= 35)      label = 'High';
  else if (score >= 15) label = 'Medium';

  return { score, label };
}

// ── Add Task
function addTask() {
  const subject  = subjectInput.value.trim();
  const taskName = taskInput.value.trim();
  const diff     = diffSelect.value;
  const date     = examDate.value;

  if (!subject || !taskName) {
    showToast('⚠️ Please fill in Subject and Task.');
    return;
  }

  const task = {
    id:         Date.now().toString(),
    subject,
    name:       taskName,
    difficulty: diff,
    examDate:   date,
    completed:  false,
    createdAt:  new Date().toISOString()
  };

  tasks.unshift(task);
  saveToStorage();
  renderTasks();
  updateProgress();

  subjectInput.value = '';
  taskInput.value    = '';
  diffSelect.value   = 'Medium';
  examDate.value     = '';

  showToast('✅ Task added!');
}

// ── Delete Task
function deleteTask(id) {
  tasks = tasks.filter(t => t.id !== id);
  saveToStorage();
  renderTasks();
  updateProgress();
  showToast('🗑️ Task removed.');
}

// ── Toggle Complete
function toggleComplete(id) {
  tasks = tasks.map(t =>
    t.id === id ? { ...t, completed: !t.completed } : t
  );
  saveToStorage();
  renderTasks();
  updateProgress();
}

// ── Render Tasks
function renderTasks() {
  const sorted = [...tasks].sort((a, b) =>
    calcPriority(b).score - calcPriority(a).score
  );

  let filtered;
  if (currentFilter === 'pending')       filtered = sorted.filter(t => !t.completed);
  else if (currentFilter === 'completed') filtered = sorted.filter(t => t.completed);
  else                                    filtered = sorted;

  taskList.innerHTML = '';

  if (filtered.length === 0) {
    taskList.appendChild(emptyState);
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  filtered.forEach((task, i) => {
    const { label } = calcPriority(task);
    taskList.appendChild(buildTaskEl(task, label, i));
  });
}

function buildTaskEl(task, priorityLabel, index) {
  const el = document.createElement('div');
  el.className = `task-item${task.completed ? ' completed' : ''}`;
  el.style.animationDelay = `${index * 0.04}s`;

  const diffBadgeClass = task.difficulty === 'Hard' ? 'badge-hard'
    : task.difficulty === 'Medium' ? 'badge-medium-diff' : 'badge-easy';

  const priorityBadgeClass = priorityLabel === 'High' ? 'badge-high'
    : priorityLabel === 'Medium' ? 'badge-medium' : 'badge-low';

  const dateStr = task.examDate ? `📅 ${formatDate(task.examDate)}` : '';

  el.innerHTML = `
    <div class="task-check" onclick="toggleComplete('${task.id}')" title="Mark complete">
      ${task.completed ? '✓' : ''}
    </div>
    <div class="task-body">
      <div class="task-top">
        <span class="task-subject">${escHtml(task.subject)}</span>
        <span class="badge ${priorityBadgeClass}">${priorityLabel}</span>
        <span class="badge ${diffBadgeClass}">${task.difficulty}</span>
      </div>
      <div class="task-name">${escHtml(task.name)}</div>
      <div class="task-meta">
        ${dateStr ? `<span class="task-date">${dateStr}</span>` : ''}
      </div>
    </div>
    <button class="task-delete" onclick="deleteTask('${task.id}')" title="Delete">✕</button>
  `;
  return el;
}

// ── Progress
function updateProgress() {
  const total = tasks.length;
  const done  = tasks.filter(t => t.completed).length;
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

  statTotal.textContent = total;
  statDone.textContent  = done;
  statPct.textContent   = `${pct}%`;
  progressFill.style.width = `${pct}%`;
}

// ── Generate Plan
function generatePlan() {
  const pending = tasks
    .filter(t => !t.completed)
    .map(t => ({ ...t, priority: calcPriority(t) }))
    .sort((a, b) => b.priority.score - a.priority.score)
    .slice(0, 5);

  if (pending.length === 0) {
    showToast('🎉 All tasks completed! Nothing left to plan.');
    planSection.classList.add('hidden');
    return;
  }

  planCards.innerHTML = '';
  planSection.classList.remove('hidden');
  planSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

  pending.forEach((task, i) => {
    const card = document.createElement('div');
    card.className = 'plan-card';
    card.style.animationDelay = `${i * 0.07}s`;

    const priorityBadgeClass = task.priority.label === 'High' ? 'badge-high'
      : task.priority.label === 'Medium' ? 'badge-medium' : 'badge-low';

    card.innerHTML = `
      <div class="plan-card-subject">${escHtml(task.subject)}</div>
      <div class="plan-card-task">${escHtml(task.name)}</div>
      <div style="display:flex;gap:7px;flex-wrap:wrap;align-items:center">
        <span class="badge ${priorityBadgeClass}">${task.priority.label} Priority</span>
        <span class="task-date" style="font-size:11px;">${task.difficulty}</span>
      </div>
    `;
    planCards.appendChild(card);
  });

  showToast(`📋 Plan generated — ${pending.length} top task${pending.length > 1 ? 's' : ''} ready!`);
}

// ── Filter
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderTasks();
  });
});

// ── Dark Mode
function applyTheme() {
  const dark = localStorage.getItem('studyflow_dark') === 'true';
  document.body.classList.toggle('dark', dark);
  themeToggle.querySelector('.theme-icon').textContent = dark ? '☀' : '☽';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  localStorage.setItem('studyflow_dark', isDark);
  themeToggle.querySelector('.theme-icon').textContent = isDark ? '☀' : '☽';
});

// ── Pomodoro Timer
let pomoSeconds  = 25 * 60;
let pomoInterval = null;
let pomoRunning  = false;
let pomoPhase    = 'focus';
const FOCUS_TIME = 25 * 60;
const BREAK_TIME = 5  * 60;

pomoToggle.addEventListener('click', (e) => {
  e.stopPropagation();
  pomoPanel.classList.toggle('open');
  pomoToggle.classList.toggle('active');
});

document.addEventListener('click', (e) => {
  if (!document.getElementById('pomodoroWidget').contains(e.target)) {
    pomoPanel.classList.remove('open');
    pomoToggle.classList.remove('active');
  }
});

function renderPomo() {
  const m = String(Math.floor(pomoSeconds / 60)).padStart(2, '0');
  const s = String(pomoSeconds % 60).padStart(2, '0');
  pomoDisplay.textContent = `${m}:${s}`;
}

pomoStart.addEventListener('click', () => {
  if (pomoRunning) {
    clearInterval(pomoInterval);
    pomoRunning = false;
    pomoStart.textContent = 'Resume';
  } else {
    pomoRunning = true;
    pomoStart.textContent = 'Pause';
    pomoInterval = setInterval(() => {
      pomoSeconds--;
      renderPomo();
      if (pomoSeconds <= 0) {
        clearInterval(pomoInterval);
        pomoRunning = false;
        pomoStart.textContent = 'Start';
        if (pomoPhase === 'focus') {
          pomoPhase   = 'break';
          pomoSeconds = BREAK_TIME;
          pomoLabel.textContent = '☕ Break Time!';
          showToast('🍅 Focus session done! Take a 5-min break.');
        } else {
          pomoPhase   = 'focus';
          pomoSeconds = FOCUS_TIME;
          pomoLabel.textContent = 'Focus Session';
          showToast('💪 Break over! Back to work.');
        }
        renderPomo();
      }
    }, 1000);
  }
});

pomoReset.addEventListener('click', () => {
  clearInterval(pomoInterval);
  pomoRunning  = false;
  pomoPhase    = 'focus';
  pomoSeconds  = FOCUS_TIME;
  pomoStart.textContent = 'Start';
  pomoLabel.textContent = 'Focus Session';
  renderPomo();
});

// ── Toast
let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

// ── Helpers
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function escHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function setMinDate() {
  const today = new Date().toISOString().split('T')[0];
  examDate.min = today;
}

// ── Event Listeners
addTaskBtn.addEventListener('click', addTask);
generateBtn.addEventListener('click', generatePlan);
taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
subjectInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });

// ── Start
init();