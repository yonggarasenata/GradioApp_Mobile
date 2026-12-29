import { expect, test } from 'bun:test';
import { certificateHtml, type Certificate } from './certificate';
const c: Certificate = {subject_id:'s',level_id:'l',subject_name:'Mathematics',level_name:'Grade 10',level_no:1,full_name:'Alex & Sam <Lee>',completed_at:'2026-12-29T00:00:00Z',score:100,certificate_number:'GRADIO-123'};
test('certificate carries the student name and earned subject level without interpreting name as HTML', () => {
  const html = certificateHtml(c,'data:image/png;base64,test');
  expect(html).toContain('Alex &amp; Sam &lt;Lee&gt;');
  expect(html).toContain('Mathematics');
  expect(html).toContain('Grade 10');
  expect(html).toContain('December 29, 2026');
  expect(html).toContain('100%');
  expect(html).toContain('GRADIO-123');
});
