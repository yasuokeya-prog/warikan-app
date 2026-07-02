const $ = (selector) => document.querySelector(selector);
const amountInput = $('#totalAmount');
const countInputs = {
  more: $('#moreCount'),
  normal: $('#normalCount'),
  less: $('#lessCount')
};
const weightInputs = { more: $('#moreWeight'), less: $('#lessWeight') };
const defaults = { amount: 12800, more: 1, normal: 2, less: 1, moreWeight: 1.2, lessWeight: 0.8 };
const weights = { more: 1.2, normal: 1, less: 0.8 };
const labels = { more: '多め', normal: 'ふつう', less: '少なめ' };
let lastResult = null;

function parseAmount() {
  return Number(amountInput.value.replace(/[^0-9]/g, '')) || 0;
}

function count(type) {
  const value = Math.floor(Number(countInputs[type].value));
  return Number.isFinite(value) ? Math.min(99, Math.max(0, value)) : 0;
}

function weight(type) {
  const value = Number(weightInputs[type].value);
  return Number.isFinite(value) ? Math.min(3, Math.max(0.1, Math.round(value * 10) / 10)) : defaults[`${type}Weight`];
}

function updateWeights() {
  weights.more = weight('more');
  weights.less = weight('less');
  $('#moreWeightLabel').textContent = `${weights.more.toFixed(1)}倍`;
  $('#lessWeightLabel').textContent = `${weights.less.toFixed(1)}倍`;
}

function currentState() {
  return {
    amount: parseAmount(), more: count('more'), normal: count('normal'), less: count('less'),
    moreWeight: weight('more'), lessWeight: weight('less')
  };
}

function save() {
  localStorage.setItem('warikan-count-state', JSON.stringify(currentState()));
}

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem('warikan-count-state')) };
  } catch {
    return defaults;
  }
}

function updatePeopleTotal() {
  const people = count('more') + count('normal') + count('less');
  $('#peopleCount').textContent = people;
  return people;
}

function formatAmountInput() {
  const value = parseAmount();
  amountInput.value = value ? value.toLocaleString('ja-JP') : '';
}

function showError(message = '') {
  $('#errorMessage').textContent = message;
}

function showEmpty() {
  $('#resultContent').innerHTML = '<div class="empty-result"><div class="empty-icon">÷</div><p>金額と人数を入力して<br>計算ボタンを押してください</p></div>';
}

function calculate() {
  updateWeights();
  const state = currentState();
  const people = state.more + state.normal + state.less;
  if (!state.amount) return showError('合計金額を入力してください');
  if (!people) return showError('いずれかの人数を1人以上にしてください');

  showError();
  const weightedPeople = state.more * weights.more + state.normal * weights.normal + state.less * weights.less;
  const base = state.amount / weightedPeople;
  const perPerson = {
    more: state.more ? Math.round(base * weights.more / 100) * 100 : 0,
    normal: state.normal ? Math.round(base * weights.normal / 100) * 100 : 0,
    less: state.less ? Math.round(base * weights.less / 100) * 100 : 0
  };
  lastResult = { state, perPerson, people };
  updateResultTotals();
  renderResult();
  save();
}

function updateResultTotals() {
  const { state, perPerson } = lastResult;
  lastResult.collected = perPerson.more * state.more + perPerson.normal * state.normal + perPerson.less * state.less;
  lastResult.difference = lastResult.collected - state.amount;
}

function adjustmentInfo(difference) {
  if (difference > 0) return { label: '持ち越し額', amount: difference, className: 'is-surplus' };
  if (difference < 0) return { label: '幹事負担額', amount: Math.abs(difference), className: 'is-shortage' };
  return { label: '幹事負担額', amount: 0, className: 'is-exact' };
}

function renderResult() {
  const { state, perPerson, collected, difference, people } = lastResult;
  const rows = ['more', 'normal', 'less'].map(type => `
    <div class="result-row category-${type}">
      <div class="result-name"><strong>${labels[type]}</strong><span>${weights[type].toFixed(1)}倍</span></div>
      <label class="result-price" for="result-${type}">
        <span class="editable-yen">¥</span><input id="result-${type}" class="result-amount" data-type="${type}" type="number" inputmode="numeric" min="0" step="100" value="${perPerson[type]}" ${state[type] ? '' : 'disabled'}>
        <span>× ${state[type]}人</span>
      </label>
    </div>`).join('');
  const adjustment = adjustmentInfo(difference);
  const differenceClass = difference === 0 ? 'is-exact' : difference > 0 ? 'is-surplus' : 'is-shortage';

  $('#resultContent').innerHTML = `
    <div class="summary-card"><p>お会計合計</p><strong>¥${state.amount.toLocaleString('ja-JP')}</strong><small>／ ${people}人</small></div>
    <p class="adjustment-hint">金額をタップして最終調整できます</p>
    <div class="result-list">${rows}</div>
    <div class="collection-summary">
      <div><span>回収合計</span><strong id="collectedAmount">¥${collected.toLocaleString('ja-JP')}</strong></div>
      <div id="differenceRow" class="${differenceClass}"><span>余りまたは不足</span><strong id="differenceAmount">${difference >= 0 ? '+' : '−'}¥${Math.abs(difference).toLocaleString('ja-JP')}</strong></div>
      <div id="adjustmentRow" class="${adjustment.className}"><span id="adjustmentLabel">${adjustment.label}</span><strong id="adjustmentAmount">¥${adjustment.amount.toLocaleString('ja-JP')}</strong></div>
    </div>`;
}

