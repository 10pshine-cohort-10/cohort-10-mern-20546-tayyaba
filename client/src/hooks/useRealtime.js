import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { io } from 'socket.io-client';
import { fetchNotes, fetchTags, noteRemoved } from '../store/notesSlice';

/**
 * Connects to Socket.IO while the user is signed in. Any note change made in another
 * tab or device triggers a (debounced) refresh, so every screen stays in sync.
 */
export default function useRealtime(enabled) {
  const dispatch = useDispatch();
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const socket = io({ withCredentials: true, transports: ['websocket', 'polling'] });
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        dispatch(fetchNotes());
        dispatch(fetchTags());
      }, 250);
    };

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on('note:created', refresh);
    socket.on('note:updated', refresh);
    socket.on('note:imported', refresh);
    socket.on('note:deleted', ({ id }) => {
      dispatch(noteRemoved(id));
      refresh();
    });

    return () => {
      clearTimeout(timer);
      socket.disconnect();
    };
  }, [enabled, dispatch]);

  return connected;
}
