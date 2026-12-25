import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import styles from './SecuritySettings.module.css';

interface LoginEvent {
  id: string;
  created_at: string;
  country: string;
  city: string;
  browser: string;
  browser_version: string;
  os: string;
  os_version: string;
  device_type: string;
}

interface Device {
  id: string;
  browser: string;
  os: string;
  last_seen: string;
  login_count: number;
}

/** Devices and recent sign-ins. Only fetched here, so no other page loads them. */
export default function SecuritySettings() {
  const { user } = useAuth();
  const [events, setEvents] = useState<LoginEvent[]>([]);
  const [devices, setDevices] = useState<Device[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const load = async () => {
      const [eventsRes, devicesRes] = await Promise.all([
        supabase.from('login_events').select('id, created_at, country, city, browser, browser_version, os, os_version, device_type').order('created_at', { ascending: false }).limit(20),
        supabase.from('devices').select('id, browser, os, last_seen, login_count').order('last_seen', { ascending: false }),
      ]);
      if (!active) return;
      if (eventsRes.error ?? devicesRes.error) { setStatus('failed'); return; }
      setEvents(eventsRes.data);
      setDevices(devicesRes.data);
      setStatus('ready');
    };
    load().catch(() => { if (active) setStatus('failed'); });
    return () => { active = false; };
  }, [userId]);

  return (
    <>
      <h2 className={styles.title}>Security</h2>
      <p className={styles.note}>Where your account has been used. If you do not recognise something, change your password and tell us.</p>
      {status === 'loading' && <p role="status">Loading your devices.</p>}
      {status === 'failed' && <p role="alert">Your devices could not be loaded right now. Try again later.</p>}
      {status === 'ready' && (
        <>
          <h3>Devices</h3>
          {devices.length === 0 ? <p>No devices recorded yet.</p> : (
            <ul className={styles.list}>
              {devices.map((device) => (
                <li key={device.id}>
                  <strong>{device.browser} on {device.os}</strong>
                  <span>{device.login_count} sign-in{device.login_count === 1 ? '' : 's'}, last seen {new Date(device.last_seen).toLocaleDateString('en-IN')}</span>
                </li>
              ))}
            </ul>
          )}
          <details className={styles.history}>
            <summary>Last {events.length === 0 ? '' : `${events.length} `}sign-ins</summary>
            {events.length === 0 ? <p>No sign-ins recorded yet.</p> : (
              <ul className={styles.list}>
                {events.map((event) => (
                  <li key={event.id}>
                    <strong>{new Date(event.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</strong>
                    <span>{[`${event.browser} ${event.browser_version} on ${event.os} ${event.os_version}`, event.device_type, [event.city, event.country].filter(Boolean).join(', ')].filter(Boolean).join(', ')}</span>
                  </li>
                ))}
              </ul>
            )}
          </details>
        </>
      )}
    </>
  );
}