function applyManualAdjustment(input) {
  if (!lastResult) return;
  const type = input.dataset.type;
  const value = Math.max(0, Math.floor(Number(input.value) || 0));
  lastResult.perPerson[type] = value;
  updateResultTotals();
  const { collected, difference } = lastResult;
  const adjustment = adjustmentInfo(difference);
  $('#collectedAmount').textContent = `¥${collected.toLocaleString('ja-JP')}`;
  $('#differenceAmount').textContent = `${difference >= 0 ? '+' : '−'}¥${Math.abs(difference).toLocaleString('ja-JP')}`;
  $('#differenceRow').className = difference === 0 ? 'is-exact' : difference > 0 ? 'is-surplus' : 'is-shortage';
  $('#adjustmentLabel').textContent = adjustment.label;
  $('#adjustmentAmount').textContent = `¥${adjustment.amount.toLocaleString('ja-JP')}`;
  $('#adjustmentRow').className = adjustment.className;
}

$('#resultContent').addEventListener('input', event => {
  if (event.target.matches('.result-amount')) applyManualAdjustment(event.target);
});
Object.values(weightInputs).forEach(input => {
  input.addEventListener('input', () => { updateWeights(); save(); calculate(); });
  input.addEventListener('blur', () => {
    const type = input.id.replace('Weight', '');
    input.value = weight(type).toFixed(1);
    updateWeights();
  });
  input.addEventListener('keydown', event => { if (event.key === 'Enter') calculate(); });
});

Object.values(countInputs).forEach(input => {
  input.addEventListener('input', () => { updatePeopleTotal(); save(); });
  input.addEventListener('blur', () => { input.value = count(input.id.replace('Count', '')); updatePeopleTotal(); });
  input.addEventListener('keydown', event => { if (event.key === 'Enter') calculate(); });
});

amountInput.addEventListener('focus', () => { amountInput.value = parseAmount() || ''; });
amountInput.addEventListener('blur', () => { formatAmountInput(); save(); });
amountInput.addEventListener('keydown', event => { if (event.key === 'Enter') calculate(); });
$('#clearAmount').addEventListener('click', () => { amountInput.value = ''; amountInput.focus(); });
$('#calculateButton').addEventListener('click', calculate);
$('#resetButton').addEventListener('click', () => {
  amountInput.value = defaults.amount.toLocaleString('ja-JP');
  Object.keys(countInputs).forEach(type => { countInputs[type].value = defaults[type]; });
  weightInputs.more.value = defaults.moreWeight.toFixed(1);
  weightInputs.less.value = defaults.lessWeight.toFixed(1);
  updateWeights();
  localStorage.removeItem('warikan-count-state');
  lastResult = null;
  updatePeopleTotal();
  showError();
  showEmpty();
});
$('#copyButton').addEventListener('click', async () => {
  if (!lastResult) return showError('先に計算してください');
  const { state, perPerson, collected, difference } = lastResult;
  const adjustment = adjustmentInfo(difference);
  const text = [
    '【割り勘のお知らせ】',
    `多め：${perPerson.more.toLocaleString('ja-JP')}円 × ${state.more}人`,
    `ふつう：${perPerson.normal.toLocaleString('ja-JP')}円 × ${state.normal}人`,
    `少なめ：${perPerson.less.toLocaleString('ja-JP')}円 × ${state.less}人`,
    `回収合計：${collected.toLocaleString('ja-JP')}円`,
    `余りまたは不足：${difference.toLocaleString('ja-JP')}円`,
    `${adjustment.label}：${adjustment.amount.toLocaleString('ja-JP')}円`
  ].join('\n');
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    document.body.append(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
  }
  const toast = $('#toast');
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 1800);
});
const saved = load();
amountInput.value = saved.amount ? saved.amount.toLocaleString('ja-JP') : '';
Object.keys(countInputs).forEach(type => { countInputs[type].value = saved[type]; });
weightInputs.more.value = saved.moreWeight;
weightInputs.less.value = saved.lessWeight;
updateWeights();
updatePeopleTotal();
showEmpty();
