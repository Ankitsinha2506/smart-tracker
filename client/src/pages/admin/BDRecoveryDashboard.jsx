import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AccountBalanceWalletOutlined,
  ArrowForward,
  AssessmentOutlined,
  BusinessOutlined,
  CheckCircleOutlined,
  CurrencyRupee,
  Download,
  EmailOutlined,
  EventAvailable,
  GroupsOutlined,
  NotificationsNoneRounded,
  Payments,
  PersonAddAlt1,
  PictureAsPdf,
  SettingsOutlined,
  TimelineOutlined,
  TrendingUp,
  WarningAmber,
  WhatsApp,
} from '@mui/icons-material';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material';
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useSnackbar } from 'notistack';
import { useAuth } from '../../app/AuthContext.jsx';
import { useApplicationRefresh } from '../../app/applicationRefresh.js';
import { apiClient, getApiError } from '../../services/apiClient.js';
import { exportBDRecoveryExcel } from '../../utils/excelExport.js';

const colors = ['#7546ff', '#4d65e8', '#08a6a2', '#efa51a', '#e95670', '#8057d9'];
const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const dateLabel = (value) =>
  value
    ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })
    : '—';
const timeLabel = (value) =>
  value
    ? new Date(value).toLocaleString('en-IN', {
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Kolkata',
      })
    : '—';

const getGreeting = () => {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', hourCycle: 'h23' }).format(
      new Date(),
    ),
  );
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
};

const panel = {
  p: { xs: 2, sm: 2.5 },
  minWidth: 0,
  height: '100%',
  borderRadius: 3.5,
  border: '1px solid',
  borderColor: 'divider',
  backgroundImage: 'none',
  boxShadow: '0 10px 30px rgba(21,52,86,.055)',
};

const statusRows = [
  { key: 'paidCandidates', label: 'Paid', color: '#24a879', tint: '#e7f7f0' },
  { key: 'pendingCandidates', label: 'Pending', color: '#4d65e8', tint: '#edf0ff' },
  { key: 'partiallyPaid', label: 'Partially Paid', color: '#efa51a', tint: '#fff5e5' },
  { key: 'overdue', label: 'Overdue', color: '#e95670', tint: '#fff0f2' },
];

