(() => {
  "use strict";

  const IMG_PRICE = 0.12;

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtMoney(v, digits = 0) {
    const n = Number(v) || 0;
    if (n === 0) return "¥0";
    return "¥" + n.toLocaleString("zh-CN", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits
    });
  }

  function fmtWan(v) {
    const n = Number(v) || 0;
    if (n === 0) return "¥0";
    if (Math.abs(n) >= 10000) return "¥" + (n / 10000).toFixed(1) + "万";
    return "¥" + Math.round(n).toLocaleString("zh-CN");
  }

  function fmtNum(v) {
    return (Number(v) || 0).toLocaleString("zh-CN");
  }

  function fmtMult(v) {
    if (v == null || !isFinite(v)) return "-";
    return v.toFixed(1) + "x";
  }

  function dotTone(tag) {
    if (tag === "核心标杆") return "tone-brand";
    if (tag === "高杠杆黑马") return "tone-good";
    if (tag === "老爆款长尾") return "tone-warn";
    if (tag === "高耗低产排查" || tag === "疑似归因漏标") return "tone-risk";
    return "tone-muted";
  }

  function effClass(v, goodThreshold, riskThreshold) {
    if (v == null || !isFinite(v)) return "eff-muted";
    if (v >= goodThreshold) return "eff-num-good";
    if (v < riskThreshold) return "eff-num-risk";
    return "";
  }

  function triggerDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function buildDailyTrendSvgMarkup(daily) {
    if (!daily || !daily.length) return "";
    const W = 640, H = 200;
    const pad = { l: 48, r: 36, t: 16, b: 28 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const enriched = daily.map(d => ({ ...d, totCost: (d.vidCost || 0) + (d.imgCount || 0) * IMG_PRICE }));
    const maxCost = Math.max(...enriched.map(d => d.totCost), 100) * 1.15;
    const maxUsers = Math.max(...enriched.map(d => d.activeUsers || 0), 10) * 1.25;
    const step = pw / enriched.length;
    const barW = Math.max(5, Math.min(16, step * 0.56));

    let out = "";
    [0, 0.5, 1].forEach(f => {
      const y = pad.t + ph - f * ph;
      out += `<line x1="${pad.l}" y1="${y}" x2="${pad.l + pw}" y2="${y}" stroke="#f2f4f7" stroke-width="1"/>`;
      out += `<text x="${pad.l - 8}" y="${y + 3.5}" text-anchor="end" fill="#98a2b3" font-size="10.5">¥${Math.round(maxCost * f)}</text>`;
      out += `<text x="${pad.l + pw + 8}" y="${y + 3.5}" text-anchor="start" fill="#98a2b3" font-size="10.5">${Math.round(maxUsers * f)}人</text>`;
    });

    const pts = [];
    enriched.forEach((d, i) => {
      const cx = pad.l + i * step + step / 2;
      const bh = (d.totCost / maxCost) * ph;
      const by = pad.t + ph - bh;
      out += `<rect x="${cx - barW / 2}" y="${by}" width="${barW}" height="${Math.max(1, bh)}" rx="2.5" fill="#e0e7ff"><title>${d.day}: 花费 ¥${d.totCost.toFixed(1)}, 活跃 ${d.activeUsers}人</title></rect>`;
      const ly = pad.t + ph - ((d.activeUsers || 0) / maxUsers) * ph;
      pts.push(`${cx.toFixed(1)},${ly.toFixed(1)}`);
      const every = enriched.length > 18 ? 4 : (enriched.length > 10 ? 2 : 1);
      if (i % every === 0 || i === enriched.length - 1) {
        out += `<text x="${cx}" y="${H - 8}" text-anchor="middle" fill="#98a2b3" font-size="10">${esc(d.day.slice(5))}</text>`;
      }
    });
    out += `<polyline fill="none" stroke="#4f46e5" stroke-width="2" points="${pts.join(" ")}"/>`;
    return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:200px;display:block;">${out}</svg>`;
  }

  function buildStandaloneHtml(ctx) {
    const {
      isFull, title, rangeLabel, deptLabel, scopeLabel,
      totals, alerts, depts, rows, silentList, daily, featureBreakdown
    } = ctx;

    const listToShow = isFull
      ? [...rows].sort((a, b) => b.totSales - a.totSales)
      : [...rows].sort((a, b) => b.totSales - a.totSales).slice(0, 20);

    const headcount = totals.activeUsers + silentList.length;
    const activeRate = headcount > 0 ? (totals.activeUsers / headcount * 100).toFixed(1) : "0.0";
    const generatedAt = new Date().toLocaleString("zh-CN", { hour12: false });

    const deptHtml = depts.map(d => `
      <tr>
        <td class="left"><strong>${esc(d.dept)}</strong></td>
        <td>${d.activeRate.toFixed(0)}%<span class="sub">${d.active}/${d.headcount}人</span></td>
        <td>${fmtMoney(d.aiTotCost)}</td>
        <td><strong>${fmtWan(d.totSales)}</strong></td>
        <td class="${effClass(d.totEff, 40, 15)}">${d.totEff != null ? fmtMult(d.totEff) : (d.totSales > 0 ? `<span class="eff-muted">老素材在投</span>` : `<span class="eff-muted">-</span>`)}</td>
        <td class="${effClass(d.imgEff, 100, 20)}">${d.imgEff != null ? fmtMult(d.imgEff) : (d.imgSales > 0 ? `<span class="eff-muted">老图在投</span>` : `<span class="eff-muted">-</span>`)}</td>
        <td class="${effClass(d.vidEff, 40, 15)}">${d.vidEff != null ? fmtMult(d.vidEff) : (d.vidSales > 0 ? `<span class="eff-muted">老片在投</span>` : `<span class="eff-muted">-</span>`)}</td>
        <td><strong>${d.allInRoi ? d.allInRoi.toFixed(2) : "-"}</strong></td>
      </tr>
    `).join("");

    const personHtml = listToShow.map(r => `
      <tr data-search="${esc((r.name + " " + r.alias + " " + r.deptShort + " " + r.tag).toLowerCase())}">
        <td class="left"><strong>${esc(r.name)}${r.alias ? ` (${esc(r.alias)})` : ""}</strong><span class="sub">${esc(r.deptShort)}</span></td>
        <td class="left"><span class="st"><i class="dot ${dotTone(r.tag)}"></i>${esc(r.tag)}</span></td>
        <td>${fmtMoney(r.aiTotCost, 1)}<span class="sub">视${fmtMoney(r.vidCost)} · 图${r.imgCount}张</span></td>
        <td><strong>${fmtMoney(r.totSales)}</strong><span class="sub">广${fmtWan(r.totSpend)}</span></td>
        <td class="${effClass(r.totEff, 40, 15)}">${fmtMult(r.totEff)}</td>
        <td class="${effClass(r.imgEff, 100, 20)}">${fmtMult(r.imgEff)}</td>
        <td class="${effClass(r.vidEff, 40, 15)}">${fmtMult(r.vidEff)}</td>
        <td>${r.adRoi ? r.adRoi.toFixed(2) : "-"}</td>
        <td><strong>${r.allInRoi ? r.allInRoi.toFixed(2) : "-"}</strong></td>
      </tr>
    `).join("");

    const fb = featureBreakdown || [];
    const maxFb = Math.max(...fb.map(x => x.count), 1);
    const fbHtml = fb.map((x, i) => {
      const pct = x.count > 0 ? Math.max(3, Math.round(x.count / maxFb * 100)) : 0;
      const op = [1, 0.78, 0.62, 0.45, 0.25][i] || 0.4;
      return `<div style="margin-bottom:12px;"><div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;"><span>${esc(x.name)}</span><strong>${fmtNum(x.count)} ${esc(x.unit)}</strong></div><div style="height:6px;background:#f2f4f7;border-radius:999px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:#4f46e5;opacity:${op};border-radius:999px;"></div></div></div>`;
    }).join("");

    const monitorSectionHtml = isFull ? `
      <section class="two-col">
        <div class="card" style="margin-bottom:0;">
          <div class="head"><div><h2>每日 AI 花费与活跃趋势</h2><p class="sub-h">柱体为当日 AI 总花费（含图 ¥0.12/张），折线为当日活跃人数</p></div></div>
          ${buildDailyTrendSvgMarkup(daily)}
        </div>
        <div class="card" style="margin-bottom:0;">
          <div class="head"><div><h2>核心功能调用分布</h2><p class="sub-h">近 30 天各生产工具使用量</p></div></div>
          ${fbHtml}
        </div>
      </section>

      <section class="card">
        <div class="head">
          <div>
            <h2>人员使用监控与异常预警清单</h2>
            <p class="sub-h">活跃 ${totals.activeUsers} 人 · 沉默未用 ${silentList.length} 人 · 单日突增 ${alerts.spikes} 人 · 疑似漏标 ${alerts.unattr} 人 · 高耗低产 ${alerts.lowEff} 人</p>
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th class="left">姓名 / 部门</th>
              <th class="left">异常项</th>
              <th>活跃天数</th>
              <th>AI 总花费</th>
              <th>单日峰值</th>
              <th>纯 AI 成交</th>
            </tr>
          </thead>
          <tbody>
            ${rows.filter(r => r.alerts.length > 0).sort((a, b) => b.aiTotCost - a.aiTotCost).map(r => `
              <tr>
                <td class="left"><strong>${esc(r.name)}</strong><span class="sub">${esc(r.deptShort)}</span></td>
                <td class="left"><span class="st"><i class="dot ${r.tag === "疑似归因漏标" ? "tone-warn" : "tone-risk"}"></i>${esc(r.alerts.join(" / "))}</span></td>
                <td>${r.activeDays} 天</td>
                <td>${fmtMoney(r.aiTotCost, 1)}</td>
                <td>${fmtMoney(r.maxDayVidCost, 1)}</td>
                <td>${fmtMoney(r.totSales)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </section>
    ` : "";

    return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;background:#f7f8fa;color:#101828;line-height:1.5;font-variant-numeric:tabular-nums}
  .wrap{max-width:1240px;margin:0 auto;padding:32px 24px 64px}
  .top{display:flex;justify-content:space-between;align-items:flex-end;flex-wrap:wrap;gap:12px;padding-bottom:20px;border-bottom:1px solid #eaecf0;margin-bottom:24px}
  .top h1{margin:0;font-size:24px;letter-spacing:-.02em}
  .meta{font-size:12.5px;color:#667085;margin-top:6px}
  .kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:20px}
  .two-col{display:grid;grid-template-columns:1.5fr 1fr;gap:20px;margin-bottom:20px}
  @media(max-width:1080px){.kpis{grid-template-columns:repeat(2,1fr)}.two-col{grid-template-columns:1fr}}
  .kpi{background:#fff;border:1px solid #eaecf0;border-radius:12px;padding:16px 18px}
  .kpi.hl{border-color:#d9ddff}
  .kpi .lb{display:flex;justify-content:space-between;font-size:12.5px;color:#475467;font-weight:500}
  .kpi .lb i{font-style:normal;font-size:11px;color:#98a2b3}
  .kpi .val{font-size:26px;font-weight:700;letter-spacing:-.02em;margin:8px 0 6px}
  .kpi .val.accent{color:#4f46e5}
  .kpi .ft{font-size:11.5px;color:#667085}
  .card{background:#fff;border:1px solid #eaecf0;border-radius:12px;padding:20px 22px;margin-bottom:20px}
  .head{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:16px}
  .card h2{margin:0;font-size:15px;font-weight:600}
  .sub-h{margin:3px 0 0;font-size:12px;color:#667085}
  .search{height:34px;border:1px solid #d0d5dd;border-radius:8px;padding:0 10px;font-size:13px;width:210px}
  table{width:100%;border-collapse:collapse;font-size:13px}
  th{background:#f9fafb;color:#667085;font-weight:500;font-size:12px;padding:10px 8px;border-bottom:1px solid #eaecf0;text-align:right;white-space:nowrap}
  td{padding:11px 8px;border-bottom:1px solid #f2f4f7;text-align:right;white-space:nowrap}
  tr:last-child td{border-bottom:none}
  th.left,td.left{text-align:left}
  .sub{display:block;font-size:11.5px;color:#667085;font-weight:400;margin-top:2px}
  .eff-num-good{color:#067647;font-weight:600}.eff-num-risk{color:#b42318;font-weight:600}.eff-muted{color:#98a2b3}
  .st{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:#344054}
  .dot{width:6px;height:6px;border-radius:50%;display:inline-block}
  .dot.tone-brand{background:#4f46e5}.dot.tone-good{background:#12b76a}.dot.tone-warn{background:#f79009}.dot.tone-risk{background:#f04438}.dot.tone-muted{background:#98a2b3}
  .foot{text-align:center;font-size:12px;color:#98a2b3;margin-top:24px}
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div>
      <h1>${esc(title)}</h1>
      <div class="meta">${esc(rangeLabel)} · ${esc(deptLabel)} · ${esc(scopeLabel)} · 图片按 ¥0.12/张核算（二期将接入素材 ID 绑定）</div>
    </div>
    <div class="meta">导出时间：${esc(generatedAt)}</div>
  </header>

  <section class="kpis">
    <div class="kpi hl">
      <div class="lb"><span>图片效率</span><i>成交 / 消耗</i></div>
      <div class="val accent">${totals.imgEff != null ? totals.imgEff.toFixed(1) + " 倍" : "-"}</div>
      <div class="ft">图费 ${fmtMoney(totals.imgCost)} → ${fmtWan(totals.imgSales)} · ROI ${totals.imgRoi ? totals.imgRoi.toFixed(2) : "-"}</div>
    </div>
    <div class="kpi hl">
      <div class="lb"><span>视频效率</span><i>成交 / 消耗</i></div>
      <div class="val accent">${totals.vidEff != null ? totals.vidEff.toFixed(1) + " 倍" : "-"}</div>
      <div class="ft">视频费 ${fmtWan(totals.vidCost)} → ${fmtWan(totals.vidSales)} · ROI ${totals.vidRoi ? totals.vidRoi.toFixed(2) : "-"}</div>
    </div>
    <div class="kpi hl">
      <div class="lb"><span>AI 成本 ROI</span><i>成交 / AI费</i></div>
      <div class="val accent">${totals.totEff != null ? totals.totEff.toFixed(1) + " 倍" : "-"}</div>
      <div class="ft">AI总费 ${fmtWan(totals.aiTotCost)} → 成交 ${fmtWan(totals.totSales)}</div>
    </div>
    <div class="kpi">
      <div class="lb"><span>纯 AI 总成交额</span><i>全成本 ROI ${totals.allInRoi ? totals.allInRoi.toFixed(2) : "-"}</i></div>
      <div class="val">${fmtWan(totals.totSales)}</div>
      <div class="ft">广告 ${fmtWan(totals.totSpend)} · 投放 ROI ${totals.adRoi ? totals.adRoi.toFixed(2) : "-"}</div>
    </div>
    <div class="kpi">
      <div class="lb"><span>团队活跃覆盖</span><i>近 30 天</i></div>
      <div class="val">${activeRate}%</div>
      <div class="ft">活跃 ${totals.activeUsers} / ${headcount} 人 · 异常 ${alerts.total} 项</div>
    </div>
  </section>

  <section class="card">
    <div class="head">
      <div>
        <h2>部门效能对比</h2>
        <p class="sub-h">横向对比各业务部门图片效率、视频效率与全成本 ROI</p>
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th class="left">业务部门</th>
          <th>活跃覆盖</th>
          <th>AI 总花费</th>
          <th>纯 AI 成交</th>
          <th>AI 成本 ROI</th>
          <th>图片效率</th>
          <th>视频效率</th>
          <th>全成本 ROI</th>
        </tr>
      </thead>
      <tbody>${deptHtml}</tbody>
    </table>
  </section>

  <section class="card">
    <div class="head">
      <div>
        <h2>${isFull ? `人员产投明细（全量 ${listToShow.length} 人）` : `核心人员产投榜（TOP ${listToShow.length}）`}</h2>
      </div>
      <input class="search" type="search" id="q" placeholder="搜索姓名或部门..." />
    </div>
    <table>
      <thead>
        <tr>
          <th class="left">姓名 / 部门</th>
          <th class="left">分层</th>
          <th>AI 总花费</th>
          <th>纯 AI 成交</th>
          <th>AI 成本 ROI</th>
          <th>图片效率</th>
          <th>视频效率</th>
          <th>投放 ROI</th>
          <th>全成本 ROI</th>
        </tr>
      </thead>
      <tbody id="tb">${personHtml}</tbody>
    </table>
  </section>

  ${monitorSectionHtml}

  <footer class="foot">由超韧 AI 后台「系统设置 · 效能监控」导出</footer>
</div>
<script>
  const q = document.getElementById("q");
  if (q) {
    q.addEventListener("input", () => {
      const kw = q.value.trim().toLowerCase();
      document.querySelectorAll("#tb tr").forEach(tr => {
        const t = tr.getAttribute("data-search") || "";
        tr.style.display = !kw || t.includes(kw) ? "" : "none";
      });
    });
  }
</script>
</body>
</html>`;
  }

  function exportRankCsv(filtered, deptLabel) {
    const header = ["姓名", "缩写", "部门", "分层", "AI总花费(元)", "视频费(元)", "生图张数", "纯AI成交(元)", "广告消耗(元)", "AI成本ROI(倍)", "图片效率(倍)", "视频效率(倍)", "投放ROI", "全成本ROI"];
    const lines = [header.join(",")];
    filtered.forEach(r => {
      lines.push([
        r.name, r.alias, r.deptShort, r.tag,
        r.aiTotCost.toFixed(2), r.vidCost.toFixed(2), r.imgCount,
        r.totSales.toFixed(2), r.totSpend.toFixed(2),
        r.totEff != null ? r.totEff.toFixed(2) : "",
        r.imgEff != null ? r.imgEff.toFixed(2) : "",
        r.vidEff != null ? r.vidEff.toFixed(2) : "",
        r.adRoi != null ? r.adRoi.toFixed(2) : "",
        r.allInRoi != null ? r.allInRoi.toFixed(2) : ""
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
    });
    triggerDownload(`超韧AI产投明细_${deptLabel}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    return filtered.length;
  }

  function exportMonitorCsv(rows, silentList, isSilent, deptLabel) {
    if (isSilent) {
      const lines = ["姓名,部门,岗位,近30天调用", ...silentList.map(u => [u.name, u.deptShort, u.pos || "", "0次"].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","))];
      triggerDownload(`超韧AI沉默未用名单_${deptLabel}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
      return silentList.length;
    }
    const header = ["姓名", "部门", "活跃天数", "最近使用", "视频花费(元)", "生图张数", "单日峰值(元)", "监控状态"];
    const lines = [header.join(",")];
    rows.forEach(r => {
      lines.push([
        r.name, r.deptShort, r.activeDays, r.lastActive,
        r.vidCost.toFixed(2), r.imgCount,
        r.maxDayVidCost.toFixed(2), r.alerts.join(";") || "正常"
      ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(","));
    });
    triggerDownload(`超韧AI使用监控_${deptLabel}.csv`, "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
    return rows.length;
  }

  function downloadHtml(ctx) {
    const html = buildStandaloneHtml(ctx);
    const edition = ctx.isFull ? "完整页面版" : "管理层精简版";
    const fileName = `超韧AI效能汇报_${ctx.deptLabel}_${edition}_20261207.html`;
    triggerDownload(fileName, html, "text/html;charset=utf-8");
    return fileName;
  }

  window.EfficiencyMonitorExport = {
    buildStandaloneHtml,
    downloadHtml,
    exportRankCsv,
    exportMonitorCsv
  };
})();
