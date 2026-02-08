// ------- 扑克牌与摸牛逻辑（基本复用小程序版） -------
const SUITS = ['S', 'H', 'C', 'D']; // 黑桃、红桃、梅花、方块
const SUIT_LABEL = { S: '♠', H: '♥', C: '♣', D: '♦' };
const SUIT_PRIORITY = { S: 4, H: 3, C: 2, D: 1 }; // 比最大牌时用

const RANK_PRIORITY = {
  BJ: 16,
  SJ: 15,
  K: 14,
  Q: 13,
  J: 12,
  10: 11,
  9: 10,
  8: 9,
  7: 8,
  6: 7,
  5: 6,
  4: 5,
  3: 4,
  2: 3,
  A: 2
};

function getNiuValue(rankCode) {
  if (rankCode === 'BJ' || rankCode === 'SJ') return 10;
  if (rankCode === 'A') return 1;
  if (['J', 'Q', 'K'].includes(rankCode)) return 10;
  return Number(rankCode);
}

function createDeck() {
  const deck = [];
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  SUITS.forEach((suit) => {
    ranks.forEach((rank) => {
      const rankCode = rank;
      deck.push({
        rankCode,
        suit,
        label: `${SUIT_LABEL[suit]}${rank}`,
        niuValue: getNiuValue(rankCode),
        rankPriority: RANK_PRIORITY[rankCode],
        suitPriority: SUIT_PRIORITY[suit],
        isJoker: false
      });
    });
  });
  deck.push({
    rankCode: 'SJ',
    suit: null,
    label: '小王',
    niuValue: 10,
    rankPriority: RANK_PRIORITY.SJ,
    suitPriority: 0,
    isJoker: true
  });
  deck.push({
    rankCode: 'BJ',
    suit: null,
    label: '大王',
    niuValue: 10,
    rankPriority: RANK_PRIORITY.BJ,
    suitPriority: 0,
    isJoker: true
  });
  return deck;
}

function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function compareCardForMax(a, b) {
  if (a.rankPriority !== b.rankPriority) {
    return a.rankPriority > b.rankPriority ? 1 : -1;
  }
  if (a.isJoker || b.isJoker) return 0;
  if (a.suitPriority !== b.suitPriority) {
    return a.suitPriority > b.suitPriority ? 1 : -1;
  }
  return 0;
}

function calcNiu(hand) {
  let maxCard = hand[0];
  for (let i = 1; i < hand.length; i += 1) {
    if (compareCardForMax(hand[i], maxCard) === 1) maxCard = hand[i];
  }

  let bestScore = 0;
  let bestPoint = -1;

  for (let i = 0; i < 3; i += 1) {
    for (let j = i + 1; j < 4; j += 1) {
      for (let k = j + 1; k < 5; k += 1) {
        const idx = [i, j, k];
        let sum3 = 0;
        idx.forEach((id) => {
          sum3 += hand[id].niuValue;
        });
        if (sum3 % 10 === 0) {
          const remain = [];
          for (let t = 0; t < 5; t += 1) {
            if (!idx.includes(t)) remain.push(hand[t]);
          }
          const sum2 = remain[0].niuValue + remain[1].niuValue;
          const point = sum2 % 10;
          const score = point === 0 ? 10 : point;
          if (score > bestScore) {
            bestScore = score;
            bestPoint = point === 0 ? 0 : point;
          }
        }
      }
    }
  }

  let typeLabel = '没牛';
  if (bestScore === 10) typeLabel = '牛牛';
  else if (bestScore > 0) typeLabel = `牛 ${bestPoint}`;

  return { niuScore: bestScore, niuPoint: bestPoint, typeLabel, maxCard };
}

function calcAiBetByNiuScore(niuScore, aiChips) {
  let minRate = 0.05;
  let maxRate = 0.15;
  if (niuScore >= 9) {
    minRate = 0.3;
    maxRate = 0.6;
  } else if (niuScore >= 7) {
    minRate = 0.2;
    maxRate = 0.5;
  } else if (niuScore > 0) {
    minRate = 0.1;
    maxRate = 0.3;
  }
  const min = Math.max(10, Math.floor(aiChips * minRate));
  const max = Math.min(aiChips, Math.max(min, Math.floor(aiChips * maxRate)));
  if (min >= max) return min;
  return Math.floor(min + Math.random() * (max - min + 1));
}

function chooseRuleForAi(niuScore) {
  if (niuScore >= 7) return 'bigger';
  if (niuScore === 0) return 'smaller';
  return Math.random() < 0.5 ? 'bigger' : 'smaller';
}

// ------- 游戏状态 -------
const state = {
  playerChips: 10000,
  aiChips: 10000,
  playerBet: 0,
  aiBet: 0,
  totalPot: 0,
  phase: 'bet', // bet / chooseRule / dealing / result
  rule: 'bigger',
  canChooseRule: false,

  deck: [],
  deckIndex: 0,
  playerCards: [],
  aiCards: [],
  playerNiu: null,
  aiNiu: null
};