export function BDRecoveryDashboard() {
  const theme = useTheme();
  const darkMode = theme.palette.mode === 'dark';
  const { user } = useAuth();
  const { enqueueSnackbar } = useSnackbar();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState('');
  const [reminderChannel, setReminderChannel] = useState('');
  const [sendingReminder, setSendingReminder] = useState(false);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [paymentCandidateId, setPaymentCandidateId] = useState('');
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [savingPayment, setSavingPayment] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await apiClient.get('/bd-recovery', { params: { page: 1, limit: 100 } });
      setData(response.data.data);
      setError('');
    } catch (requestError) {
      setError(getApiError(requestError));
    } finally {
      setLoading(false);
    }
  }, []);

  useApplicationRefresh(load);
  useEffect(() => {
    load();
  }, [load]);

  const candidates = data?.items || [];
  const totals = data?.totals || {};
  const months = data?.monthlyTrend || [];
  const upcomingDue = data?.upcomingDue || [];
  const recentPayments = data?.recentPayments || [];
  const topDefaulters = data?.topDefaulters || [];
  const recentActivity = data?.recentActivity || [];
  const technologyBreakdown = data?.technologyBreakdown || [];
  const companyBreakdown = data?.companyBreakdown || [];

  const collectionRate = totals.total ? Math.round((totals.paid / totals.total) * 100) : 0;
  const candidateCount = Number(data?.total || 0);
  const collectedThisMonth = Number(totals.collectedThisMonth || 0);
  const collectedLastMonth = Number(totals.collectedLastMonth || 0);
  const monthDelta =
    collectedLastMonth > 0
      ? Math.round(((collectedThisMonth - collectedLastMonth) / collectedLastMonth) * 100)
      : null;

  const maxTechnologyPending = Math.max(1, ...technologyBreakdown.map((item) => item.pending));
  const maxCompanyPending = Math.max(1, ...companyBreakdown.map((item) => item.pending));
  const recoveryMix = [
    { name: 'Collected', value: Number(totals.paid || 0) },
    { name: 'Pending', value: Number(totals.pending || 0) },
  ];
  const statusPieData = statusRows
    .map((row) => ({ name: row.label, value: Number(totals[row.key] || 0), color: row.color }))
    .filter((row) => row.value > 0);

  const canWrite = user?.role === 'admin' || user?.recoveryAccess === 'read_write';
  const selectedPaymentCandidate = candidates.find((item) => item._id === paymentCandidateId);
  const pendingCount =
    Number(totals.pendingCandidates || 0) + Number(totals.partiallyPaid || 0) + Number(totals.overdue || 0);

  const handleDownloadExcel = async () => {
    try {
      setExporting('excel');
      const response = await apiClient.get('/bd-recovery', { params: { page: 1, limit: -1 } });
      await exportBDRecoveryExcel({
        items: response.data.data.items || [],
        filterSummary: 'Full BD Recovery Portfolio',
      });
      enqueueSnackbar('BD Recovery Excel downloaded.', { variant: 'success' });
    } catch (requestError) {
      enqueueSnackbar(getApiError(requestError, 'Failed to export Excel'), { variant: 'error' });
    } finally {
      setExporting('');
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setExporting('pdf');
      const response = await apiClient.get('/bd-recovery/export/pdf', { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `bd-recovery-report-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(link);
      enqueueSnackbar('BD Recovery PDF downloaded.', { variant: 'success' });
    } catch (requestError) {
      enqueueSnackbar(getApiError(requestError, 'Failed to export PDF'), { variant: 'error' });
    } finally {
      setExporting('');
    }
  };

  const sendStudentReminder = async () => {
    if (!reminderChannel) return;
    try {
      setSendingReminder(true);
      const response = await apiClient.post('/bd-recovery/alerts', { type: 'students', channel: reminderChannel });
      const sent = (response.data.data || []).filter((item) => item.status === 'Sent').length;
      const failed = (response.data.data || []).length - sent;
      enqueueSnackbar(
        `Reminder run complete: ${sent} sent${failed ? `, ${failed} failed` : ''}. Review Alert Log for details.`,
        { variant: failed ? 'warning' : 'success' },
      );
      setReminderChannel('');
      await load();
    } catch (requestError) {
      enqueueSnackbar(getApiError(requestError), { variant: 'error' });
    } finally {
      setSendingReminder(false);
    }
  };

  const recordQuickPayment = async () => {
    const amount = Number(paymentAmount);
    if (
      !selectedPaymentCandidate ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > selectedPaymentCandidate.pendingAmount
    ) {
      enqueueSnackbar('Choose a candidate and enter an amount within their pending balance.', { variant: 'error' });
      return;
    }
    try {
      setSavingPayment(true);
      await apiClient.post(`/bd-recovery/${selectedPaymentCandidate._id}/payments`, { amount, note: paymentNote });
      enqueueSnackbar('Payment recorded successfully.', { variant: 'success' });
      setPaymentOpen(false);
      setPaymentCandidateId('');
      setPaymentAmount('');
      setPaymentNote('');
      await load();
    } catch (requestError) {
      enqueueSnackbar(getApiError(requestError), { variant: 'error' });
    } finally {
      setSavingPayment(false);
    }
  };

  const firstName = (user?.name || 'Team').trim().split(/\s+/)[0];
  const metrics = [
    {
      label: 'Candidates',
      value: candidateCount.toLocaleString('en-IN'),
      note: 'In recovery portfolio',
      icon: <GroupsOutlined />,
      color: '#4161ed',
    },
    {
      label: 'Total Receivable',
      value: money(totals.total),
      note: 'Total placement fee',
      icon: <CurrencyRupee />,
      color: '#8057d9',
    },
    {
      label: 'Collected',
      value: money(totals.paid),
      note: `${collectionRate}% of receivable`,
      icon: <CheckCircleOutlined />,
      color: '#08a6a2',
    },
    {
      label: 'Pending',
      value: money(totals.pending),
      note: `${pendingCount} open accounts`,
      icon: <AccountBalanceWalletOutlined />,
      color: '#efa51a',
    },
    {
      label: 'Overdue',
      value: Number(totals.overdue || 0).toLocaleString('en-IN'),
      note: `${money(totals.overdueAmount)} overdue`,
      icon: <WarningAmber />,
      color: '#e95670',
    },
    {
      label: 'Recovery Score',
      value: `${collectionRate}%`,
      note: 'Overall collection rate',
      icon: <TrendingUp />,
      color: '#24a879',
    },
  ];

  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (Math.min(100, collectionRate) / 100) * ringCircumference;

  return (
    <Stack spacing={{ xs: 2, md: 2.5 }} sx={{ width: '100%', minWidth: 0 }}>
      {/* Hero Banner */}
      <Paper
        sx={{
          ...panel,
          p: { xs: 2.25, md: 3 },
          color: '#fff',
          border: 0,
          overflow: 'hidden',
          position: 'relative',
          background: 'linear-gradient(112deg,#15123d 0%,#5128c5 56%,#7546ff 100%)',
          '&::after': {
            content: '""',
            position: 'absolute',
            width: 340,
            height: 340,
            borderRadius: '50%',
            border: '44px solid rgba(255,255,255,.075)',
            right: -95,
            top: -195,
            pointerEvents: 'none',
          },
        }}
      >
        <Box
          sx={{
            position: 'relative',
            zIndex: 1,
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.35fr) auto auto' },
            gap: { xs: 2, md: 3 },
            alignItems: 'center',
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.75, flexWrap: 'wrap' }}>
              <Chip
                size="small"
                label="BD RECOVERY OVERVIEW"
                sx={{ color: '#e3ffff', bgcolor: 'rgba(255,255,255,.15)', fontWeight: 800, letterSpacing: '.075em' }}
              />
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.8)' }}>
                {new Date().toLocaleDateString('en-IN', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                  timeZone: 'Asia/Kolkata',
                })}
              </Typography>
            </Stack>
            <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-.02em' }}>
              {getGreeting()}, {firstName}
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255,255,255,.8)', mt: 0.25 }}>
              Collected This Month
            </Typography>
            <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', mt: 0.5, flexWrap: 'wrap' }}>
              <Typography variant="h3" sx={{ fontWeight: 900, letterSpacing: '-.04em', fontSize: { xs: 30, md: 38 } }}>
                {loading ? '—' : money(collectedThisMonth)}
              </Typography>
              {!loading && monthDelta !== null && (
                <Chip
                  size="small"
                  label={`${monthDelta >= 0 ? '+' : ''}${monthDelta}% vs last month`}
                  sx={{
                    bgcolor: monthDelta >= 0 ? 'rgba(36, 168, 121, 0.28)' : 'rgba(233, 86, 112, 0.32)',
                    color: '#fff',
                    fontWeight: 700,
                    border: '1px solid rgba(255,255,255,0.22)',
                  }}
                />
              )}
            </Stack>
          </Box>

          {/* Center Recovery Score Ring */}
          <Stack
            direction="row"
            spacing={2}
            sx={{
              alignItems: 'center',
              px: 2.25,
              py: 1.5,
              borderRadius: 3,
              bgcolor: 'rgba(255,255,255,.1)',
              backdropFilter: 'blur(12px)',
              border: '1px solid rgba(255,255,255,.16)',
            }}
          >
            <Box sx={{ position: 'relative', width: 96, height: 96, display: 'grid', placeItems: 'center' }}>
              <svg width="96" height="96" style={{ transform: 'rotate(-90deg)' }}>
                <circle cx="48" cy="48" r={ringRadius} stroke="rgba(255,255,255,.2)" strokeWidth="8" fill="none" />
                <circle
                  cx="48"
                  cy="48"
                  r={ringRadius}
                  stroke="#5efce8"
                  strokeWidth="8"
                  strokeLinecap="round"
                  fill="none"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={loading ? ringCircumference : ringOffset}
                />
              </svg>
              <Box sx={{ position: 'absolute', textAlign: 'center' }}>
                <Typography variant="h6" sx={{ fontWeight: 900, lineHeight: 1 }}>
                  {loading ? '—' : `${collectionRate}%`}
                </Typography>
                <Typography variant="caption" sx={{ fontSize: 10, color: 'rgba(255,255,255,.8)' }}>
                  Score
                </Typography>
              </Box>
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.78)', display: 'block' }}>
                Total Receivable
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 850 }}>
                {loading ? '—' : money(totals.total)}
              </Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,.85)' }}>
                Collected: {loading ? '—' : money(totals.paid)}
              </Typography>
            </Box>
          </Stack>

          {/* Actions */}
          <Stack direction={{ xs: 'row', lg: 'column' }} spacing={1} sx={{ flexWrap: 'wrap' }}>
            <Button
              component={Link}
              to="/bd-recovery"
              variant="contained"
              endIcon={<ArrowForward />}
              sx={{
                bgcolor: '#fff',
                color: '#3c1e9e',
                fontWeight: 800,
                borderRadius: 2.5,
                px: 2.2,
                '&:hover': { bgcolor: '#eef2ff' },
              }}
            >
              View Recovery
            </Button>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                startIcon={exporting === 'excel' ? <CircularProgress size={14} color="inherit" /> : <Download />}
                disabled={Boolean(exporting) || loading}
                onClick={handleDownloadExcel}
                sx={{
                  flex: 1,
                  color: '#fff',
                  borderColor: 'rgba(255,255,255,.35)',
                  borderRadius: 2,
                  '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,.1)' },
                }}
              >
                Excel
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={exporting === 'pdf' ? <CircularProgress size={14} color="inherit" /> : <PictureAsPdf />}
                disabled={Boolean(exporting) || loading}
                onClick={handleDownloadPdf}
                sx={{
                  flex: 1,
                  color: '#fff',
                  borderColor: 'rgba(255,255,255,.35)',
                  borderRadius: 2,
                  '&:hover': { borderColor: '#fff', bgcolor: 'rgba(255,255,255,.1)' },
                }}
              >
                PDF
              </Button>
            </Stack>
          </Stack>
        </Box>
      </Paper>

      {error && (
        <Alert severity="error" action={<Button color="inherit" onClick={load}>Retry</Button>}>
          {error}
        </Alert>
      )}

      {/* 6-Card KPI Strip */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'minmax(0,1fr)',
            sm: 'repeat(2,minmax(0,1fr))',
            md: 'repeat(3,minmax(0,1fr))',
            xl: 'repeat(6,minmax(0,1fr))',
          },
          gap: { xs: 1.25, md: 1.5 },
        }}
      >
        {metrics.map((metric) => (
          <Paper
            key={metric.label}
            sx={{
              ...panel,
              p: { xs: 1.5, sm: 2 },
              minHeight: 122,
              background: (t) =>
                t.palette.mode === 'light' ? `linear-gradient(145deg,#fff 0%,${metric.color}0a 100%)` : undefined,
            }}
          >
            <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" color="text.secondary" fontWeight={700}>
                  {metric.label}
                </Typography>
                <Typography
                  sx={{
                    mt: 0.75,
                    fontSize: { xs: 20, sm: 22 },
                    lineHeight: 1.15,
                    fontWeight: 850,
                    letterSpacing: '-.03em',
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {loading ? '—' : metric.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
                  {metric.note}
                </Typography>
              </Box>
              <Avatar sx={{ flexShrink: 0, width: 38, height: 38, bgcolor: `${metric.color}18`, color: metric.color, borderRadius: 2 }}>
                {metric.icon}
              </Avatar>
            </Stack>
          </Paper>
        ))}
      </Box>

      {/* Row 1: Monthly Trend + Collection Progress + Payment Status */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: 'minmax(0,1fr)', lg: 'repeat(2,minmax(0,1fr))', xl: 'repeat(12,minmax(0,1fr))' },
          gap: { xs: 1.5, md: 2 },
        }}
      >
        <Paper sx={{ ...panel, gridColumn: { lg: '1 / -1', xl: 'span 6' } }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: { xs: 18, sm: 20 }, fontWeight: 800 }}>Monthly Recovery Trend</Typography>
              <Typography variant="body2" color="text.secondary">
                Receivable vs Collected amount (Last 6 Months)
              </Typography>
            </Box>
            <Avatar sx={{ bgcolor: '#f0eaff', color: '#642dff', borderRadius: 2 }}>
              <AssessmentOutlined />
            </Avatar>
          </Stack>
          {loading ? (
            <Box sx={{ height: 250, display: 'grid', placeItems: 'center' }}>
              <CircularProgress />
            </Box>
          ) : (
            <Box sx={{ width: '100%', height: 250 }}>
              <ResponsiveContainer>
                <ComposedChart data={months} margin={{ left: 4, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" stroke={darkMode ? 'rgba(185,181,212,.18)' : '#d9e3ec'} />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: darkMode ? '#b9b5d4' : '#718096', fontSize: 12 }} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: darkMode ? '#b9b5d4' : '#718096', fontSize: 11 }}
                    tickFormatter={(value) =>
                      value >= 100000 ? `₹${(value / 100000).toFixed(1)}L` : value >= 1000 ? `₹${(value / 1000).toFixed(0)}k` : `₹${value}`
                    }
                  />
                  <RechartsTooltip
                    formatter={(value) => money(value)}
                    contentStyle={{
                      borderRadius: 12,
                      border: `1px solid ${darkMode ? 'rgba(185,181,212,.24)' : '#e2e8f0'}`,
                      backgroundColor: darkMode ? '#171936' : '#fff',
                      color: darkMode ? '#f7f5ff' : '#11132f',
                    }}
                  />
                  <Bar dataKey="receivable" name="Receivable" fill="#7546ff" radius={[7, 7, 0, 0]} maxBarSize={32} />
                  <Bar dataKey="collected" name="Collected" fill="#4d65e8" radius={[7, 7, 0, 0]} maxBarSize={32} />
                  <Line type="monotone" dataKey="collected" name="Collection Trend" stroke="#08a6a2" strokeWidth={2.5} dot={{ r: 3.5 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </Box>
          )}
        </Paper>

        <Paper sx={{ ...panel, gridColumn: { lg: 'span 1', xl: 'span 3' } }}>
          <Typography variant="h6" fontWeight={800}>
            Collection Progress
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Collected against total receivable
          </Typography>
          {loading ? (
            <Box sx={{ height: 225, display: 'grid', placeItems: 'center' }}>
              <CircularProgress />
            </Box>
          ) : (
            <Box sx={{ height: 195, position: 'relative', mt: 1 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={recoveryMix.filter((item) => item.value > 0)}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={80}
                    paddingAngle={3}
                    stroke="none"
                  >
                    <Cell fill="#24a879" />
                    <Cell fill={darkMode ? '#292d4d' : '#e2e8f0'} />
                  </Pie>
                  <RechartsTooltip
                    formatter={(value) => money(value)}
                    contentStyle={{
                      borderRadius: 12,
                      border: `1px solid ${darkMode ? 'rgba(185,181,212,.24)' : '#e2e8f0'}`,
                      backgroundColor: darkMode ? '#171936' : '#fff',
                      color: darkMode ? '#f7f5ff' : '#11132f',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center', pointerEvents: 'none' }}>
                <Typography variant="h4" fontWeight={850}>
                  {collectionRate}%
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Achieved
                </Typography>
              </Box>
            </Box>
          )}
          <Stack spacing={0.5} sx={{ mt: 0.5 }}>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary">Collected</Typography>
              <Typography variant="caption" fontWeight={750} color="success.main">{money(totals.paid)}</Typography>
            </Stack>
            <Stack direction="row" sx={{ justifyContent: 'space-between' }}>
              <Typography variant="caption" color="text.secondary">Pending</Typography>
              <Typography variant="caption" fontWeight={750} color="warning.main">{money(totals.pending)}</Typography>
            </Stack>
          </Stack>
        </Paper>

        <Paper sx={{ ...panel, gridColumn: { lg: 'span 1', xl: 'span 3' } }}>
          <Typography variant="h6" fontWeight={800}>
            Payment Status
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Candidates by current balance
          </Typography>
          {!loading && statusPieData.length > 0 && (
            <Box sx={{ height: 115, position: 'relative', mt: 0.5 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={statusPieData} dataKey="value" nameKey="name" innerRadius={34} outerRadius={50} paddingAngle={2} stroke="none">
                    {statusPieData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip />
                </PieChart>
              </ResponsiveContainer>
              <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center', textAlign: 'center', pointerEvents: 'none' }}>
                <Typography variant="subtitle1" fontWeight={850} sx={{ lineHeight: 1 }}>
                  {candidateCount}
                </Typography>
                <Typography variant="caption" sx={{ fontSize: 10 }} color="text.secondary">
                  Total
                </Typography>
              </Box>
            </Box>
          )}
          <Stack spacing={0.8} sx={{ mt: 1 }}>
            {statusRows.map((row) => {
              const count = Number(totals[row.key] || 0);
              const percentage = candidateCount ? Math.round((count / candidateCount) * 100) : 0;
              return (
                <Stack
                  key={row.key}
                  direction="row"
                  spacing={1}
                  sx={{
                    px: 1.15,
                    py: 0.7,
                    alignItems: 'center',
                    borderRadius: 2,
                    bgcolor: darkMode ? `${row.color}24` : row.tint,
                    border: '1px solid',
                    borderColor: darkMode ? `${row.color}42` : 'transparent',
                  }}
                >
                  <Box sx={{ width: 8, height: 8, flexShrink: 0, borderRadius: '50%', bgcolor: row.color }} />
                  <Typography variant="body2" sx={{ flex: 1, minWidth: 0, fontWeight: 650, fontSize: 12.5 }}>
                    {row.label}
                  </Typography>
                  <Typography variant="body2" fontWeight={800} sx={{ fontSize: 13 }}>
                    {count}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ minWidth: 34, textAlign: 'right' }}>
                    {percentage}%
                  </Typography>
                </Stack>
              );
            })}
          </Stack>
        </Paper>
      </Box>

      {/* Row 2: Company-wise Recovery + Technology-wise Pending + Activity Timeline */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'repeat(3,minmax(0,1fr))' },
          gap: { xs: 1.5, md: 2 },
        }}
      >
        <Paper sx={panel}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Avatar sx={{ bgcolor: '#e8f8f7', color: '#078c86', borderRadius: 2, width: 40, height: 40 }}>
              <BusinessOutlined fontSize="small" />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h6" fontWeight={800}>Company-wise Recovery</Typography>
              <Typography variant="caption" color="text.secondary">Top companies by pending balance</Typography>
            </Box>
            <Chip size="small" label={companyBreakdown.length} sx={{ fontWeight: 750, bgcolor: '#e8f8f7', color: '#078c86' }} />
          </Stack>
          {loading ? (
            <Box sx={{ minHeight: 200, display: 'grid', placeItems: 'center' }}><CircularProgress size={22} /></Box>
          ) : companyBreakdown.length ? (
            <Stack spacing={1.2}>
              {companyBreakdown.map((item, index) => {
                const ratio = item.receivable ? Math.round((item.collected / item.receivable) * 100) : 0;
                const barColor = colors[(index + 1) % colors.length];
                return (
                  <Box key={item.company}>
                    <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.4 }}>
                      <Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: '58%' }} title={item.company}>
                        {item.company}
                      </Typography>
                      <Typography variant="caption" fontWeight={750}>
                        {money(item.pending)} <Typography component="span" variant="caption" color="text.secondary">({ratio}% paid)</Typography>
                      </Typography>
                    </Stack>
                    <LinearProgress
                      variant="determinate"
                      value={Math.max(4, Math.min(100, (item.pending / maxCompanyPending) * 100))}
                      sx={{
                        height: 6,
                        borderRadius: 6,
                        bgcolor: 'action.hover',
                        '& .MuiLinearProgress-bar': { borderRadius: 6, bgcolor: barColor },
                      }}
                    />
                  </Box>
                );
              })}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              Company balances will appear when candidates are added.
            </Typography>
          )}
        </Paper>

        <Paper sx={panel}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Avatar sx={{ bgcolor: '#edf1ff', color: '#4d65e8', borderRadius: 2, width: 40, height: 40 }}>
              <AssessmentOutlined fontSize="small" />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h6" fontWeight={800}>Technology-wise Pending</Typography>
              <Typography variant="caption" color="text.secondary">Outstanding balance ranked by skill</Typography>
            </Box>
            <Chip size="small" label={technologyBreakdown.length} sx={{ fontWeight: 750, bgcolor: '#edf1ff', color: '#4058d8' }} />
          </Stack>
          {loading ? (
            <Box sx={{ minHeight: 200, display: 'grid', placeItems: 'center' }}><CircularProgress size={22} /></Box>
          ) : technologyBreakdown.length ? (
            <Stack spacing={1.2}>
              {technologyBreakdown.map((item, index) => (
                <Box key={item.technology}>
                  <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', mb: 0.4 }}>
                    <Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: '58%' }}>
                      {item.technology}
                    </Typography>
                    <Typography variant="caption" fontWeight={750}>
                      {money(item.pending)} <Typography component="span" variant="caption" color="text.secondary">({item.candidates})</Typography>
                    </Typography>
                  </Stack>
                  <LinearProgress
                    variant="determinate"
                    value={Math.max(4, Math.min(100, (item.pending / maxTechnologyPending) * 100))}
                    sx={{
                      height: 6,
                      borderRadius: 6,
                      bgcolor: 'action.hover',
                      '& .MuiLinearProgress-bar': { borderRadius: 6, bgcolor: colors[index % colors.length] },
                    }}
                  />
                </Box>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              Add candidates to see technology balances.
            </Typography>
          )}
        </Paper>

        <Paper sx={panel}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Avatar sx={{ bgcolor: '#f2eaff', color: '#7040c7', borderRadius: 2, width: 40, height: 40 }}>
              <TimelineOutlined fontSize="small" />
            </Avatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="h6" fontWeight={800}>Activity Timeline</Typography>
              <Typography variant="caption" color="text.secondary">Latest real-time recovery updates</Typography>
            </Box>
            <Button component={Link} to="/bd-recovery" size="small">View all</Button>
          </Stack>
          {loading ? (
            <Box sx={{ minHeight: 200, display: 'grid', placeItems: 'center' }}><CircularProgress size={22} /></Box>
          ) : recentActivity.length ? (
            <Stack spacing={1.1}>
              {recentActivity.slice(0, 5).map((event, idx) => (
                <Stack key={`${event.candidate}-${event.at}-${idx}`} direction="row" spacing={1.25} sx={{ alignItems: 'flex-start' }}>
                  <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: colors[idx % colors.length], mt: 0.9, flexShrink: 0 }} />
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      {event.action} · {event.candidate}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {timeLabel(event.at)} IST · by {event.actor}
                    </Typography>
                  </Box>
                </Stack>
              ))}
            </Stack>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>
              No recent activity recorded yet.
            </Typography>
          )}
        </Paper>
      </Box>

      {/* Row 3: Top Defaulters + Recent Payments + Quick Actions */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.5fr) minmax(0, 1fr) minmax(290px, 0.95fr)' },
          gap: { xs: 1.5, md: 2 },
        }}
      >
        <Paper sx={panel}>
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Box>
              <Typography variant="h6" fontWeight={800}>Top Defaulters & Open Dues</Typography>
              <Typography variant="body2" color="text.secondary">Candidates prioritized by overdue days and pending amount</Typography>
            </Box>
            <Button component={Link} to="/bd-recovery" endIcon={<ArrowForward />} size="small">View all</Button>
          </Stack>
          {loading ? (
            <Box sx={{ minHeight: 200, display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>
          ) : topDefaulters.length ? (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table
                size="small"
                sx={{
                  '& .MuiTableCell-root': { px: 1, py: 1, whiteSpace: 'nowrap' },
                  '& .MuiTableHead-root .MuiTableCell-root': { color: 'text.secondary', fontSize: 10.5, fontWeight: 800, letterSpacing: '.04em' },
                }}
              >
                <TableHead>
                  <TableRow>
                    <TableCell>#</TableCell>
                    <TableCell>Candidate</TableCell>
                    <TableCell>Due Amount</TableCell>
                    <TableCell>Due Status</TableCell>
                    <TableCell align="right">Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {topDefaulters.map((item, index) => (
                    <TableRow key={item._id} hover>
                      <TableCell>{index + 1}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontWeight={750}>{item.name} {item.surname}</Typography>
                        <Typography variant="caption" color="text.secondary">{item.company} · {item.technology}</Typography>
                      </TableCell>
                      <TableCell sx={{ color: 'error.main', fontWeight: 800 }}>{money(item.pendingAmount)}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={item.daysOverdue > 0 ? `${item.daysOverdue}d overdue` : item.daysOverdue === 0 ? 'Due today' : `Due in ${Math.abs(item.daysOverdue)}d`}
                          color={item.daysOverdue > 0 ? 'error' : 'warning'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell align="right">
                        {canWrite ? (
                          <Button
                            size="small"
                            onClick={() => {
                              setPaymentCandidateId(item._id);
                              setPaymentAmount('');
                              setPaymentNote('');
                              setPaymentOpen(true);
                            }}
                          >
                            Pay
                          </Button>
                        ) : (
                          <Button component={Link} to={`/bd-recovery?search=${encodeURIComponent(item.name)}`} size="small">
                            View
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : (
            <Stack sx={{ minHeight: 180, alignItems: 'center', justifyContent: 'center' }}>
              <CheckCircleOutlined color="success" />
              <Typography variant="body2" fontWeight={700} sx={{ mt: 1 }}>No outstanding balances</Typography>
            </Stack>
          )}
        </Paper>

        <Paper sx={panel}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Avatar sx={{ bgcolor: '#e8f8f7', color: '#078c86', borderRadius: 2, width: 38, height: 38 }}>
              <Payments fontSize="small" />
            </Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" fontWeight={800}>Recent Payments</Typography>
              <Typography variant="caption" color="text.secondary">Latest recorded collections</Typography>
            </Box>
            <Button component={Link} to="/bd-recovery" size="small">View all</Button>
          </Stack>
          {loading ? (
            <CircularProgress size={22} />
          ) : recentPayments.length ? (
            <Stack spacing={0}>
              {recentPayments.slice(0, 5).map((payment, index) => (
                <Stack
                  key={payment._id}
                  direction="row"
                  spacing={1}
                  sx={{
                    py: 1.15,
                    alignItems: 'center',
                    borderBottom: index < Math.min(recentPayments.length, 5) - 1 ? 1 : 0,
                    borderColor: 'divider',
                  }}
                >
                  <Avatar
                    sx={{
                      width: 32,
                      height: 32,
                      bgcolor: payment.note === 'Initial advance' ? '#edf1ff' : '#e8f8f7',
                      color: payment.note === 'Initial advance' ? '#4d65e8' : '#078c86',
                    }}
                  >
                    <Payments sx={{ fontSize: 17 }} />
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" fontWeight={700} noWrap>
                      {payment.name} {payment.surname}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {dateLabel(payment.paidAt)} · {payment.note || 'Payment recorded'}
                    </Typography>
                  </Box>
                  <Typography variant="body2" fontWeight={800} color="success.dark" sx={{ whiteSpace: 'nowrap' }}>
                    +{money(payment.amount)}
                  </Typography>
                </Stack>
              ))}
            </Stack>
          ) : (
            <Stack sx={{ alignItems: 'center', justifyContent: 'center', minHeight: 150, textAlign: 'center' }}>
              <Payments sx={{ color: 'text.disabled' }} />
              <Typography variant="body2" fontWeight={700} sx={{ mt: 1 }}>No payment activity yet</Typography>
            </Stack>
          )}
          {upcomingDue.length > 0 && (
            <Box sx={{ mt: 1.5, pt: 1.25, borderTop: 1, borderColor: 'divider' }}>
              <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', mb: 0.75 }}>
                <EventAvailable fontSize="small" color="warning" />
                <Typography variant="caption" fontWeight={750} color="text.secondary">
                  Next Due ({upcomingDue.length} upcoming)
                </Typography>
              </Stack>
              <Typography variant="body2" fontWeight={700} noWrap>
                {upcomingDue[0].name} {upcomingDue[0].surname} · {money(upcomingDue[0].pendingAmount)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Due {dateLabel(upcomingDue[0].dueDate)} · {upcomingDue[0].company}
              </Typography>
            </Box>
          )}
        </Paper>

        <Paper sx={panel}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center', mb: 1.5 }}>
            <Avatar sx={{ bgcolor: '#edf1ff', color: '#4d65e8', borderRadius: 2, width: 40, height: 40 }}>
              <NotificationsNoneRounded fontSize="small" />
            </Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" fontWeight={800}>Quick Actions</Typography>
              <Typography variant="caption" color="text.secondary">Reminders, payments & exports</Typography>
            </Box>
          </Stack>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2,minmax(0,1fr))', gap: 1 }}>
            {(user?.role === 'admin' || user?.recoveryAlerts) && (
              <Button
                onClick={() => enqueueSnackbar('WhatsApp reminders are coming soon.', { variant: 'info', autoHideDuration: 3000, preventDuplicate: true })}
                startIcon={<WhatsApp />}
                sx={{ minHeight: 70, flexDirection: 'column', gap: 0.25, borderRadius: 2.5, color: '#12805c', bgcolor: '#e8f8f0', '&:hover': { bgcolor: '#d7f2e5' }, '& .MuiButton-startIcon': { mr: 0 } }}
              >
                <Typography variant="body2" fontWeight={800}>WhatsApp</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>Coming soon</Typography>
              </Button>
            )}
            {(user?.role === 'admin' || user?.recoveryAlerts) && (
              <Button
                onClick={() => setReminderChannel('email')}
                startIcon={<EmailOutlined />}
                disabled={pendingCount === 0}
                sx={{ minHeight: 70, flexDirection: 'column', gap: 0.25, borderRadius: 2.5, color: '#2458d7', bgcolor: '#eaf1ff', '&:hover': { bgcolor: '#dce8ff' }, '& .MuiButton-startIcon': { mr: 0 } }}
              >
                <Typography variant="body2" fontWeight={800}>Send Email</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>Pending dues</Typography>
              </Button>
            )}
            {canWrite && (
              <Button
                component={Link}
                to="/bd-recovery?action=add"
                startIcon={<PersonAddAlt1 />}
                sx={{ minHeight: 70, flexDirection: 'column', gap: 0.25, borderRadius: 2.5, color: '#7040c7', bgcolor: '#f2eaff', '&:hover': { bgcolor: '#e9dcff' }, '& .MuiButton-startIcon': { mr: 0 } }}
              >
                <Typography variant="body2" fontWeight={800}>Add Candidate</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>New record</Typography>
              </Button>
            )}
            {canWrite && (
              <Button
                onClick={() => {
                  setPaymentCandidateId('');
                  setPaymentAmount('');
                  setPaymentNote('');
                  setPaymentOpen(true);
                }}
                startIcon={<Payments />}
                disabled={!candidates.some((item) => item.pendingAmount > 0)}
                sx={{ minHeight: 70, flexDirection: 'column', gap: 0.25, borderRadius: 2.5, color: '#a65a00', bgcolor: '#fff3df', '&:hover': { bgcolor: '#ffe9c5' }, '& .MuiButton-startIcon': { mr: 0 } }}
              >
                <Typography variant="body2" fontWeight={800}>Record Pay</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>Add installment</Typography>
              </Button>
            )}
            <Tooltip title="Download full BD Recovery Excel workbook">
              <Button
                onClick={handleDownloadExcel}
                disabled={Boolean(exporting) || loading}
                startIcon={<Download />}
                sx={{ minHeight: 62, flexDirection: 'column', gap: 0.2, borderRadius: 2.5, color: '#0f766e', bgcolor: '#e6fffa', '&:hover': { bgcolor: '#ccfbf1' }, '& .MuiButton-startIcon': { mr: 0 } }}
              >
                <Typography variant="body2" fontWeight={800}>Excel</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>Full report</Typography>
              </Button>
            </Tooltip>
            <Tooltip title="Download BD Recovery PDF report">
              <Button
                onClick={handleDownloadPdf}
                disabled={Boolean(exporting) || loading}
                startIcon={<PictureAsPdf />}
                sx={{ minHeight: 62, flexDirection: 'column', gap: 0.2, borderRadius: 2.5, color: '#be123c', bgcolor: '#fff1f2', '&:hover': { bgcolor: '#ffe4e6' }, '& .MuiButton-startIcon': { mr: 0 } }}
              >
                <Typography variant="body2" fontWeight={800}>PDF</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>Summary</Typography>
              </Button>
            </Tooltip>
          </Box>
          {user?.role === 'admin' && (
            <Button
              component={Link}
              to="/bd-recovery?section=settings"
              startIcon={<SettingsOutlined />}
              fullWidth
              sx={{ mt: 1, justifyContent: 'flex-start', borderRadius: 2, color: 'text.secondary' }}
            >
              Reminder settings
            </Button>
          )}
        </Paper>
      </Box>

      {/* Email Reminder Dialog */}
      <Dialog open={Boolean(reminderChannel)} onClose={() => !sendingReminder && setReminderChannel('')} fullWidth maxWidth="xs">
        <DialogTitle>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <Box component="img" src="/brand/nexus-logo.png" alt="Nexus Corporate Training Center" sx={{ width: 90, height: 30, objectFit: 'contain', bgcolor: '#fff' }} />
            <Box>
              <Typography fontWeight={800}>Send email reminders</Typography>
              <Typography variant="caption" color="text.secondary">Nexus Corporate Training Center</Typography>
            </Box>
          </Stack>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This sends the branded payment reminder to pending candidates who have an email address. Delivery results will appear in Alert Log.
          </Typography>
          <Chip sx={{ mt: 2 }} color="primary" variant="outlined" label={`${pendingCount} candidates with outstanding balances`} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReminderChannel('')} disabled={sendingReminder}>Cancel</Button>
          <Button variant="contained" onClick={sendStudentReminder} disabled={sendingReminder}>
            {sendingReminder ? 'Sending…' : 'Send reminders'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Quick Record Payment Dialog */}
      <Dialog open={paymentOpen} onClose={() => !savingPayment && setPaymentOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Record a candidate payment</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select
              label="Candidate"
              value={paymentCandidateId}
              onChange={(event) => {
                setPaymentCandidateId(event.target.value);
                setPaymentAmount('');
              }}
              fullWidth
              required
            >
              <MenuItem value="">Choose candidate</MenuItem>
              {candidates
                .filter((item) => item.pendingAmount > 0)
                .map((item) => (
                  <MenuItem key={item._id} value={item._id}>
                    {item.name} {item.surname} · {money(item.pendingAmount)} pending
                  </MenuItem>
                ))}
            </TextField>
            {selectedPaymentCandidate && (
              <Alert severity="info">Remaining balance: {money(selectedPaymentCandidate.pendingAmount)}</Alert>
            )}
            <TextField
              label="Amount received"
              type="number"
              value={paymentAmount}
              onChange={(event) => setPaymentAmount(event.target.value)}
              inputProps={{ min: 0.01, max: selectedPaymentCandidate?.pendingAmount, step: 'any' }}
              required
            />
            <TextField
              label="Payment note (optional)"
              value={paymentNote}
              onChange={(event) => setPaymentNote(event.target.value)}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPaymentOpen(false)} disabled={savingPayment}>Cancel</Button>
          <Button variant="contained" onClick={recordQuickPayment} disabled={savingPayment || !selectedPaymentCandidate}>
            {savingPayment ? 'Saving…' : 'Save payment'}
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
