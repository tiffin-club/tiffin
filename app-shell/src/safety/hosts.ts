/**
 * Hosts a fetch must not reach: loopback, private, link-local, shared, test and multicast ranges, names of a local network,
 * and any IP literal of IPv6. Takes a URL's hostname, which gives an IPv4 back dotted however it was written (0x7f000001).
 */
export function privateHost(host: string): boolean {
  // A name with its root dot (localhost.) is the same host.
  const h = host.toLowerCase().replace(/\.+$/, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.internal') || h.endsWith('.local') || h.startsWith('[')) return true;
  return /^(0\.|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|198\.1[89]\.|192\.0\.[02]\.|198\.51\.100\.|203\.0\.113\.|(22[4-9]|2[34]\d|25[0-5])\.)\d/.test(h);
}
