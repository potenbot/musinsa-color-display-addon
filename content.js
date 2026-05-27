/**
 * 무신사 컬러 옵션 툴팁 확장프로그램
 * - 컬러 옵션 아이템에 마우스오버 시 컬러명(또는 상품명)을 툴팁으로 표시
 * - 현재 상품명과 비교해 다른 부분(컬러)만 추출
 */

const cache = new Map(); // item-id → 정제된 상품명 캐시
let tooltip = null;
let hideTimer = null;

// ─── HTML 엔티티 디코드 ──────────────────────────────────────────────────────
function decodeHtmlEntities(str) {
  const el = document.createElement('textarea');
  el.innerHTML = str;
  return el.value;
}

// ─── 현재 페이지 상품명 추출 ─────────────────────────────────────────────────
function getCurrentPageName() {
  // 현재 페이지 DOM에서 직접 상품명을 읽음 (가장 정확)
  const goodsNameEl = document.querySelector('[class*="GoodsName"]');
  if (goodsNameEl) return goodsNameEl.textContent.trim();

  // fallback: og:title 메타태그
  const ogMeta = document.querySelector('meta[property="og:title"]');
  if (ogMeta) return cleanRawTitle(ogMeta.getAttribute('content') || '');

  return '';
}

// ─── 원시 타이틀 → 순수 상품명 정제 ────────────────────────────────────────
// "무신사 스탠다드(MUSINSA STANDARD) [쿨탠다드] 리얼... [그레이] - 사이즈 & 후기 | 무신사"
// → "[쿨탠다드] 리얼 와이드 히든 밴딩 슬랙스 [그레이]"
function cleanRawTitle(raw) {
  let s = decodeHtmlEntities(raw).trim();

  // 1. " | 무신사" 이후 제거 (파이프 기준 뒷부분 전체)
  s = s.split('|')[0].trim();

  // 2. " - 사이즈 …" 같은 잡동사니 제거 (마지막 " - " 기준)
  const dashIdx = s.lastIndexOf(' - ');
  if (dashIdx !== -1) {
    s = s.substring(0, dashIdx).trim();
  }

  // 3. 앞쪽 브랜드명 제거:
  //    "무신사 스탠다드(MUSINSA STANDARD) [..." → "[..." 부터 시작
  //    첫 [ 또는 【 가 나오기 전의 브랜드 덩어리를 제거
  const bracketIdx = s.indexOf('[');
  if (bracketIdx > 0) {
    // 앞부분이 브랜드명처럼 생겼는지 확인 (한글/영문/공백/괄호로만 구성)
    const prefix = s.substring(0, bracketIdx).trim();
    if (/^[가-힣a-zA-Z0-9\s()（）]+$/.test(prefix)) {
      s = s.substring(bracketIdx).trim();
    }
  }

  return s.trim();
}

// ─── 두 상품명에서 컬러 부분만 추출 ─────────────────────────────────────────
// 무신사 상품명 구조: "[태그들] 본문 [컬러]"
// 원본과 비교해서 다른 [] 토큰을 컬러로 판단
function extractColor(baseName, targetName) {
  if (!baseName || !targetName) return null;
  if (baseName === targetName) return null; // 현재 상품과 동일

  const getBrackets = str => {
    const matches = [];
    let m;
    const re = /\[([^\]]+)\]/g;
    while ((m = re.exec(str)) !== null) matches.push(m[1]);
    return matches;
  };

  const baseTokens = getBrackets(baseName);
  const targetTokens = getBrackets(targetName);

  // base에 없고 target에 있는 토큰 → 컬러
  const newTokens = targetTokens.filter(t => !baseTokens.includes(t));
  if (newTokens.length > 0) return newTokens.join(' / ');

  // 마지막 [] 토큰이 서로 다른 경우 → 그게 컬러
  if (targetTokens.length > 0 && baseTokens.length > 0) {
    const bLast = baseTokens[baseTokens.length - 1];
    const tLast = targetTokens[targetTokens.length - 1];
    if (bLast !== tLast) return tLast;
  }

  return null; // 비교 불가 → null (전체 상품명 표시 fallback)
}

// ─── 툴팁 DOM 생성 ───────────────────────────────────────────────────────────
function createTooltip() {
  const el = document.createElement('div');
  el.id = 'musinsa-color-tooltip';
  el.setAttribute('role', 'tooltip');
  document.body.appendChild(el);
  return el;
}

