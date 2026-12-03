import { yupResolver } from '@hookform/resolvers/yup';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import * as yup from 'yup';

export function ApplicationCountDialog({ open, student, onClose, onSubmit }) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const schema = yup.object({
    applicationDate: yup.string().required('Choose a date').test('past', 'Choose today or an earlier date', value => value <= today),
    dailyCount: yup.number().typeError('Enter a daily count').integer().min(0).required(),
    note: yup.string().max(500),
  });
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: yupResolver(schema) });
  useEffect(() => {
    reset({ applicationDate: today, dailyCount: '', note: '' });
  }, [today, reset, open, student?._id]);
  return (
    <Dialog open={open} onClose={isSubmitting ? undefined : onClose} fullWidth maxWidth="sm"
      aria-labelledby="application-count-title"
      slotProps={{ paper: { sx: {
        maxWidth: 480,
        m: { xs: 2, sm: 4 },
        width: { xs: 'calc(100% - 32px)', sm: '100%' },
        borderRadius: 3,
        '& .MuiInputLabel-root': { position: 'static', transform: 'none', mb: 0.75, fontSize: 12 },
        '& .MuiInputBase-root': { mt: 0, borderRadius: 1.5 },
        '& .MuiInputBase-input': { fontSize: 14 },
      } } }}
    >
      <DialogTitle id="application-count-title" sx={{ px: 3, pt: 2.5, pb: 1.5, fontSize: 19 }}>Record daily applications</DialogTitle>
      <DialogContent sx={{ px: 3, pb: 2.5 }}>
        <Stack sx={{ gap: 2, pt: 0.5 }}>
          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
            Enter the number of applications {student?.candidateName} submitted on the selected date.
            Saving replaces any count already recorded for that day.
          </Typography>
          <TextField label="Application date" type="date" size="small"
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
            {...register('applicationDate')} error={Boolean(errors.applicationDate)}
            helperText={errors.applicationDate?.message} />
          <TextField
            size="small"
            slotProps={{ inputLabel: { shrink: true } }}
            type="number"
            label="Applications on this date"
            autoFocus
            {...register('dailyCount')}
            error={Boolean(errors.dailyCount)}
            helperText={errors.dailyCount?.message}
          />
          <TextField
            size="small"
            slotProps={{ inputLabel: { shrink: true } }}
            label="Note (optional)"
            multiline
            rows={2}
            {...register('note')}
            error={Boolean(errors.note)}
            helperText={errors.note?.message}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1, borderTop: 1, borderColor: 'divider', flexWrap: 'wrap' }}>
        <Button onClick={onClose} disabled={isSubmitting}>Cancel</Button>
        <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={isSubmitting}>
          {isSubmitting ? 'Updating…' : 'Save count'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
