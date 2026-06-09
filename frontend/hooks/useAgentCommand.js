'use client';

import { useState, useCallback } from 'react';
import api from '../lib/api';

export function useAgentCommand() {
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);

  const sendCommand = useCallback(async (message) => {
    setLoading(true);
    setError(null);

    const userMsg = { role: 'user', content: message, timestamp: new Date().toISOString() };
    setHistory(prev => [...prev, userMsg]);

    try {
      const { data } = await api.post('/agent/command', { message });
      setResponse(data);

      const aiMsg = {
        role: 'assistant',
        content: data.result?.message || 'Action completed.',
        data: data.result,
        intent: data.intent,
        timestamp: data.timestamp
      };
      setHistory(prev => [...prev, aiMsg]);

      return data;
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to process command.';
      setError(msg);

      const errMsg = { role: 'assistant', content: `❌ ${msg}`, error: true, timestamp: new Date().toISOString() };
      setHistory(prev => [...prev, errMsg]);

      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    setResponse(null);
    setError(null);
  }, []);

  return { sendCommand, loading, response, error, history, clearHistory };
}
