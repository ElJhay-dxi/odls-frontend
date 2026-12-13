import { useEffect, useState, type MouseEvent } from 'react';
import { Box, Button, IconButton, InputAdornment, Popover, Stack, TextField, Typography, type TextFieldProps } from '@mui/material';
import { Schedule } from '@mui/icons-material';

const pad = (n: number) => String(n).padStart(2, '0');
const VALID = /^([01]\d|2[0-3]):[0-5]\d$/;
const HOURS = Array.from({ length: 24 }, (_, i) => pad(i));
const MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));

/** "9" → "09:00", "9:3" → "09:03", "0930" → "09:30", "09:30:00" → "09:30"; anything else → null. */
export function normaliseTime(raw: string | null | undefined): string | null {
  const t = (raw ?? '').trim();
  if (!t) return '';
  let m = /^(\d{1,2}):(\d{1,2})(?::\d{1,2})?$/.exec(t);
  if (m) { const v = `${pad(Number(m[1]))}:${pad(Number(m[2]))}`; return VALID.test(v) ? v : null; }
  m = /^(\d{1,2})$/.exec(t);
  if (m) { const v = `${pad(Number(m[1]))}:00`; return VALID.test(v) ? v : null; }
  m = /^(\d{2})(\d{2})$/.exec(t);
  if (m) { const v = `${m[1]}:${m[2]}`; return VALID.test(v) ? v : null; }
  return null;
}

/** While typing: keep digits and one colon, adding the colon after two digits. */
function shape(raw: string): string {
  if (raw.includes(':')) {
    const [h, ...rest] = raw.split(':');
    return `${h.replace(/\D/g, '').slice(0, 2)}:${rest.join('').replace(/\D/g, '').slice(0, 2)}`;
  }
  const d = raw.replace(/\D/g, '').slice(0, 4);
  return d.length > 2 ? `${d.slice(0, 2)}:${d.slice(2)}` : d;
}

export type TimeFieldProps = Omit<TextFieldProps, 'onChange' | 'value' | 'type'> & {
  /** HH:mm (HH:mm:ss is accepted and shown as HH:mm). */
  value?: string | null;
  /** Called with HH:mm (24-hour), or '' when cleared. Same shape as a text field's change event. */
  onChange?: (e: { target: { value: string } }) => void;
};

/** A 24-hour time field: type 0930 or 9:30, or pick from the clock. Used instead of the browser's time picker, which follows AM/PM settings. */
export default function TimeField({ value, onChange, disabled, slotProps, helperText, error, ...rest }: TimeFieldProps) {
  const [text, setText] = useState(() => normaliseTime(value) ?? (value ?? ''));
  const [bad, setBad] = useState(false);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const v = normaliseTime(value);
    if (v !== null && v !== normaliseTime(text)) { setText(v); setBad(false); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const emit = (v: string) => onChange?.({ target: { value: v } });

  const handleChange = (raw: string) => {
    const next = shape(raw);
    setText(next);
    const v = next === '' ? '' : (VALID.test(next) ? next : null);
    if (v !== null) { setBad(false); emit(v); }
  };

  const handleBlur = () => {
    const v = normaliseTime(text);
    if (v === null) { setBad(true); return; }
    setBad(false); setText(v);
    if (v !== normaliseTime(value)) emit(v);
  };

  const pick = (h: string | null, m: string | null) => {
    const cur = normaliseTime(text) || '00:00';
    const v = `${h ?? cur.slice(0, 2)}:${m ?? cur.slice(3, 5)}`;
    setText(v); setBad(false); emit(v);
    if (m !== null) setAnchor(null);
  };

  const sp = (slotProps ?? {}) as Record<string, unknown>;
  const curH = (normaliseTime(text) || '').slice(0, 2);
  const curM = (normaliseTime(text) || '').slice(3, 5);

  return (
    <>
      <TextField
        {...(rest as TextFieldProps)}
        value={text}
        disabled={disabled}
        error={error || bad}
        helperText={bad ? 'Use 24-hour time, e.g. 14:30' : helperText}
        placeholder="HH:mm"
        onChange={(e) => handleChange(e.target.value)}
        onBlur={handleBlur}
        slotProps={{
          ...sp,
          inputLabel: { shrink: true, ...((sp.inputLabel as object) ?? {}) },
          htmlInput: { inputMode: 'numeric', maxLength: 5, ...((sp.htmlInput as object) ?? {}) },
          input: {
            ...((sp.input as object) ?? {}),
            endAdornment: disabled ? undefined : (
              <InputAdornment position="end" sx={{ ml: 0 }}>
                <IconButton size="small" edge="end" tabIndex={-1} onClick={(e: MouseEvent<HTMLElement>) => setAnchor(e.currentTarget)} aria-label="Pick a time">
                  <Schedule sx={{ fontSize: 18 }} />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
      <Popover open={!!anchor} anchorEl={anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Stack direction="row" sx={{ p: 1, gap: 1 }}>
          {([['Hour', HOURS, curH, (v: string) => pick(v, null)], ['Min', MINUTES, curM, (v: string) => pick(null, v)]] as const).map(([title, list, cur, onPick]) => (
            <Box key={title}>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>{title}</Typography>
              <Box sx={{ maxHeight: 220, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
                {list.map((v) => (
                  <Button key={v} size="small" variant={v === cur ? 'contained' : 'text'} onClick={() => onPick(v)}
                    ref={v === cur ? (el: HTMLButtonElement | null) => { el?.scrollIntoView({ block: 'center' }); } : undefined}
                    sx={{ minWidth: 48, py: 0.25, fontFamily: 'monospace' }}>{v}</Button>
                ))}
              </Box>
            </Box>
          ))}
        </Stack>
      </Popover>
    </>
  );
}
