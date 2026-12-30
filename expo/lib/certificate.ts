export type Certificate = {
  subject_id: string; level_id: string; subject_name: string; level_name: string; level_no: number;
  full_name: string; completed_at: string; score: number; certificate_number: string;
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

export function certificateHtml(c: Certificate, logo: string): string {
  const date = new Date(c.completed_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
  return `<!doctype html><html><head><meta charset="utf-8"><title>Gradio Certificate</title><style>
  @page { size:297mm 210mm; margin:0 } * { box-sizing:border-box } html, body { margin:0; padding:0 } body { color:#304332; font-family:Georgia,serif; background:#fffef8 }
  .page { width:297mm; height:209mm; padding:12mm 12mm 11mm; overflow:hidden } .frame { height:100%; border:2px solid #6b764c; padding:8mm 12mm; text-align:center; display:flex; flex-direction:column; justify-content:center; align-items:center; }
  img { width:58px; height:74px; object-fit:contain } .brand { font:700 16px Arial; letter-spacing:3px; margin:4px 0 16px }
  h1 { font-size:38px; font-weight:normal; margin:12px 0 18px } .caption { font:15px Arial; color:#6b764c } h2 { font-size:36px; margin:16px 0; overflow-wrap:anywhere }
  .course { font-size:25px; margin:14px 0 8px; overflow-wrap:anywhere } .level { font:18px Arial; margin:8px 0 24px } .line { width:100px; height:4px; background:#e8bb49; margin:18px auto }
  .meta { font:14px Arial; margin:14px 0 } .number { font:10px Arial; color:#6b764c; margin-top:24px }
  </style></head><body><div class="page"><div class="frame"><img src="${escapeHtml(logo)}" alt="Gradio"><div class="brand">GRADIO</div>
  <h1>Certificate of Completion</h1><div class="caption">This certifies that</div><h2>${escapeHtml(c.full_name)}</h2>
  <div class="caption">has successfully completed</div><div class="course">${escapeHtml(c.subject_name)}</div><div class="level">${escapeHtml(c.level_name)}</div>
  <div class="line"></div><div class="meta">Completed ${escapeHtml(date)} &nbsp; · &nbsp; Best passing score ${c.score}%</div>
  <div class="number">Certificate ${escapeHtml(c.certificate_number)}</div></div></div></body></html>`;
}
