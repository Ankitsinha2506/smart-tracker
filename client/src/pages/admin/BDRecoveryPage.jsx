import { useCallback, useEffect, useRef, useState } from 'react';
import { BusinessOutlined, CalendarMonthOutlined, CloseRounded, LayersOutlined, LockOutlined, MonitorHeartOutlined, SearchRounded, SwapVertRounded } from '@mui/icons-material';
import { ChatBubbleOutlined, Add, AlarmOff, AlarmOn, DeleteOutlined, Download, Edit, EmailOutlined, InfoOutlined, NotificationsActive, Payments, PictureAsPdf, UploadFile, WhatsApp } from '@mui/icons-material';
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, IconButton, InputAdornment, MenuItem, Paper, Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from '@mui/material';
import { useSnackbar } from 'notistack';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState.jsx';
import { PageHeader } from '../../components/PageHeader.jsx';
import { apiClient, getApiError } from '../../services/apiClient.js';
import { useAuth } from '../../app/AuthContext.jsx';
import { useApplicationRefresh } from '../../app/applicationRefresh.js';
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx';
import { RecoveryImportDialog } from '../../features/recovery/RecoveryImportDialog.jsx';
import './bd-candidates.css';
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js';
import { exportBDAlertLogsExcel, exportBDRecoveryExcel } from '../../utils/excelExport.js';

const empty = { name: '', surname: '', mobile: '', email: '', technology: '', selectedDate: '', company: '', totalAmount: '', advancePaidAmount: '0', dueDate: `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01` };
const money = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const candidateDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const displayDate = value => value ? candidateDate.format(new Date(value)) : '—';
const dateInput = (v) => v ? new Date(v).toISOString().slice(0, 10) : '';
const istDateString = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const value = Object.fromEntries(parts.map(({ type, value: part }) => [type, part]));
  return `${value.year}-${value.month}-${value.day}`;
};
const shiftDate = (value, amount) => { const date = new Date(`${value}T00:00:00Z`); date.setUTCDate(date.getUTCDate() + amount); return date.toISOString().slice(0, 10); };
const getSelectedRange = (period, customRange) => {
  const today = istDateString();
  if (period === 'today') return { selectedFrom: today, selectedTo: today };
  if (period === 'yesterday') { const day = shiftDate(today, -1); return { selectedFrom: day, selectedTo: day }; }
  if (period === 'last7') return { selectedFrom: shiftDate(today, -6), selectedTo: today };
  if (period === 'last30') return { selectedFrom: shiftDate(today, -29), selectedTo: today };
  if (period === 'thisMonth') return { selectedFrom: `${today.slice(0, 7)}-01`, selectedTo: today };
  if (period === 'lastMonth') { const first = new Date(`${today.slice(0, 7)}-01T00:00:00Z`); first.setUTCDate(0); return { selectedFrom: `${first.toISOString().slice(0, 7)}-01`, selectedTo: first.toISOString().slice(0, 10) }; }
  if (period === 'thisYear') return { selectedFrom: `${today.slice(0, 4)}-01-01`, selectedTo: today };
  if (period === 'custom') return { selectedFrom: customRange.from, selectedTo: customRange.to };
  return { selectedFrom: '', selectedTo: '' };
};
function actorLabel(name, role) {
  const label = { admin: 'Admin', bd_recovery: 'BD' }[role];
  return [name || 'Recorder unavailable', label].filter(Boolean).join(' · ');
}

