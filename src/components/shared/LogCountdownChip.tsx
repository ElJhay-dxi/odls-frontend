import { useEffect, useRef, useState } from 'react';
import { Chip, Snackbar, Tooltip } from '@mui/material';
import { LockClock, Schedule } from '@mui/icons-material';

const pad = (n: number) => n.toString().padStart(2, '0');
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/** A day's log closes at 00:00 (end of the day). Shows the time left for today's log, and "Closed" for past days. */
export default function LogCountdownChip({ date }: { date: string }) {
  const [now, setNow] = useState(() => new Date());
  const [reminder, setReminder] = useState(false);
  const reminded = useRef<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  const today = todayIso();
  const isToday = date === today;
  const msLeft = isToday ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime() : 0;
  const minsLeft = Math.max(0, Math.floor(msLeft / 60_000));

  useEffect(() => {
    if (isToday && minsLeft <= 30 && minsLeft > 0 && reminded.current !== date) { reminded.current = date; setReminder(true); }
  }, [isToday, minsLeft, date]);

  if (date > today) return null;
  if (!isToday) {
    return (
      <Tooltip title="This day's log closed at 00:00.">
        <Chip size="small" icon={<LockClock />} label="Closed" variant="outlined" />
      </Tooltip>
    );
  }
  const label = `Log closes in ${Math.floor(minsLeft / 60)} h ${pad(minsLeft % 60)} min`;
  return (
    <>
      <Tooltip title="Today's log closes at 00:00 (end of the day).">
        <Chip size="small" icon={<Schedule />} label={label}
          color={minsLeft <= 60 ? 'warning' : 'default'} variant={minsLeft <= 60 ? 'filled' : 'outlined'} />
      </Tooltip>
      <Snackbar open={reminder} autoHideDuration={10_000} onClose={() => setReminder(false)}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        message="Today's station log closes in 30 minutes. Finish and save your entries." />
    </>
  );
}
