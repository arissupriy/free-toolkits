// Utilitas workspace teks (delta 05-16): normalisasi input EKSPLISIT
// dan TERLIHAT — tidak pernah pembersihan diam-diam. BOM selalu
// dilaporkan; CRLF→LF hanya bila pemanggil memilih mode 'normalize'
// (#83 — ekstraksi tidak terpengaruh akhir baris). Untuk #85 payload
// harus setia byte (CRLF di dalam string yang di-escape adalah ISI),
// jadi mode 'preserve' hanya melepas BOM dan melaporkan CRLF apa adanya.
export interface PreparedInput {
  text: string;
  notices: string[];
}

export function prepareInput(raw: string, mode: 'normalize' | 'preserve'): PreparedInput {
  const notices: string[] = [];
  let text = raw;
  if (text.charCodeAt(0) === 0xfeff) {
    text = text.slice(1);
    notices.push('BOM UTF-8 di awal input dilepas (tidak ikut diproses).');
  }
  const crlf = (text.match(/\r\n/g) ?? []).length;
  if (crlf > 0) {
    if (mode === 'normalize') {
      text = text.replace(/\r\n/g, '\n');
      notices.push(`${crlf.toLocaleString('id-ID')} akhir baris CRLF (Windows) dinormalisasi menjadi LF.`);
    } else {
      notices.push(`Input mengandung ${crlf.toLocaleString('id-ID')} akhir baris CRLF (Windows) — dipertahankan apa adanya karena merupakan isi string.`);
    }
  } else if (/\r/.test(text)) {
    notices.push('Input mengandung carriage return (CR) tunggal bergaya Mac klasik — dipertahankan apa adanya.');
  }
  return { text, notices };
}

// renderNotices mengisi daftar pemberitahuan normalisasi; kosong =
// wadah disembunyikan. Semua teks text node.
export function renderNotices(container: HTMLElement, notices: string[]): void {
  container.replaceChildren();
  if (notices.length === 0) {
    container.hidden = true;
    return;
  }
  container.hidden = false;
  for (const n of notices) {
    const li = document.createElement('li');
    li.textContent = n;
    container.appendChild(li);
  }
}
