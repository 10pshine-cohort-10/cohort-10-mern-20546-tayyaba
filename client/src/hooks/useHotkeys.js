import { useEffect, useRef } from 'react';

/**
 * Registers keyboard shortcuts. Keys look like "mod+s" (Ctrl on Windows/Linux, Cmd on macOS) or "/".
 * Single-key shortcuts are ignored while the user is typing in a field.
 */
export default function useHotkeys(map) {
  const ref = useRef(map);
  useEffect(() => { ref.current = map; });

  useEffect(() => {
    const onKey = (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable;
      const mod = e.ctrlKey || e.metaKey;
      const key = `${mod ? 'mod+' : ''}${e.key.toLowerCase()}`;
      const handler = ref.current[key];
      if (!handler || (!mod && typing)) return;
      e.preventDefault();
      handler(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
