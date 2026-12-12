// Links from Selfkeeper on a computer ("Send to my phone"): the computer offers the file once on the home Wi-Fi, and
// the app downloads it from there. Only plain http to an address on the home network, for a Selfkeeper file, is taken,
// so a link from anywhere else can't make the app download something.

export type ComputerLink = { url: string; host: string; name: string };

/** 192.168.x.x, 10.x.x.x, 172.16.x.x to 172.31.x.x, or a name ending in .local: addresses only a home network has. */
export function homeNetwork(host: string): boolean {
  const ip = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (ip) {
    const [a, b, c, d] = ip.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n > 255)) return false;
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  }
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.local$/i.test(host);
}

/** The file's link, checked: http://<home address>:<port>/<random part>/<name>.selfkeeper.json */
export function fromComputer(link: string | undefined | null): ComputerLink | null {
  if (!link) return null;
  const url = link.trim();
  const parts = /^http:\/\/([^/:?#\s]+)(?::(\d{1,5}))?(\/[^?#\s]*)$/i.exec(url);
  if (!parts || !homeNetwork(parts[1])) return null;
  let name: string;
  try {
    name = decodeURIComponent(parts[3].split('/').pop() ?? '');
  } catch {
    return null;
  }
  if (/[/\\]/.test(name) || !isLifeFile(name)) return null;
  return { url, host: parts[1], name };
}

/** A file made by Selfkeeper on a computer: a newer one replaces the older, so nothing is counted twice. Files from
 * before the name changed end in .lifekeeper.json and still count. */
export function isLifeFile(name: string): boolean {
  return /^.+\.(selfkeeper|lifekeeper)\.json$/i.test(name);
}