function PaymentHistory({ candidate, canEdit = false, maxTotal, onUpdate, onDelete, busy = false }) {
  const { enqueueSnackbar } = useSnackbar();
  const [editingId, setEditingId] = useState(null);
  const [editAmount, setEditAmount] = useState('');
  const [editNote, setEditNote] = useState('');

  useEffect(() => {
    setEditingId(null);
  }, [candidate?._id]);

  if (!candidate) return null;
  const history = (candidate.payments || []).map(payment => ({
    id: payment._id, amount: payment.amount, date: payment.paidAt, note: payment.note,
    by: actorLabel(payment.recorderName || payment.recordedBy?.name, payment.recorderRole),
  }));
  if (candidate.advancePaidAmount > 0) history.unshift({
    id: 'opening', amount: candidate.advancePaidAmount, date: candidate.openingRole ? candidate.createdAt : null,
    note: 'Opening payment', by: candidate.openingRole ? actorLabel(candidate.createdByName, candidate.openingRole) : 'Historical balance',
  });

  const startEdit = (entry) => {
    setEditingId(entry.id);
    setEditAmount(String(entry.amount));
    setEditNote(entry.id === 'opening' ? '' : entry.note || '');
  };

  const submitEdit = async (entry) => {
    const amount = Number(editAmount);
    const minAmount = entry.id === 'opening' ? 0 : 0.01;
    if (!Number.isFinite(amount) || amount < minAmount) {
      enqueueSnackbar(entry.id === 'opening' ? 'Amount must be 0 or greater.' : 'Installment amount must be greater than 0.', { variant: 'error' });
      return;
    }
    const ceiling = Number.isFinite(Number(maxTotal)) ? Number(maxTotal) : candidate.totalAmount;
    const projectedPaid = candidate.paidAmount - entry.amount + amount;
    if (projectedPaid > ceiling) {
      enqueueSnackbar('Total paid amount cannot exceed the total fee.', { variant: 'error' });
      return;
    }
    const ok = await onUpdate?.(entry.id, {
      amount,
      ...(entry.id !== 'opening' ? { note: editNote.trim() } : {}),
    });
    if (ok) setEditingId(null);
  };

  return <Box sx={{ gridColumn: '1 / -1' }}><Typography variant="subtitle2">Installment history</Typography>
    {history.length ? <Box component="ol" sx={{ pl: 3, my: 0.5 }}>{history.map(entry => <li key={entry.id} style={{ marginBottom: 6 }}>
      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2">{money(entry.amount)} · {entry.by}</Typography>
          <Typography variant="caption" color="text.secondary">{[entry.date && new Date(entry.date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST', entry.note].filter(Boolean).join(' · ')}</Typography>
        </Box>
        {canEdit && editingId !== entry.id && (
          <Stack direction="row" spacing={0.25} sx={{ flexShrink: 0 }}>
            <Tooltip title="Edit installment">
              <IconButton size="small" aria-label="Edit installment" disabled={busy} onClick={() => startEdit(entry)}>
                <Edit fontSize="inherit" />
              </IconButton>
            </Tooltip>
            {entry.id !== 'opening' && onDelete && (
              <Tooltip title="Delete installment">
                <IconButton size="small" color="error" aria-label="Delete installment" disabled={busy} onClick={() => onDelete(entry.id)}>
                  <DeleteOutlined fontSize="inherit" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        )}
      </Stack>
      {canEdit && editingId === entry.id && (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1, alignItems: { sm: 'center' } }}>
          <TextField
            size="small"
            label="Amount (₹)"
            type="number"
            value={editAmount}
            onChange={(e) => setEditAmount(e.target.value)}
            inputProps={{ min: entry.id === 'opening' ? 0 : 0.01, step: '0.01' }}
            sx={{ width: { xs: '100%', sm: 130 } }}
          />
          {entry.id !== 'opening' && (
            <TextField
              size="small"
              label="Note"
              value={editNote}
              onChange={(e) => setEditNote(e.target.value)}
              sx={{ flex: 1 }}
            />
          )}
          <Stack direction="row" spacing={0.5}>
            <Button size="small" variant="contained" disabled={busy} onClick={() => submitEdit(entry)}>Update</Button>
            <Button size="small" disabled={busy} onClick={() => setEditingId(null)}>Cancel</Button>
          </Stack>
        </Stack>
      )}
    </li>)}</Box> : <Typography variant="body2">No payments recorded.</Typography>}
  </Box>;
}

export function BDRecoveryPage() {
  const { enqueueSnackbar } = useSnackbar();
  const { user } = useAuth();
  const { sidebarCollapsed = true, mobile = false } = useOutletContext() || {};
  const [searchParams, setSearchParams] = useSearchParams();
  const isAdmin = user?.role === 'admin';
  const readOnly = user?.role === 'bd_recovery' && user.recoveryAccess !== 'read_write';
  const canWrite = isAdmin || (user?.role === 'bd_recovery' && user.recoveryAccess === 'read_write');
  const canAlert = isAdmin || Boolean(user?.recoveryAlerts);
  const [remark, setRemark] = useState('');
  const [activity, setActivity] = useState([]);
  const section = searchParams.get('section');
  const tab = section === 'alerts' && canAlert ? 1 : section === 'settings' && isAdmin ? 2 : 0;
  const [items, setItems] = useState([]); const [meta, setMeta] = useState({ total: 0, page: 1, limit: 10, totals: {} });
  const [technologies, setTechnologies] = useState([]); const [logs, setLogs] = useState([]); const [settings, setSettings] = useState({ ownerEmail: '', ownerMobile: '', paymentMobile: '', paymentUpi: '', reminderDay: 1, reminderTime: '09:00', autoReminders: true });
  const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [filters, setFilters] = useState({ search: searchParams.get('search') || '', technology: '', company: '', status: '', dueDate: '' });
  const debouncedSearch = useDebouncedValue(filters.search, 300);
  const [period, setPeriod] = useState('all');
  const [sortOrder, setSortOrder] = useState('updated_newest');
  const [searchOpen, setSearchOpen] = useState(false);
  const [customRange, setCustomRange] = useState({ from: '', to: '' });
  const selectedRange = getSelectedRange(period, customRange);
  const compactSearch = !sidebarCollapsed && !mobile;
  const { selectedFrom, selectedTo } = selectedRange;
  const requestSequence = useRef(0);
  const [dialog, setDialog] = useState(''); const [current, setCurrent] = useState(null); const [form, setForm] = useState(empty); const [payment, setPayment] = useState({ amount: '', note: '' }); const [saving, setSaving] = useState(false); const [exporting, setExporting] = useState(''); const [deleteCandidate, setDeleteCandidate] = useState(null); const [deleting, setDeleting] = useState(false); const [importOpen, setImportOpen] = useState(false); const [selectedLog, setSelectedLog] = useState(null);
  const load = useCallback(async (page = 1) => { const requestId = ++requestSequence.current; try { setLoading(true); const r = await apiClient.get('/bd-recovery', { params: { search: debouncedSearch, technology: filters.technology, company: filters.company, status: filters.status, dueDate: filters.dueDate, selectedFrom, selectedTo, sortOrder, page, limit: meta.limit } }); if (requestId === requestSequence.current) { setItems(r.data.data.items); setTechnologies(r.data.data.technologies || []); setMeta((m) => ({ ...m, ...r.data.data, page })); setError(''); } } catch (e) { if (requestId === requestSequence.current) setError(getApiError(e)); } finally { if (requestId === requestSequence.current) setLoading(false); } }, [filters.technology, filters.company, filters.status, filters.dueDate, debouncedSearch, selectedFrom, selectedTo, sortOrder, meta.limit]);
  const loadSettings = useCallback(async () => { try { const r = await apiClient.get('/bd-recovery/settings'); setSettings((s) => ({ ...s, ...r.data.data })); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } }, [enqueueSnackbar]);
  const loadLogs = useCallback(async () => { try { const r = await apiClient.get('/bd-recovery/alerts/logs'); setLogs(r.data.data); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } }, [enqueueSnackbar]);
  useApplicationRefresh(() => tab === 1 ? loadLogs() : tab === 2 ? loadSettings() : load());
  useEffect(() => { const search = searchParams.get('search') || ''; setFilters((current) => current.search === search ? current : { ...current, search }); }, [searchParams]);
  useEffect(() => { load(); }, [load]); useEffect(() => { if (isAdmin) loadSettings(); if (canAlert) loadLogs(); }, [loadSettings, loadLogs, isAdmin, canAlert]);
  const [installment, setInstallment] = useState('');
  const paidAfterSave = current ? current.paidAmount + Number(installment || 0) : Number(form.advancePaidAmount || 0);
  const [otherTechnology, setOtherTechnology] = useState(false);
  const openForm = (item) => { setOtherTechnology(Boolean(item && !technologies.some(option => option.name === item.technology))); setInstallment(''); setCurrent(item || null); setForm(item ? { name: item.name, surname: item.surname, mobile: item.mobile, email: item.email || '', technology: item.technology, selectedDate: dateInput(item.selectedDate), company: item.company, totalAmount: item.totalAmount, advancePaidAmount: item.advancePaidAmount, dueDate: dateInput(item.dueDate) } : empty); setDialog('candidate'); };
  useEffect(() => { if (searchParams.get('action') === 'add' && canWrite) { setOtherTechnology(false); setCurrent(null); setForm(empty); setDialog('candidate'); const next = new URLSearchParams(searchParams); next.delete('action'); setSearchParams(next, { replace: true }); } }, [searchParams, setSearchParams, canWrite]);
  const saveCandidate = async () => { const totalAmount = Number(form.totalAmount); const advancePaidAmount = Number(form.advancePaidAmount); if (!form.name || !form.surname || !/^\d{10}$/.test(form.mobile) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) || !form.technology.trim() || !form.company || !form.selectedDate || !form.dueDate || !Number.isFinite(totalAmount) || !Number.isFinite(advancePaidAmount) || totalAmount < 0 || advancePaidAmount < 0 || paidAfterSave > totalAmount || (current && installment && Number(installment) < 0.01)) { enqueueSnackbar('Complete all fields including a valid email. Mobile must be 10 digits and advance paid cannot exceed total.', { variant: 'error' }); return; } const data = { ...form, technology: form.technology.trim(), totalAmount, advancePaidAmount, ...(current && installment && { installmentAmount: Number(installment) }), selectedDate: new Date(form.selectedDate).toISOString(), dueDate: new Date(form.dueDate).toISOString() }; try { setSaving(true); if (current) await apiClient.patch(`/bd-recovery/${current._id}`, data); else await apiClient.post('/bd-recovery', data); setDialog(''); enqueueSnackbar('Candidate saved', { variant: 'success' }); await load(); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } finally { setSaving(false); } };
  const recordPayment = async () => { const amount = Number(payment.amount); if (!(amount > 0) || amount > current.pendingAmount) { enqueueSnackbar('Enter a payment greater than zero and no more than the pending amount.', { variant: 'error' }); return; } try { setSaving(true); await apiClient.post(`/bd-recovery/${current._id}/payments`, { amount, note: payment.note }); setDialog(''); enqueueSnackbar('Payment recorded', { variant: 'success' }); await load(); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } finally { setSaving(false); } };
  const updateInstallment = async (paymentId, payload) => {
    try {
      setSaving(true);
      const response = await apiClient.patch(`/bd-recovery/${current._id}/payments/${paymentId}`, payload);
      const updated = response.data.data;
      setCurrent(updated);
      if (paymentId === 'opening') {
        setForm((previous) => ({ ...previous, advancePaidAmount: updated.advancePaidAmount }));
      }
      enqueueSnackbar('Installment updated', { variant: 'success' });
      await load(meta.page);
      return true;
    } catch (e) {
      enqueueSnackbar(getApiError(e), { variant: 'error' });
      return false;
    } finally {
      setSaving(false);
    }
  };
  const deleteInstallment = async (paymentId) => {
    try {
      setSaving(true);
      const response = await apiClient.delete(`/bd-recovery/${current._id}/payments/${paymentId}`);
      setCurrent(response.data.data);
      enqueueSnackbar('Installment deleted', { variant: 'success' });
      await load(meta.page);
    } catch (e) {
      enqueueSnackbar(getApiError(e), { variant: 'error' });
    } finally {
      setSaving(false);
    }
  };
  const saveRemark = async () => {
    try {
      setSaving(true);
      const response = await apiClient.post(`/bd-recovery/${current._id}/remarks`, { text: remark.trim() });
      setCurrent({ ...current, remarks: response.data.data });
      setRemark('');
      await load(meta.page);
    } catch (error) { enqueueSnackbar(getApiError(error), { variant: 'error' }); }
    finally { setSaving(false); }
  };
  const showActivity = async () => {
    try {
      const response = await apiClient.get('/bd-recovery/activity');
      setActivity(response.data.data);
      setDialog('activity');
    } catch (error) { enqueueSnackbar(getApiError(error), { variant: 'error' }); }
  };
  const saveSettings = async () => { try { setSaving(true); const r = await apiClient.put('/bd-recovery/settings', { ownerEmail: settings.ownerEmail, ownerMobile: settings.ownerMobile, reminderDay: settings.reminderDay, reminderTime: settings.reminderTime, autoReminders: settings.autoReminders, paymentMobile: settings.paymentMobile, paymentUpi: settings.paymentUpi }); setSettings((s) => ({ ...s, ...r.data.data })); enqueueSnackbar('Settings saved', { variant: 'success' }); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } finally { setSaving(false); } };
  const whatsAppNotice = () => enqueueSnackbar('WhatsApp reminders are coming soon.', { variant: 'info', autoHideDuration: 3000, preventDuplicate: true });
  const [alertTarget, setAlertTarget] = useState(null);
  const [ownerAddresses, setOwnerAddresses] = useState('');
  const recipients = [...new Set(ownerAddresses.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
  const invalidRecipient = recipients.find(value => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value));
  const sendAlert = async (channel) => { try { setSaving(true); const response = await apiClient.post('/bd-recovery/alerts', { ...alertTarget, channel, ...(alertTarget.type === 'owner' && { recipients }) }); const deliveries = response.data.data; const sent = deliveries.filter(row => row.status === 'Sent').length; setAlertTarget(null); await loadLogs(); enqueueSnackbar(`${sent} sent, ${deliveries.length - sent} failed. See Alert Log for details.`, { variant: sent === deliveries.length ? 'success' : 'warning' }); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } finally { setSaving(false); } };
  const removeCandidate = async () => { try { setDeleting(true); await apiClient.delete(`/bd-recovery/${deleteCandidate._id}`); setDeleteCandidate(null); enqueueSnackbar('Candidate deleted', { variant: 'success' }); await load(); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } finally { setDeleting(false); } };
  const downloadExcel = async () => {
    try {
      setExporting('excel');
      if (tab === 1) {
        await exportBDAlertLogsExcel({ logs });
        enqueueSnackbar('Alert delivery Excel downloaded.', { variant: 'success' });
        return;
      }
      const response = await apiClient.get('/bd-recovery', {
        params: {
          search: debouncedSearch,
          technology: filters.technology,
          company: filters.company,
          status: filters.status,
          dueDate: filters.dueDate,
          selectedFrom,
          selectedTo,
          sortOrder,
          page: 1,
          limit: -1,
        },
      });
      const activeSummary = [filters.status, filters.technology, filters.company, selectedFrom && `${selectedFrom} to ${selectedTo}`]
        .filter(Boolean)
        .join(' · ') || 'All candidates';
      await exportBDRecoveryExcel({ items: response.data.data.items || [], filterSummary: activeSummary });
      enqueueSnackbar('BD Recovery Excel downloaded.', { variant: 'success' });
    } catch (e) {
      enqueueSnackbar(getApiError(e, 'Failed to download Excel'), { variant: 'error' });
    } finally {
      setExporting('');
    }
  };
  const downloadPdf = async () => {
    try {
      setExporting('pdf');
      const params = tab === 1
        ? { section: 'alerts' }
        : {
            search: debouncedSearch,
            technology: filters.technology,
            company: filters.company,
            status: filters.status,
            dueDate: filters.dueDate,
            selectedFrom,
            selectedTo,
            sortOrder,
          };
      const response = await apiClient.get('/bd-recovery/export/pdf', { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `bd-recovery-${tab === 1 ? 'alerts' : 'payments'}-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
      enqueueSnackbar('PDF report downloaded.', { variant: 'success' });
    } catch (e) {
      enqueueSnackbar(getApiError(e, 'Failed to download PDF'), { variant: 'error' });
    } finally {
      setExporting('');
    }
  };
  const retry = async (id) => { try { await apiClient.post(`/bd-recovery/alerts/logs/${id}/retry`); await loadLogs(); } catch (e) { enqueueSnackbar(getApiError(e), { variant: 'error' }); } };
  const toggleDueAlert = async (candidate) => {
    const nextEnabled = !candidate.dueDateAlertEnabled;
    try {
      const response = await apiClient.patch(`/bd-recovery/${candidate._id}/due-alert`, { enabled: nextEnabled });
      const updated = response.data.data;
      setItems((prev) => prev.map((row) => (row._id === candidate._id ? { ...row, dueDateAlertEnabled: updated.dueDateAlertEnabled } : row)));
      enqueueSnackbar(
        updated.dueDateAlertEnabled
          ? `Due-date auto-alert ON (${displayDate(candidate.dueDate)})`
          : 'Due-date auto-alert OFF',
        { variant: updated.dueDateAlertEnabled ? 'success' : 'info' },
      );
    } catch (e) {
      enqueueSnackbar(getApiError(e), { variant: 'error' });
    }
  };
  const candidateField = (name, label, type = 'text', htmlInput = {}) => (
    <TextField fullWidth required label={label} type={type} value={form[name]}
      slotProps={{ inputLabel: { shrink: true }, htmlInput }}
      onChange={event => setForm({ ...form, [name]: event.target.value })} />
  );
  const filterField = (label, Icon, control) => <Box sx={{ minWidth: 0, flex: { xs: '1 1 100%', sm: '1 1 280px', lg: '0 0 270px' }, display: 'flex', alignItems: 'center', gap: 1, px: 1.15, minHeight: 54, border: '1px solid', borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper', boxShadow: '0 5px 16px rgba(53,38,112,.045)', '&:focus-within': { borderColor: 'primary.main', boxShadow: '0 0 0 3px rgba(100,45,255,.1)' } }}><Icon sx={{ flex: '0 0 auto', color: 'primary.main', fontSize: 20 }} /><Typography variant="body2" sx={{ whiteSpace: 'nowrap', fontWeight: 700, color: 'text.primary' }}>{label}</Typography><Box sx={{ height: 25, borderLeft: '1px solid', borderColor: 'divider', mx: 0.15 }} />{control}</Box>;
  const hasActiveFilters = Boolean(filters.search || filters.technology || filters.company || filters.status || filters.dueDate || period !== 'all' || (period === 'custom' && (customRange.from || customRange.to)) || sortOrder !== 'updated_newest');
  return <Box sx={{ minWidth: 0, width: '100%' }}>
    <Dialog open={Boolean(alertTarget)} onClose={saving ? undefined : () => setAlertTarget(null)}
      aria-labelledby="reminder-title" slotProps={{ paper: { sx: { width: 344, maxWidth: 'calc(100% - 32px)', m: 2, borderRadius: '20px' } } }}>
      <Stack direction="row" alignItems="center" sx={{ pl: 2.5, pr: 1, py: 1, gap: 1, borderBottom: 1, borderColor: 'divider' }}>
        <DialogTitle id="reminder-title" sx={{ p: 0, flex: 1, fontSize: 18, lineHeight: 1.3 }}>
          {alertTarget?.type === 'owner' ? 'Send owner summary' : alertTarget?.candidateId ? 'Send candidate reminder' : 'Send reminders to all pending candidates'}
        </DialogTitle>
        <Tooltip title="Cancel"><IconButton aria-label="Cancel" disabled={saving} onClick={() => setAlertTarget(null)} sx={{ width: 44, height: 44 }}>
          <CloseRounded fontSize="small" />
        </IconButton></Tooltip>
      </Stack>
      {alertTarget?.type === 'owner' && <DialogContent sx={{ pt: 2 }}>
        <TextField fullWidth multiline minRows={2} label="Recipient email addresses" value={ownerAddresses}
          disabled={saving} onChange={e => setOwnerAddresses(e.target.value)} error={Boolean(invalidRecipient)}
          helperText={invalidRecipient ? `Check this address: ${invalidRecipient}` : 'Separate addresses with commas or new lines. Each recipient receives a separate report.'} />
      </DialogContent>}
      <DialogActions disableSpacing sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1.5, p: 2.5,
        '& .MuiIconButton-root': { width: '100%', height: 68, borderRadius: '14px', border: '1px solid', borderColor: 'rgba(0,0,0,.08)' },
        '& .MuiSvgIcon-root': { fontSize: 32 },
        '& .Mui-focusVisible': { outline: '3px solid', outlineOffset: 2 } }}>
        <Tooltip title="Send WhatsApp alert"><span>
          <IconButton aria-label="Send WhatsApp alert" disabled={saving} onClick={() => { setAlertTarget(null); whatsAppNotice(); }}
            sx={{ bgcolor: '#ddf6e9', color: '#146b46', '&:hover': { bgcolor: '#c7eed9' } }}>
            <WhatsApp />
          </IconButton>
        </span></Tooltip>
        <Tooltip title="Send email alert"><span>
          <IconButton aria-label="Send email alert" disabled={saving || (alertTarget?.type === 'owner' && (!recipients.length || Boolean(invalidRecipient)))} onClick={() => sendAlert('email')}
            sx={{ bgcolor: '#ebe6ff', color: '#5636b5', '&:hover': { bgcolor: '#ded5ff' } }}>
            <EmailOutlined />
          </IconButton>
        </span></Tooltip>
      </DialogActions>
    </Dialog>
    <PageHeader
      title={tab === 1 ? 'Alert delivery history' : tab === 2 ? 'BD Recovery Settings' : 'BD Recovery'}
      description={tab === 1 ? 'Review student and owner notifications, delivery channels, and retry failed alerts.' : tab === 2 ? 'Manage reminder delivery and payment details.' : 'Track candidate payments, manage monthly reminders, and review delivery history.'}
      action={tab === 0 ? (
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end' }}>
          {isAdmin && <Button onClick={showActivity}>Candidate activity</Button>}
          {readOnly && <Chip icon={<LockOutlined />} label="Read only" />}
          {!isAdmin && canWrite && <Chip label="Read/Write Access" color="success" variant="outlined" />}
          {canAlert && <>
            <Tooltip title="Send reminders"><span><IconButton aria-label="Send reminders" onClick={() => setAlertTarget({ type: 'students' })} disabled={saving} sx={{ width: 48, height: 48, color: 'primary.main', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}><NotificationsActive /></IconButton></span></Tooltip>
            <Tooltip title="Send owner summary"><span><IconButton aria-label="Send owner summary" onClick={() => { setOwnerAddresses([settings.ownerEmail, 'swadatkar@gmail.com'].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(', ')); setAlertTarget({ type: 'owner' }); }} disabled={saving} sx={{ width: 48, height: 48, color: 'primary.main', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}><EmailOutlined /></IconButton></span></Tooltip>
          </>}
          {canWrite && <><Tooltip title="Import Excel"><IconButton aria-label="Import Excel" onClick={() => setImportOpen(true)} sx={{ width: 48, height: 48, color: 'primary.main', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}><UploadFile /></IconButton></Tooltip>
          <Tooltip title="Add candidate"><IconButton aria-label="Add candidate" onClick={() => openForm()} sx={{ width: 48, height: 48, color: '#fff', bgcolor: 'primary.main', boxShadow: '0 8px 20px rgba(100,45,255,.25)', '&:hover': { bgcolor: 'primary.dark' } }}><Add /></IconButton></Tooltip></>}
          <Tooltip title="Download Excel"><span><IconButton aria-label="Download Excel" disabled={Boolean(exporting)} onClick={downloadExcel} sx={{ width: 48, height: 48, color: '#0f766e', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}><Download /></IconButton></span></Tooltip>
          <Tooltip title="Download PDF"><span><IconButton aria-label="Download PDF" disabled={Boolean(exporting)} onClick={downloadPdf} sx={{ width: 48, height: 48, color: '#be123c', border: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}><PictureAsPdf /></IconButton></span></Tooltip>
        </Stack>
      ) : tab === 1 ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Button size="small" variant="outlined" startIcon={<Download />} disabled={Boolean(exporting) || !logs.length} onClick={downloadExcel}>Excel</Button>
          <Button size="small" variant="outlined" color="error" startIcon={<PictureAsPdf />} disabled={Boolean(exporting) || !logs.length} onClick={downloadPdf}>PDF</Button>
        </Stack>
      ) : null}
    />
    {readOnly && <Alert severity="info" sx={{ mb: 2 }}>This account has read-only access to BD Recovery. You can add follow-up remarks.</Alert>}
    {tab === 0 && <Paper sx={{ p: { xs: 1.25, sm: 2 }, minWidth: 0, borderRadius: 3, background: (theme) => theme.palette.mode === 'light' ? 'linear-gradient(135deg, rgba(255,255,255,.88), rgba(239,246,255,.82))' : undefined, bgcolor: 'background.paper', borderColor: 'rgba(148,163,184,.22)' }}>
      <Box sx={{ display: 'grid', gap: 1.5, mb: 2, minWidth: 0 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'minmax(0,1.55fr) minmax(280px,1fr)' }, alignItems: 'end', gap: { xs: 1.25, sm: 1.5 }, minWidth: 0 }}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.65, gap: 1 }}><Typography variant="caption" sx={{ ml: 0.25, color: 'text.secondary', fontWeight: 750 }}>Reporting period</Typography><Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>{selectedRange.selectedFrom && selectedRange.selectedTo ? `${selectedRange.selectedFrom} – ${selectedRange.selectedTo}` : 'All selected dates'} · {meta.total.toLocaleString('en-IN')} candidates</Typography></Stack>
            <ToggleButtonGroup exclusive size="small" value={period} onChange={(_event, value) => { if (value) setPeriod(value); }} aria-label="Selected candidate reporting period" sx={{ display: 'inline-flex', flexWrap: 'nowrap', width: '100%', maxWidth: '100%', overflowX: 'auto', whiteSpace: 'nowrap', bgcolor: 'action.hover', borderRadius: 2.5, '& .MuiToggleButton-root': { flex: '0 0 auto', px: { xs: 0.85, sm: 1.1 }, py: 0.8, whiteSpace: 'nowrap', textTransform: 'none', fontSize: 12, fontWeight: 700, border: 0, color: 'text.secondary', '&.Mui-selected': { color: '#fff', bgcolor: 'primary.main', boxShadow: '0 4px 12px rgba(100,45,255,.24)', '&:hover': { bgcolor: 'primary.dark' } } } }}>{[['today','Today'],['yesterday','Yesterday'],['last7','Last 7 days'],['last30','Last 30 days'],['thisMonth','This month'],['lastMonth','Last month'],['thisYear','This year'],['all','All time'],['custom','Custom']].map(([value,label]) => <ToggleButton key={value} value={value}>{label}</ToggleButton>)}</ToggleButtonGroup>
          </Box>
          {compactSearch && !searchOpen ? (
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', minWidth: 0 }}>
              <Tooltip title="Search candidates"><IconButton onClick={() => setSearchOpen(true)} aria-label="Open candidate search" sx={{ width: 50, height: 50, border: '1px solid', borderColor: 'divider', borderRadius: 3, color: 'primary.main', bgcolor: 'background.paper', '&:hover': { bgcolor: 'action.hover' } }}><SearchRounded /></IconButton></Tooltip>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, width: '100%', '& .MuiAutocomplete-root': { minWidth: 0, flex: 1 }, '& .MuiInputBase-root': { minHeight: 50, borderRadius: 3, bgcolor: 'background.paper' }, '& .MuiOutlinedInput-root': { pr: '9px !important' } }}>
              <Autocomplete freeSolo options={items} inputValue={filters.search} getOptionLabel={(option) => typeof option === 'string' ? option : [option.name, option.surname].filter((part) => part && part.toUpperCase() !== 'NA').join(' ') || option.mobile || 'NA'} onInputChange={(_event, value) => setFilters((current) => ({ ...current, search: value }))} onChange={(_event, value) => { if (value && typeof value !== 'string') setFilters((current) => ({ ...current, search: [value.name, value.surname].filter((part) => part && part.toUpperCase() !== 'NA').join(' ') || value.mobile || '' })); }} noOptionsText={filters.search ? 'No matching candidates' : 'Start typing a name or mobile'} renderOption={(props, option) => <Box component="li" {...props} key={option._id}><Box sx={{ minWidth: 0 }}><Typography variant="body2" fontWeight={700}>{[option.name, option.surname].filter((part) => part && part.toUpperCase() !== 'NA').join(' ') || 'NA'}</Typography><Typography variant="caption" color="text.secondary">{option.mobile} · {option.company || 'NA'}</Typography></Box></Box>} renderInput={(params) => <TextField {...params} size="small" fullWidth placeholder="Search by name or mobile number" InputProps={{ ...params.InputProps, startAdornment: <><InputAdornment position="start"><SearchRounded fontSize="small" color="primary" /></InputAdornment>{params.InputProps?.startAdornment}</> }} /> } />
              {compactSearch && <Tooltip title="Close search"><IconButton onClick={() => setSearchOpen(false)} aria-label="Close candidate search" sx={{ color: 'text.secondary' }}><CloseRounded /></IconButton></Tooltip>}
            </Box>
          )}
        </Box>
        <Box sx={{ display: { xs: 'grid', lg: 'flex' }, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2,minmax(0,1fr))' }, flexWrap: { xs: 'wrap', lg: 'nowrap' }, gap: { xs: 1.25, sm: 1.5 }, alignItems: 'center', minWidth: 0, overflowX: { xs: 'visible', lg: 'auto' }, overflowY: 'hidden', pb: { lg: 0.5 }, scrollbarWidth: 'thin', '& > *': { minWidth: 0 } }}>
          {filterField('Technology', LayersOutlined, <TextField size="small" fullWidth select value={filters.technology || '__all__'} onChange={(e) => setFilters({ ...filters, technology: e.target.value === '__all__' ? '' : e.target.value })} sx={{ minWidth: 0, '& .MuiInputBase-root': { height: 40, borderRadius: 2.5, bgcolor: 'transparent', '& fieldset': { border: 0 } } }}><MenuItem value="__all__">All technologies</MenuItem>{technologies.map((x) => <MenuItem key={x._id || x.name} value={x.name}>{x.name}</MenuItem>)}</TextField>)}
          {filterField('Company', BusinessOutlined, <TextField size="small" fullWidth placeholder="All companies" value={filters.company} onChange={(e) => setFilters({ ...filters, company: e.target.value })} sx={{ minWidth: 0, '& .MuiInputBase-root': { height: 40, borderRadius: 2.5, bgcolor: 'transparent', '& fieldset': { border: 0 } } }} />)}
          {filterField('Status', MonitorHeartOutlined, <TextField size="small" fullWidth select value={filters.status || '__all__'} onChange={(e) => setFilters({ ...filters, status: e.target.value === '__all__' ? '' : e.target.value })} sx={{ minWidth: 0, '& .MuiInputBase-root': { height: 40, borderRadius: 2.5, bgcolor: 'transparent', '& fieldset': { border: 0 } } }}><MenuItem value="__all__">All statuses</MenuItem>{['Pending','Partially Paid','Paid','Overdue'].map((x) => <MenuItem key={x} value={x}>{x}</MenuItem>)}</TextField>)}
          {filterField('Due date', CalendarMonthOutlined, <TextField size="small" fullWidth type="date" value={filters.dueDate} onChange={(e) => setFilters({ ...filters, dueDate: e.target.value })} sx={{ minWidth: 0, '& .MuiInputBase-root': { height: 40, borderRadius: 2.5, bgcolor: 'transparent', '& fieldset': { border: 0 } } }} slotProps={{ input: { 'aria-label': 'Filter by due date' } }} />)}
          {filterField('Sort order', SwapVertRounded, <TextField size="small" fullWidth select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} sx={{ minWidth: 0, '& .MuiInputBase-root': { height: 40, borderRadius: 2.5, bgcolor: 'transparent', '& fieldset': { border: 0 } } }}><MenuItem value="updated_newest">Latest updated</MenuItem><MenuItem value="updated_oldest">Oldest updated</MenuItem><MenuItem value="newest">Newest first</MenuItem><MenuItem value="oldest">Oldest first</MenuItem><MenuItem value="name_asc">Name A–Z</MenuItem><MenuItem value="name_desc">Name Z–A</MenuItem></TextField>)}
          {hasActiveFilters && <Button size="small" variant="text" onClick={() => { setFilters({ search: '', technology: '', company: '', status: '', dueDate: '' }); setPeriod('all'); setSortOrder('updated_newest'); setCustomRange({ from: '', to: '' }); }} sx={{ flex: '0 0 auto', minHeight: 42, fontWeight: 700, whiteSpace: 'nowrap' }}>Clear</Button>}
        </Box>
        {period === 'custom' && <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ maxWidth: 420, ml: { lg: 'auto' } }}><TextField size="small" type="date" label="From date" value={customRange.from} onChange={(event) => setCustomRange((range) => ({ ...range, from: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} /><TextField size="small" type="date" label="To date" value={customRange.to} onChange={(event) => setCustomRange((range) => ({ ...range, to: event.target.value }))} slotProps={{ inputLabel: { shrink: true } }} /></Stack>}
      </Box>
    {error ? <EmptyState error={error} onRetry={load} /> : loading ? <Box sx={{ display: 'grid', placeItems: 'center', p: 5 }}><CircularProgress /></Box> : !items.length ? <EmptyState title="No recovery candidates" description="Add a candidate to begin tracking payments." /> : <Box className="bd-candidates" sx={{ bgcolor: 'background.paper', borderColor: 'divider', '--bd-line': theme => theme.palette.divider, '--bd-muted': theme => theme.palette.text.secondary, '--bd-accent': theme => theme.palette.primary.main, '--bd-tint': theme => theme.palette.action.hover }}>
      <Table size="small" aria-label="Recovery candidates">
        <TableHead><TableRow>{['Candidate', 'Placement', 'Collections', 'Payment status', 'Actions'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>{items.map(x => {
          const fullName = [x.name, x.surname].filter(part => part && part.toUpperCase() !== 'NA').join(' ') || 'NA';
          const progress = x.totalAmount > 0 ? Math.max(0, Math.min(100, 100 * x.paidAmount / x.totalAmount)) : 0;
          return <TableRow hover key={x._id}>
            <TableCell><strong>{fullName}</strong><small>{x.mobile}</small><small>{x.email || '—'}</small></TableCell>
            <TableCell><span className="bd-mobile-label">Placement</span><strong>{x.company}</strong><small>{x.technology}</small><small>Selected {displayDate(x.selectedDate)}</small></TableCell>
            <TableCell><span className="bd-mobile-label">Collections</span><strong>{money(x.paidAmount)} <span className="bd-total">of {money(x.totalAmount)}</span></strong>
              <div className="bd-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></div><small>{money(x.pendingAmount)} pending</small></TableCell>
            <TableCell><Chip variant="outlined" size="small" label={x.status} color={x.status === 'Paid' ? 'success' : x.status === 'Overdue' ? 'error' : 'warning'} /><small>Due {displayDate(x.dueDate)}</small></TableCell>
            <TableCell><div className="bd-actions">
              <Tooltip title={`Follow-ups (${x.remarks?.length || 0})`}><IconButton aria-label={`Follow-ups for ${fullName}`} onClick={() => { setCurrent(x); setRemark(''); setDialog('remarks'); }}><ChatBubbleOutlined /></IconButton></Tooltip>
              <Tooltip title="Installments"><IconButton aria-label="Installments" onClick={() => { setCurrent(x); setPayment({ amount: '', note: '' }); setDialog('payment'); }}><Payments /></IconButton></Tooltip>
              {canWrite && <Tooltip title="Edit candidate"><IconButton aria-label="Edit candidate" onClick={() => openForm(x)}><Edit /></IconButton></Tooltip>}
              {canAlert && <Tooltip title="Send reminder"><IconButton aria-label={`Send reminder to ${fullName}`} onClick={() => setAlertTarget({ type: 'students', candidateId: x._id })}><NotificationsActive /></IconButton></Tooltip>}
              {(canAlert || canWrite) && (
                <Tooltip title={x.dueDateAlertEnabled ? `Auto-alert ON (Due ${displayDate(x.dueDate)}) — Click to disable` : `Auto-alert OFF — Click to send automatic email on ${displayDate(x.dueDate)}`}>
                  <IconButton
                    aria-label={`Toggle due-date auto-alert for ${fullName}`}
                    color={x.dueDateAlertEnabled ? 'primary' : 'default'}
                    onClick={() => toggleDueAlert(x)}
                    sx={x.dueDateAlertEnabled ? { bgcolor: 'rgba(100, 45, 255, 0.12)' } : undefined}
                  >
                    {x.dueDateAlertEnabled ? <AlarmOn /> : <AlarmOff />}
                  </IconButton>
                </Tooltip>
              )}
              {canWrite && <Tooltip title="Delete candidate"><IconButton aria-label={`Delete ${fullName}`} color="error" onClick={() => setDeleteCandidate(x)}><DeleteOutlined /></IconButton></Tooltip>}
            </div></TableCell>
          </TableRow>;
        })}</TableBody>
      </Table><TablePagination component="div" count={meta.total} page={meta.page - 1} rowsPerPage={meta.limit} rowsPerPageOptions={[10,20,50,{ value: -1, label: 'All' }]} onPageChange={(_e,p) => load(p + 1)} onRowsPerPageChange={(e) => setMeta((m) => ({ ...m, page: 1, limit: Number(e.target.value) }))} /></Box>}</Paper>}
    {tab === 1 && <Paper sx={{ p: { xs: 1, sm: 2 }, minWidth: 0, borderRadius: 3 }}>{logs.length ? <TableContainer sx={{ overflowX: 'auto' }}><Table size="small" sx={{ minWidth: { xs: 760, md: 920 }, '& .MuiTableCell-root': { px: { xs: 1, sm: 1.5 }, py: 1.25, verticalAlign: 'top' }, '& .MuiTableHead-root .MuiTableCell-root': { bgcolor: 'action.hover', fontSize: 11, fontWeight: 750, letterSpacing: '.04em', whiteSpace: 'nowrap' } }}><TableHead><TableRow><TableCell sx={{ width: 170 }}>Recipient</TableCell><TableCell sx={{ width: 130 }}>Type</TableCell><TableCell sx={{ width: 175 }}>When</TableCell><TableCell sx={{ width: 100 }}>Channel</TableCell><TableCell sx={{ width: 300 }}>Message</TableCell><TableCell sx={{ width: 90 }}>Status</TableCell><TableCell sx={{ width: 90 }} /></TableRow></TableHead><TableBody>{logs.map((x) => <TableRow key={x._id} hover><TableCell sx={{ overflowWrap: 'anywhere' }}>{x.recipient}</TableCell><TableCell>{x.type}</TableCell><TableCell>{new Date(x.sentAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</TableCell><TableCell><Chip size="small" variant="outlined" label={x.channel} /></TableCell><TableCell sx={{ width: 300, maxWidth: 300 }}><Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', overflowWrap: 'anywhere' }}>{x.message}</Typography><Button size="small" onClick={() => setSelectedLog(x)} sx={{ mt: 0.25, px: 0, minWidth: 0 }}>View message</Button></TableCell><TableCell><Chip size="small" label={x.status} color={x.status === 'Sent' ? 'success' : 'error'} /></TableCell><TableCell>{x.status === 'Failed' && canAlert && <Button size="small" onClick={() => x.channel === 'whatsapp' ? whatsAppNotice() : retry(x._id)}>Retry</Button>}</TableCell></TableRow>)}</TableBody></Table></TableContainer> : <EmptyState title="No alerts sent yet" description="Manual and scheduled deliveries will appear here." />}</Paper>}
    {tab === 2 && isAdmin && <Paper sx={{ p: { xs: 2, sm: 3 }, width: '100%', maxWidth: 760, boxSizing: 'border-box' }}><Typography variant="h6" sx={{ mb: 2 }}>BD Recovery settings</Typography><Stack spacing={2}><TextField fullWidth label="Owner email" type="email" value={settings.ownerEmail || ''} onChange={(e) => setSettings({ ...settings, ownerEmail: e.target.value })} /><TextField fullWidth label="Owner mobile (10 digits)" value={settings.ownerMobile || ''} onChange={(e) => setSettings({ ...settings, ownerMobile: e.target.value })} /><TextField fullWidth label="UPI-linked mobile number (10 digits)" type="tel" value={settings.paymentMobile || ''} onChange={(e) => setSettings({ ...settings, paymentMobile: e.target.value })} />
      <TextField fullWidth label="Payment UPI ID" value={settings.paymentUpi || ''} helperText="Enter a UPI ID, a UPI-linked mobile number, or both for candidate reminders." onChange={(e) => setSettings({ ...settings, paymentUpi: e.target.value })} />
      <Stack direction="row" alignItems="center" spacing={1}>
        <FormControlLabel sx={{ flex: 1 }} control={<Switch checked={Boolean(settings.autoReminders)} onChange={(e) => setSettings({ ...settings, autoReminders: e.target.checked })} />} label="Send monthly email reminders" />
        <IconButton aria-label="Monthly alert setup details" color="primary"
          onClick={() => enqueueSnackbar('Monthly emails go to candidates with pending payments and the owner. Save your schedule to apply it.', { variant: 'info', autoHideDuration: 3000, preventDuplicate: true })}>
          <InfoOutlined />
        </IconButton>
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
        <TextField select fullWidth label="Day of month" value={settings.reminderDay}
          helperText={settings.reminderDay > 28 ? 'Shorter months use the last day.' : undefined}
          onChange={e => setSettings({ ...settings, reminderDay: Number(e.target.value) })}>
          {Array.from({ length: 31 }, (_, i) => <MenuItem key={i + 1} value={i + 1}>{i + 1}</MenuItem>)}
        </TextField>
        <TextField fullWidth type="time" label="Send time (IST)" value={settings.reminderTime}
          slotProps={{ inputLabel: { shrink: true } }} onChange={e => setSettings({ ...settings, reminderTime: e.target.value })} />
      </Stack>
      <Button variant="contained" onClick={saveSettings} disabled={saving || !settings.reminderTime} sx={{ alignSelf: 'flex-start' }}>Save settings</Button></Stack></Paper>}
    <Dialog open={dialog === 'remarks'} onClose={saving ? undefined : () => setDialog('')} fullWidth maxWidth="sm">
      <DialogTitle>Follow-ups · {current?.name} {current?.surname}</DialogTitle>
      <DialogContent dividers>
        {current?.remarks?.length ? <ol>{[...current.remarks].reverse().map(entry => <li key={entry._id}>
          <Typography variant="subtitle2">{actorLabel(entry.author, entry.authorRole)} · {new Date(entry.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST</Typography>
          <Typography sx={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{entry.text}</Typography>
        </li>)}</ol> : <Typography sx={{ mb: 2 }}>No follow-ups yet.</Typography>}
        <TextField fullWidth multiline label="Follow-up remark" value={remark} disabled={saving} inputProps={{ maxLength: 1000 }} onChange={event => setRemark(event.target.value)} />
      </DialogContent>
      <DialogActions><Button disabled={saving} onClick={() => setDialog('')}>Close</Button><Button disabled={saving || !remark.trim()} onClick={saveRemark}>Add remark</Button></DialogActions>
    </Dialog>
    <Dialog open={dialog === 'activity' && isAdmin} onClose={() => setDialog('')} fullWidth maxWidth="md">
      <DialogTitle>Candidate activity</DialogTitle>
      <DialogContent dividers>{activity.length ? <Table size="small"><TableHead><TableRow>{['Date and time (IST)', 'Candidate', 'User', 'Action'].map(label => <TableCell key={label}>{label}</TableCell>)}</TableRow></TableHead>
        <TableBody>{activity.map((event, index) => <TableRow key={index}><TableCell>{new Date(event.at).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</TableCell><TableCell>{event.candidate}</TableCell><TableCell>{event.actor || 'Unavailable'}</TableCell><TableCell>{event.action}{event.text && <Typography variant="body2">{event.text}</Typography>}</TableCell></TableRow>)}</TableBody>
      </Table> : <Typography>No candidate activity yet.</Typography>}</DialogContent>
      <DialogActions><Button onClick={() => setDialog('')}>Close</Button></DialogActions>
    </Dialog>
    <Dialog open={dialog === 'candidate'} onClose={() => setDialog('')} fullWidth maxWidth="sm">
      <DialogTitle>{current ? 'Edit candidate' : 'Add recovery candidate'}</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' }, gap: 2, py: 1 }}>
          {candidateField('name', 'Name')}
          {candidateField('surname', 'Surname')}
          {candidateField('mobile', '10-digit mobile', 'tel', { maxLength: 10 })}
          {candidateField('email', 'Email', 'email')}
          <Autocomplete options={[...technologies.map(item => item.name), 'Other']}
            value={otherTechnology ? 'Other' : form.technology || null}
            onChange={(_event, value) => {
              setOtherTechnology(value === 'Other');
              setForm(previous => ({ ...previous, technology: value === 'Other' ? '' : value || '' }));
            }}
            renderInput={params => <TextField {...params} required label="Technology" placeholder="Search technologies" />} />
          {otherTechnology && <TextField autoFocus fullWidth required label="Enter technology" value={form.technology}
            slotProps={{ htmlInput: { maxLength: 100 } }}
            onChange={event => setForm(previous => ({ ...previous, technology: event.target.value }))} />}
          {candidateField('company', 'Selected company')}
          {candidateField('selectedDate', 'Selected date', 'date')}
          {candidateField('dueDate', 'Due date', 'date')}
          {candidateField('totalAmount', 'Total amount', 'number', { min: 0, step: 'any' })}
          {current ? <TextField label="Next installment (₹)" type="number" value={installment} onChange={event => setInstallment(event.target.value)} inputProps={{ min: 0.01, step: '0.01' }} /> : candidateField('advancePaidAmount', 'First installment (₹)', 'number', { min: 0, step: '0.01' })}
          {current && <PaymentHistory candidate={current} canEdit={canWrite} maxTotal={Number(form.totalAmount || 0)} onUpdate={updateInstallment} onDelete={deleteInstallment} busy={saving} />}
          <Typography variant="body2" color="text.secondary" sx={{ gridColumn: '1 / -1' }}>
            Total paid: {money(paidAfterSave)} · Pending: {money(Number(form.totalAmount || 0) - paidAfterSave)}
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setDialog('')}>Cancel</Button>
        <Button variant="contained" onClick={saveCandidate} disabled={saving}>{saving ? 'Saving…' : 'Save'}</Button>
      </DialogActions>
    </Dialog>
    <Dialog open={dialog === 'payment'} onClose={() => setDialog('')} fullWidth maxWidth="xs"><DialogTitle>Installments · {current?.name} {current?.surname}</DialogTitle><DialogContent><Stack spacing={2} sx={{ pt: 1 }}><Typography>Pending amount: {money(current?.pendingAmount)}</Typography><PaymentHistory candidate={current} canEdit={canWrite} maxTotal={current?.totalAmount} onUpdate={updateInstallment} onDelete={deleteInstallment} busy={saving} />{canWrite && current?.pendingAmount > 0 && <><TextField label="Payment amount" type="number" value={payment.amount} onChange={(e) => setPayment({ ...payment, amount: e.target.value })} inputProps={{ min: 0.01, max: current?.pendingAmount, step: 'any' }} required /><TextField label="Note (optional)" value={payment.note} onChange={(e) => setPayment({ ...payment, note: e.target.value })} multiline /></>}</Stack></DialogContent><DialogActions><Button onClick={() => setDialog('')}>Close</Button>{canWrite && current?.pendingAmount > 0 && <Button variant="contained" onClick={recordPayment} disabled={saving}>Save installment</Button>}</DialogActions></Dialog>
    <Dialog open={Boolean(selectedLog)} onClose={() => setSelectedLog(null)} fullWidth maxWidth="sm"><DialogTitle>Alert message</DialogTitle><DialogContent><Stack spacing={1} sx={{ pt: 0.5 }}><Typography variant="body2" color="text.secondary">{selectedLog?.type} · {selectedLog?.channel} · {selectedLog ? new Date(selectedLog.sentAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : ''}</Typography><Paper variant="outlined" sx={{ p: 2, maxHeight: '55vh', overflowY: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', borderRadius: 2 }}>{selectedLog?.message}</Paper></Stack></DialogContent><DialogActions><Button onClick={() => setSelectedLog(null)}>Close</Button></DialogActions></Dialog>
    <RecoveryImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImported={load} />
    <ConfirmDialog open={Boolean(deleteCandidate)} title="Delete recovery candidate?" message={`${deleteCandidate?.name || 'This candidate'} will be removed from BD Recovery. Their activity history will remain available to admins.`} confirmLabel="Delete candidate" busy={deleting} onClose={() => setDeleteCandidate(null)} onConfirm={removeCandidate} />
  </Box>;
}
