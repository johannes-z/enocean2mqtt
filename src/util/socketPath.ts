const tcpPathPattern = /^tcp:\/\/([\w.-]+):(\d{1,5})$/;

function matchTcpPath(path: string): { host: string; port: number } | undefined {
  const match = tcpPathPattern.exec(path);
  if (!match) return undefined;
  const port = Number(match[2]);
  return port >= 1 && port <= 65_535 ? { host: match[1], port } : undefined;
}

export function isTcpPath(path: string): boolean {
  return matchTcpPath(path) !== undefined;
}

export function parseTcpPath(path: string): { host: string; port: number } {
  const parsed = matchTcpPath(path);
  if (!parsed) throw new Error(`Invalid TCP adapter path: ${path}`);
  return parsed;
}