// ------- DOM 辅助 -------
const $ = (id) => document.getElementById(id);

const el = {
  playerChips: $('playerChips'),
  aiChips: $('aiChips'),
  phaseText: $('phaseText'),
  aiBet: $('aiBet'),
  betInput: $('betInput'),
  betBtn: $('betBtn'),
  allInBtn: $('allInBtn'),
  playerBet: $('playerBet'),
  totalPot: $('totalPot'),
  ruleText: $('ruleText'),
  ruleButtons: $('ruleButtons'),
  dealBtn: $('dealBtn'),
  playerCards: $('playerCards'),
  aiCards: $('aiCards'),
  playerNiu: $('playerNiu'),
  aiNiu: $('aiNiu'),
  playerMax: $('playerMax'),
  aiMax: $('aiMax'),
  resultBox: $('resultBox'),
  resultText: $('resultText'),
  detailText: $('detailText'),
  playerDelta: $('playerDelta'),
  aiDelta: $('aiDelta'),
  nextBtn: $('nextBtn')
};

function updatePhaseText() {
  let text = '下注中';
  if (state.phase === 'chooseRule') text = '选择规则';
  else if (state.phase === 'dealing') text = '发牌算牛';
  else if (state.phase === 'result') text = '已结算';
  el.phaseText.textContent = text;

  el.ruleText.textContent =
    state.rule === 'bigger'
      ? '比大（牛型越大越赢，平局再比最大牌）'
      : '比小（牛型越小越赢，平局再比最小牛型的最大牌）';
}

function renderBase() {
  el.playerChips.textContent = state.playerChips;
  el.aiChips.textContent = state.aiChips;
  el.aiBet.textContent = state.aiBet;
  el.playerBet.textContent = state.playerBet;
  el.totalPot.textContent = state.totalPot;
  updatePhaseText();

  el.betBtn.disabled = state.phase !== 'bet';
  el.dealBtn.disabled = !(state.phase === 'chooseRule' && state.totalPot > 0);

  el.ruleButtons.style.display = state.canChooseRule ? 'flex' : 'none';
}

function renderHandsAndResult(resultInfo) {
  const makeCardsHtml = (cards) =>
    cards.map((c) => `<span class="card-tag">${c.label}</span>`).join('');

  // 玩家手牌：从开局就可以看到
  el.playerCards.innerHTML = makeCardsHtml(state.playerCards);
  el.playerNiu.textContent = state.playerNiu?.typeLabel || '-';
  el.playerMax.textContent = state.playerNiu?.maxCard?.label || '-';

  // 电脑手牌：只在摊牌后展示
  if (resultInfo) {
    el.aiCards.innerHTML = makeCardsHtml(state.aiCards);
    el.aiNiu.textContent = state.aiNiu?.typeLabel || '-';
    el.aiMax.textContent = state.aiNiu?.maxCard?.label || '-';
  } else {
    el.aiCards.innerHTML = '';
    el.aiNiu.textContent = '-';
    el.aiMax.textContent = '-';
  }

  if (!resultInfo) {
    el.resultBox.classList.add('hidden');
    return;
  }
  el.resultBox.classList.remove('hidden');
  el.resultText.textContent = resultInfo.resultText;
  el.detailText.textContent = resultInfo.detailText || '';
  el.playerDelta.textContent = resultInfo.playerDelta;
  el.aiDelta.textContent = resultInfo.aiDelta;
}

// ------- 流程控制 -------
function resetRound() {
  // 洗牌，先为双方各发 5 张牌（此时只展示玩家自己的牌）
  state.deck = shuffle(createDeck());
  state.deckIndex = 0;
  state.playerCards = state.deck.slice(state.deckIndex, state.deckIndex + 5);
  state.deckIndex += 5;
  state.aiCards = state.deck.slice(state.deckIndex, state.deckIndex + 5);
  state.deckIndex += 5;

  state.aiNiu = null; // 摊牌前不计算/不下注
  state.playerBet = 0;
  state.aiBet = 0;
  state.totalPot = 0;
  state.rule = 'bigger';
  state.phase = 'bet';
  state.canChooseRule = false;
  state.playerNiu = null;

  renderBase();
  renderHandsAndResult(null);
  alert('已为双方发牌，你可以先看自己的牌，再决定本局下注。');
}

