/** Whether the talk may lean in by itself now: once a session (owner spec 12-13), kept in the session's storage. */
export function autoOnce(store: Pick<Storage, 'getItem' | 'setItem'> | null = typeof sessionStorage === 'undefined' ? null : sessionStorage): boolean {
  try {
    if (!store || store.getItem('tiffin.leaned')) return false;
    store.setItem('tiffin.leaned', '1');
    return true;
  } catch { return false; }
}
