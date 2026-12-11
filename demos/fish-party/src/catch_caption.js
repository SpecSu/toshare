// Draw onto the recording canvas before encoding: these details travel with
// the video itself, independently of the replay player's DOM.
export function formatCatchDate(value) {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${pad(date.getFullYear() % 100)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fishShareByline(v, ownerName) {
  const modification = v.history?.findLast(h => ['genemod', 'prompt', 'items', 'fuse', 'synth'].includes(h.type));
  if (modification || v.gen > 0 || v.geneTier || v.syn || v.sp === 'synth') {
    // Gene children inherit caughtAt/caughtBy from their parent. Those fields
    // describe the original catch, not this creature's latest modification.
    return [String(v.creator || ownerName).replace(/^@/, ''), formatCatchDate(modification?.t || v.modifiedAt), '改造'].filter(Boolean).join(' ');
  }
  return v.caughtBy ? [v.caughtBy, formatCatchDate(v.caughtAt), '钓获'].filter(Boolean).join(' ') : `${ownerName}的珍藏`;
}

export function drawCatchCaption(ctx, width, height, info, { bottomInset = 0 } = {}) {
  if (!info) return;
  const scale = Math.min(width / 390, height / 500);
  const w = width / scale, frameHeight = height / scale, h = frameHeight * (1 - bottomInset), left = 24, available = w - 48;
  ctx.save();
  ctx.scale(scale, scale);
  const shade = ctx.createLinearGradient(0, h - 230, 0, frameHeight);
  shade.addColorStop(0, 'rgba(7,24,30,0)');
  shade.addColorStop(0.5, 'rgba(7,24,30,.28)');
  shade.addColorStop(1, 'rgba(7,24,30,.72)');
  ctx.fillStyle = shade; ctx.fillRect(0, h - 230, w, frameHeight - h + 230);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = 8;
  const font = (size, weight = 500) => { ctx.font = `${weight} ${size}px system-ui, -apple-system, "PingFang SC", sans-serif`; };
  const text = (value, y, size, weight, color) => {
    const raw = String(value || ''); let output = raw;
    font(size, weight); ctx.fillStyle = color;
    while (output && ctx.measureText(output).width > available) output = Array.from(output).slice(0, -1).join('');
    if (output !== raw) {
      while (output && ctx.measureText(output + '…').width > available) output = Array.from(output).slice(0, -1).join('');
      output += '…';
    }
    ctx.fillText(output, left, y);
  };
  const rarityText = [info.rarity, info.rarityLabel].filter(Boolean).join(' · ');
  if (rarityText) {
    font(11, 700);
    const badgeWidth = Math.min(available, ctx.measureText(rarityText).width + 20);
    // Keep the rarity's hue, with enough depth for small white lettering.
    const hex = /^#([\da-f]{6})$/i.exec(info.color || '');
    ctx.fillStyle = hex ? `rgb(${hex[1].match(/../g).map(v => Math.round(parseInt(v, 16) * 0.7)).join(',')})` : '#7955b4';
    ctx.shadowBlur = 0;
    ctx.beginPath(); ctx.roundRect(left, h - 163, badgeWidth, 25, 8); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.fillText(rarityText, left + 10, h - 146);
  }
  let nameSize = 30;
  font(nameSize, 650);
  while (nameSize > 20 && ctx.measureText(String(info.name || '')).width > available) font(--nameSize, 650);
  text(info.name, h - 104, nameSize, 650, '#ffffff');
  text(info.details || [info.length, info.weight].filter(Boolean).join('  ·  '), h - 75, 14, 500, '#f1f5f5');
  ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(left, h - 55, 24, 1);
  text(info.byline || `${[info.catcher, info.date].filter(Boolean).join(' ')} 钓获`, h - 28, 12, 500, '#e2eaea');
  ctx.restore();
}
