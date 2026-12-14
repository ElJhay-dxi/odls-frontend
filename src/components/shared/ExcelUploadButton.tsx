import { useState } from 'react';
import { Button, CircularProgress, MenuItem, Stack, TextField, Tooltip } from '@mui/material';
import { UploadFile } from '@mui/icons-material';
import axiosInstance from '../../api/axiosInstance';

/**
 * Upload a workbook instead of pasting: the chosen sheet comes back as tab-separated text, the same as copied cells,
 * and goes to onText. Opens preferSheet when the workbook has a sheet by that name; the other sheets can be picked after.
 */
export default function ExcelUploadButton({ onText, preferSheet, onError, disabled }: {
  onText: (text: string, sheet: string) => void;
  preferSheet?: string;
  onError?: (message: string) => void;
  disabled?: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [sheet, setSheet] = useState('');
  const [busy, setBusy] = useState(false);

  const read = async (f: File, name?: string) => {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      if (name) fd.append('sheet', name);
      if (preferSheet) fd.append('preferSheet', preferSheet);
      const r = await axiosInstance.post<{ sheets: string[]; sheet: string; text: string }>('/excel/sheet', fd,
        { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 300000 });
      setSheets(r.data.sheets); setSheet(r.data.sheet);
      onText(r.data.text, r.data.sheet);
    } catch (e) {
      onError?.((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Could not read the file.');
    } finally { setBusy(false); }
  };

  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Tooltip title="Upload the workbook instead of pasting">
        <span>
          <Button component="label" size="small" variant="outlined" disabled={disabled || busy}
            startIcon={busy ? <CircularProgress size={14} /> : <UploadFile />}>
            {file ? file.name : 'Upload Excel'}
            <input hidden type="file" accept=".xlsx,.xlsm" onChange={(e) => {
              const f = e.target.files?.[0]; e.target.value = '';
              if (f) { setFile(f); read(f); }
            }} />
          </Button>
        </span>
      </Tooltip>
      {file && sheets.length > 1 && (
        <TextField select size="small" label="Sheet" value={sheet} disabled={busy} sx={{ minWidth: 160 }}
          onChange={(e) => { setSheet(e.target.value); read(file, e.target.value); }}>
          {sheets.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
      )}
    </Stack>
  );
}
