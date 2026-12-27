const number = (value) => Number.isInteger(value) && value >= 0 && value <= 99999 ? value : null;

export function readReplay(file) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./replay-worker.js', import.meta.url), { type: 'module' });
    const finish = (error, value) => {
      clearTimeout(timeout);
      worker.terminate();
      if (error) reject(new Error(error));
      else resolve(value);
    };
    const timeout = setTimeout(() => finish('The replay parser took too long.'), 10000);
    worker.onmessage = ({ data }) => finish(data.error, data.header && summarizeReplay(data.header));
    worker.onerror = () => finish('The local replay parser could not start.');
    worker.postMessage({ file, wasm: new URL(import.meta.env.BASE_URL + 'replay-parser.wasm', location.href).href });
  });
}

export function summarizeReplay(header) {
  const props = Array.isArray(header) ? Object.fromEntries(header) : header;
  const players = (Array.isArray(props?.PlayerStats) ? props.PlayerStats : []).slice(0, 16).flatMap((row) => {
    if (typeof row?.Name !== 'string' || !row.Name.trim()) return [];
    return [{ name: row.Name.slice(0, 80), team: row.Team === 0 || row.Team === 1 ? row.Team : null,
      goals: number(row.Goals), assists: number(row.Assists), saves: number(row.Saves), shots: number(row.Shots), score: number(row.Score) }];
  });
  return { blue: number(props?.Team0Score), orange: number(props?.Team1Score), players };
}

export function getReplayResult(summary, index) {
  const player = summary?.players?.[index];
  if (!player || player.team == null || summary.blue == null || summary.orange == null || summary.blue === summary.orange) return null;
  const won = (player.team === 0) === (summary.blue > summary.orange);
  return { wins: Number(won), losses: Number(!won), goals: player.goals, assists: player.assists, saves: player.saves,
    shots: player.shots, score: player.score };
}
