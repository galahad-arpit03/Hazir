/** Sample only. The server must create real codes with a secure random source. */
export function sampleCode() {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const part = () => Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  return `${part()}-${part()}`;
}
