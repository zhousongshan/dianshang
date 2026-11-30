/* 素材选择器、公共素材库与视频结果共用的分页组件。 */
(function (root) {
  'use strict';
  const pageSizes = [10, 20, 50];
  const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  function normalize(totalItems, page, pageSize) {
    totalItems = Math.max(0, Math.floor(Number(totalItems) || 0));
    pageSize = pageSizes.includes(Number(pageSize)) ? Number(pageSize) : 10;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    page = Math.min(totalPages, Math.max(1, Math.floor(Number(page) || 1)));
    return {totalItems, totalPages, page, pageSize};
  }
  function render({totalItems = 0, page = 1, pageSize = 10, label = '素材分页', sizeLabel = '每页显示素材数量', disabled = false} = {}) {
    const state = normalize(totalItems, page, pageSize);
    ({totalItems, page, pageSize} = state);
    const {totalPages} = state;
    const pages = totalPages <= 7
      ? Array.from({length: totalPages}, (_, index) => index + 1)
      : [...new Set([1, totalPages, page - 1, page, page + 1])].filter(value => value >= 1 && value <= totalPages).sort((a, b) => a - b);
    const buttons = pages.map((value, index) =>
      (index && value - pages[index - 1] > 1 ? '<span class="asset-page-ellipsis">…</span>' : '') +
      `<button class="asset-page-btn ${value === page ? 'active' : ''}" type="button" data-selector-page="${value}" aria-label="第 ${value} 页" ${value === page ? 'aria-current="page"' : ''} ${disabled ? 'disabled' : ''}>${value}</button>`
    ).join('');
    return `<nav class="asset-selector-pagination" aria-label="${escape(label)}">
      <div class="asset-page-buttons">
        <button class="asset-page-btn" type="button" data-selector-page="${page - 1}" aria-label="上一页" ${disabled || page === 1 ? 'disabled' : ''}>‹</button>
        ${buttons}
        <button class="asset-page-btn" type="button" data-selector-page="${page + 1}" aria-label="下一页" ${disabled || page === totalPages ? 'disabled' : ''}>›</button>
      </div>
      <label class="asset-selector-page-size-wrap"><span>每页显示</span><select data-selector-page-size aria-label="${escape(sizeLabel)}" ${disabled ? 'disabled' : ''}>
        ${pageSizes.map(value => `<option value="${value}" ${value === pageSize ? 'selected' : ''}>${value} 条/页</option>`).join('')}
      </select></label>
    </nav>`;
  }
  root.SharedPagination = Object.freeze({render, normalize});
})(typeof window === 'undefined' ? globalThis : window);
