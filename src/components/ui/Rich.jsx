// Vẽ đoạn văn có phần in đậm do API trả về dạng [{ text, bold }]
export function Rich({ parts }) {
  if (!parts) return null
  return parts.map((p, i) => (p.bold ? <b key={i}>{p.text}</b> : <span key={i}>{p.text}</span>))
}