function getTooltip() {
  if (!tooltip || !document.body.contains(tooltip)) {
    tooltip = createTooltip();
  }
  return tooltip;
}

// ─── 툴팁 표시 / 숨김 ────────────────────────────────────────────────────────
function showTooltip(text, anchorEl) {
  clearTimeout(hideTimer);
  const tip = getTooltip();
  tip.textContent = text;
  tip.classList.add('visible');
  positionTooltip(tip, anchorEl);
}

function hideTooltip() {
  hideTimer = setTimeout(() => {
    const tip = getTooltip();
    tip.classList.remove('visible');
  }, 120);
}

function positionTooltip(tip, anchorEl) {
  const rect = anchorEl.getBoundingClientRect();
  const scrollY = window.scrollY;
  const scrollX = window.scrollX;

  requestAnimationFrame(() => {
    const tipRect = tip.getBoundingClientRect();
    let top = rect.bottom + scrollY + 6;
    let left = rect.left + scrollX + rect.width / 2 - tipRect.width / 2;

    const viewportW = document.documentElement.clientWidth;
    if (left + tipRect.width > viewportW + scrollX - 8) {
      left = viewportW + scrollX - tipRect.width - 8;
    }
    if (left < scrollX + 8) left = scrollX + 8;

    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
  });
}

// ─── 상품명 가져오기 (캐시 + fetch, 정제 포함) ──────────────────────────────
async function getProductName(itemId, href) {
  if (cache.has(itemId)) return cache.get(itemId);

  try {
    const url = href || `https://www.musinsa.com/products/${itemId}`;
    const res = await fetch(url, { credentials: 'omit' });
    const html = await res.text();

    let raw = null;

    // 방법 1: og:title 메타 태그
    const ogMatch = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i)
                 || html.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:title"/i);
    if (ogMatch) raw = ogMatch[1];

    // 방법 2: <title> 태그
    if (!raw) {
      const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
      if (titleMatch) raw = titleMatch[1];
    }

    if (!raw) {
      cache.set(itemId, null);
      return null;
    }

    const cleaned = cleanRawTitle(raw);
    cache.set(itemId, cleaned || null);
    return cleaned || null;

  } catch (e) {
    console.warn('[무신사 툴팁] 상품명 로딩 실패:', itemId, e);
    return null;
  }
}

// ─── 컬러 아이템 감지 및 이벤트 바인딩 ──────────────────────────────────────
function bindColorItems(container) {
  const anchors = container.querySelectorAll('a[data-item-id]');

  anchors.forEach(anchor => {
    if (anchor.dataset.musinsaTooltipBound) return;
    anchor.dataset.musinsaTooltipBound = '1';

    const itemId = anchor.dataset.itemId;
    const href = anchor.href;

    // 백그라운드 캐시 워밍
    getProductName(itemId, href).catch(() => {});

    const handleEnter = async () => {
      showTooltip('…', anchor);

      const name = await getProductName(itemId, href);
      if (!name) { hideTooltip(); return; }

      // 현재 페이지 상품명과 비교해서 컬러만 추출
      const baseName = getCurrentPageName();
      const color = extractColor(baseName, name);

      // 컬러만 추출 성공 → 컬러 표시
      // 실패(비교 불가) → 전체 정제된 상품명 표시
      showTooltip(color || name, anchor);
    };

    anchor.addEventListener('mouseenter', handleEnter);
    anchor.addEventListener('mouseleave', () => hideTooltip());
    anchor.addEventListener('focus', handleEnter);
    anchor.addEventListener('blur', () => hideTooltip());
  });
}

// ─── MutationObserver: SPA 페이지 변화 대응 ──────────────────────────────────
const observer = new MutationObserver(mutations => {
  for (const mut of mutations) {
    for (const node of mut.addedNodes) {
      if (node.nodeType !== 1) continue;
      if (node.querySelector?.('a[data-item-id]')) bindColorItems(node);
      if (node.matches?.('a[data-item-id]')) bindColorItems(node.parentElement || document.body);
    }
  }
});

// ─── 초기화 ──────────────────────────────────────────────────────────────────
function init() {
  bindColorItems(document.body);
  observer.observe(document.body, { childList: true, subtree: true });
  console.log('[무신사 툴팁] 초기화 완료');
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