function onConfirmBet() {
  if (state.phase !== 'bet') return;
  const value = parseInt(el.betInput.value, 10) || 0;
  if (value <= 0) {
    alert('请输入大于 0 的筹码');
    return;
  }
  if (value > state.playerChips) {
    alert('筹码不足，不能超过你当前持有的筹码');
    return;
  }
  state.playerBet = value;

  // 玩家下注确定后，电脑根据自己牌力决定下注
  if (!state.aiNiu) {
    state.aiNiu = calcNiu(state.aiCards);
  }
  state.aiBet = calcAiBetByNiuScore(state.aiNiu.niuScore, state.aiChips);
  state.totalPot = state.playerBet + state.aiBet;
  el.betInput.value = '';

  // 决定规则权
  if (state.playerBet > state.aiBet) {
    state.phase = 'chooseRule';
    state.canChooseRule = true;
    alert('你下注更多，请选择本局比大还是比小（针对牛型）。');
  } else if (state.aiBet > state.playerBet) {
    state.rule = chooseRuleForAi(state.aiNiu.niuScore);
    state.phase = 'chooseRule';
    state.canChooseRule = false;
    alert(`电脑下注更多，并选择了${state.rule === 'bigger' ? '比大' : '比小'}。`);
  } else {
    state.rule = 'bigger';
    state.phase = 'chooseRule';
    state.canChooseRule = false;
    alert('双方下注相同，本局默认比大。');
  }

  renderBase();
}

function onChooseRule(rule) {
  if (!state.canChooseRule || state.phase !== 'chooseRule') return;
  state.rule = rule;
  state.canChooseRule = false;
  alert(`你选择了${rule === 'bigger' ? '比大' : '比小'}`);
  renderBase();
}

function onDeal() {
  if (!(state.phase === 'chooseRule' && state.totalPot > 0)) return;
  state.phase = 'dealing';
  renderBase();

  // 开局已为双方发好牌，这里只做摊牌 + 算牛
  state.playerNiu = calcNiu(state.playerCards);
  if (!state.aiNiu) state.aiNiu = calcNiu(state.aiCards);

  // 结算
  const { resultText, detailText, playerDelta, aiDelta } = settleResult();
  state.playerChips += playerDelta;
  state.aiChips += aiDelta;
  state.phase = 'result';

  renderBase();
  renderHandsAndResult({ resultText, detailText, playerDelta, aiDelta });
}

function settleResult() {
  const rule = state.rule;
  const { playerBet, aiBet } = state;
  const total = playerBet + aiBet;
  const playerScore = state.playerNiu.niuScore;
  const aiScore = state.aiNiu.niuScore;

  const compareForRule = (a, b) => {
    if (a === b) return 0;
    if (rule === 'bigger') return a > b ? 1 : -1;
    return a < b ? 1 : -1;
  };

  let cmp = compareForRule(playerScore, aiScore);
  let detailText = '';

  if (cmp === 0) {
    const rawCmp = compareCardForMax(state.playerNiu.maxCard, state.aiNiu.maxCard);
    if (rawCmp === 0) {
      return {
        resultText: '本局平局，牛型和最大牌完全相同，双方取回各自筹码。',
        detailText: '',
        playerDelta: 0,
        aiDelta: 0
      };
    } else {
      // rule === bigger -> 最大牌大者赢；rule === smaller -> 最大牌小者赢
      cmp = rule === 'bigger' ? rawCmp : -rawCmp;
      if (cmp === 1) {
        detailText = `牛型相同，对比最大牌：根据「${rule === 'bigger' ? '比大' : '比小'}」规则，你的 ${state.playerNiu.maxCard.label} 战胜了 电脑的 ${state.aiNiu.maxCard.label}。`;
      } else if (cmp === -1) {
        detailText = `牛型相同，对比最大牌：根据「${rule === 'bigger' ? '比大' : '比小'}」规则，电脑的 ${state.aiNiu.maxCard.label} 战胜了 你的 ${state.playerNiu.maxCard.label}。`;
      }
    }
  }

  let resultText = '';
  let playerDelta = 0;
  let aiDelta = 0;

  if (cmp === 1) {
    // 你赢：净赚对手的下注，自己下的只是拿回去
    resultText = `你获胜！根据规则 ${rule === 'bigger' ? '比大' : '比小'}，你赢得了奖池 ${total} 筹码（净赚 ${aiBet}）。`;
    playerDelta = aiBet;
    aiDelta = -aiBet;
  } else {
    // 你输：净亏自己下注的筹码
    resultText = `你输了。本局由电脑获胜，赢得奖池 ${total} 筹码（你损失 ${playerBet}）。`;
    playerDelta = -playerBet;
    aiDelta = playerBet;
  }

  return { resultText, detailText, playerDelta, aiDelta };
}

function onAllIn() {
  if (state.phase !== 'bet') return;
  if (state.playerChips <= 0) {
    alert('你已经没有筹码可以 All in 了');
    return;
  }
  el.betInput.value = String(state.playerChips);
  onConfirmBet();
}

// ------- 事件绑定 -------
function init() {
  el.betBtn.addEventListener('click', onConfirmBet);
  el.allInBtn.addEventListener('click', onAllIn);
  el.ruleButtons.addEventListener('click', (e) => {
    const rule = e.target.dataset.rule;
    if (!rule) return;
    onChooseRule(rule);
  });
  el.dealBtn.addEventListener('click', onDeal);
  el.nextBtn.addEventListener('click', resetRound);

  renderBase();
  resetRound();
}

window.addEventListener('DOMContentLoaded', init);


