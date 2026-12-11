const loadXlsx = () =>
  import('xlsx-populate/browser/xlsx-populate').then((module) => module.default || module);

const safeSpreadsheetValue = (value) => {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /^[=+\-@]/.test(text) ? `'${text}` : text;
};

const assignedStaffName = (student) =>
  student.assignedTo?.role === 'staff'
    ? student.assignedTo.name
    : student.createdBy?.role === 'staff'
      ? student.createdBy.name
      : 'Unassigned';

const triggerDownload = async (workbook, filename) => {
  const blob = await workbook.outputAsync();
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
};

export async function exportDashboardExcel({
  cards = {},
  charts = {},
  range = {},
  selectedStaff = null,
}) {
  const XlsxPopulate = await loadXlsx();
  const workbook = await XlsxPopulate.fromBlankAsync();

  // ----------------------------------------------------
  // Sheet 1: Executive Summary
  // ----------------------------------------------------
  const sheet1 = workbook.sheet(0).name('Summary & Metrics');
  sheet1.column('A').width(28);
  sheet1.column('B').width(22);
  sheet1.column('C').width(28);
  sheet1.column('D').width(22);

  // Title Banner
  sheet1.cell('A1').value('SmartTracker — Placement Analytics & Daily Application Report');
  sheet1.range('A1:D1').merged(true).style({
    bold: true,
    fontSize: 14,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet1.row(1).height(32);

  // Subtitle / Filters
  const staffName = selectedStaff?.name || (range.staff ? 'Filtered Staff' : 'All Staff Combined');
  sheet1
    .cell('A2')
    .value(
      `Period: ${range.from || 'Start'} to ${range.to || 'Present'}  |  Scope: ${staffName}  |  Exported: ${new Date().toLocaleString()}`,
    );
  sheet1.range('A2:D2').merged(true).style({
    italic: true,
    fontSize: 10,
    fontColor: '475569',
    fill: 'F1F5F9',
    horizontalAlignment: 'center',
  });
  sheet1.row(2).height(22);

  // KPI Metrics Table
  sheet1.cell('A4').value('KEY PERFORMANCE METRIC');
  sheet1.cell('B4').value('VALUE');
  sheet1.cell('C4').value('KEY PERFORMANCE METRIC');
  sheet1.cell('D4').value('VALUE');
  sheet1.range('A4:D4').style({ bold: true, fill: 'E2E8F0', fontColor: '1E293B' });

  const kpis = [
    [
      'Total Candidates Managed',
      cards.totalStudents || 0,
      "Today's Applications (+)",
      cards.todayApplications || 0,
    ],
    [
      'Active Candidates',
      cards.activeStudents || 0,
      "Yesterday's Applications",
      cards.yesterdayApplications || 0,
    ],
    [
      'Paid Memberships',
      cards.paidUsers || 0,
      'Selected Period Applications',
      cards.rangeApplications || cards.monthlyApplications || 0,
    ],
    [
      'Free Memberships',
      cards.freeUsers || 0,
      'Lifetime Overall Applications',
      cards.overallApplications || 0,
    ],
    [
      'Placed Candidates',
      cards.placedStudents || 0,
      'Average Applications / Student',
      cards.averageApplicationsPerStudent || 0,
    ],
  ];

  kpis.forEach((row, idx) => {
    const rowNum = 5 + idx;
    sheet1.cell(`A${rowNum}`).value(row[0]);
    sheet1.cell(`B${rowNum}`).value(row[1]).style({ horizontalAlignment: 'right', bold: true });
    sheet1.cell(`C${rowNum}`).value(row[2]);
    sheet1.cell(`D${rowNum}`).value(row[3]).style({ horizontalAlignment: 'right', bold: true });
  });

  // Technology Breakdown
  if (charts.technologyWise?.length) {
    const startRow = 12;
    sheet1.cell(`A${startRow}`).value('TECHNOLOGY DOMAIN');
    sheet1.cell(`B${startRow}`).value('PERIOD APPLICATIONS');
    sheet1
      .range(`A${startRow}:B${startRow}`)
      .style({ bold: true, fill: 'E2E8F0', fontColor: '1E293B' });
    charts.technologyWise.forEach((tech, i) => {
      const r = startRow + 1 + i;
      sheet1.cell(`A${r}`).value(safeSpreadsheetValue(tech.technology));
      sheet1.cell(`B${r}`).value(tech.applications).style({ horizontalAlignment: 'right' });
    });
  }

  // ----------------------------------------------------
  // Sheet 2: Day-by-Day Progression
  // ----------------------------------------------------
  if (charts.dailyTrend?.length) {
    const sheet2 = workbook.addSheet('Day-by-Day Applications');
    sheet2.column('A').width(18);
    sheet2.column('B').width(16);
    sheet2.column('C').width(24);
    sheet2.column('D').width(26);

    sheet2.cell('A1').value('DATE');
    sheet2.cell('B1').value('DAY');
    sheet2.cell('C1').value('APPLIED TODAY (+)');
    sheet2.cell('D1').value('CUMULATIVE RUNNING TOTAL');
    sheet2
      .range('A1:D1')
      .style({ bold: true, fontColor: 'FFFFFF', fill: '4F46E5', horizontalAlignment: 'center' });
    sheet2.row(1).height(26);

    charts.dailyTrend.forEach((day, index) => {
      const r = 2 + index;
      const d = new Date(day.date);
      const dayName = isNaN(d.getTime())
        ? ''
        : d.toLocaleDateString(undefined, { weekday: 'short' });
      sheet2
        .cell(`A${r}`)
        .value(safeSpreadsheetValue(day.date))
        .style({ horizontalAlignment: 'center' });
      sheet2.cell(`B${r}`).value(dayName).style({ horizontalAlignment: 'center' });
      sheet2
        .cell(`C${r}`)
        .value(day.applications)
        .style({ horizontalAlignment: 'right', bold: day.applications > 0 });
      sheet2
        .cell(`D${r}`)
        .value(day.cumulative || '')
        .style({ horizontalAlignment: 'right' });
    });
  }

  // ----------------------------------------------------
  // Sheet 3: Top Performing Candidates
  // ----------------------------------------------------
  if (charts.topStudents?.length) {
    const sheet3 = workbook.addSheet('Top Candidates');
    sheet3.column('A').width(26);
    sheet3.column('B').width(24);
    sheet3.column('C').width(22);
    sheet3.column('D').width(22);
    sheet3.column('E').width(24);

    sheet3.cell('A1').value('CANDIDATE NAME');
    sheet3.cell('B1').value('TECHNOLOGY');
    sheet3.cell('C1').value('PERIOD APPLIED (+)');
    sheet3.cell('D1').value('TODAY APPLIED');
    sheet3.cell('E1').value('CURRENT TOTAL COUNT');
    sheet3
      .range('A1:E1')
      .style({ bold: true, fontColor: 'FFFFFF', fill: '4F46E5', horizontalAlignment: 'center' });
    sheet3.row(1).height(26);

    charts.topStudents.forEach((st, idx) => {
      const r = 2 + idx;
      sheet3.cell(`A${r}`).value(safeSpreadsheetValue(st.candidateName));
      sheet3.cell(`B${r}`).value(safeSpreadsheetValue(st.technology || '-'));
      sheet3
        .cell(`C${r}`)
        .value(st.applications)
        .style({ horizontalAlignment: 'right', bold: true });
      sheet3
        .cell(`D${r}`)
        .value(st.todayApplications || 0)
        .style({ horizontalAlignment: 'right' });
      sheet3
        .cell(`E${r}`)
        .value(st.totalApplications || '')
        .style({ horizontalAlignment: 'right' });
    });
  }

  // ----------------------------------------------------
  // Sheet 4: Staff Leaderboard (if Admin)
  // ----------------------------------------------------
  if (charts.staffPerformance?.length) {
    const sheet4 = workbook.addSheet('Staff Performance');
    sheet4.column('A').width(24);
    sheet4.column('B').width(30);
    sheet4.column('C').width(18);
    sheet4.column('D').width(20);
    sheet4.column('E').width(20);
    sheet4.column('F').width(20);
    sheet4.column('G').width(20);

    sheet4.cell('A1').value('STAFF NAME');
    sheet4.cell('B1').value('EMAIL');
    sheet4.cell('C1').value('STUDENTS MANAGED');
    sheet4.cell('D1').value('PERIOD APPLIED (+)');
    sheet4.cell('E1').value('TODAY APPLIED');
    sheet4.cell('F1').value('OVERALL TOTAL');
    sheet4.cell('G1').value('AVG / STUDENT');
    sheet4
      .range('A1:G1')
      .style({ bold: true, fontColor: 'FFFFFF', fill: '4F46E5', horizontalAlignment: 'center' });
    sheet4.row(1).height(26);

    charts.staffPerformance.forEach((staff, idx) => {
      const r = 2 + idx;
      sheet4.cell(`A${r}`).value(safeSpreadsheetValue(staff.name));
      sheet4.cell(`B${r}`).value(safeSpreadsheetValue(staff.email));
      sheet4.cell(`C${r}`).value(staff.totalStudents).style({ horizontalAlignment: 'right' });
      sheet4
        .cell(`D${r}`)
        .value(staff.applications)
        .style({ horizontalAlignment: 'right', bold: true });
      sheet4.cell(`E${r}`).value(staff.todayApplications).style({ horizontalAlignment: 'right' });
      sheet4.cell(`F${r}`).value(staff.overallApplications).style({ horizontalAlignment: 'right' });
      sheet4.cell(`G${r}`).value(staff.averagePerStudent).style({ horizontalAlignment: 'right' });
    });
  }

  // ----------------------------------------------------
  // Sheet 5: Recent Application Logs
  // ----------------------------------------------------
  if (charts.recentActivity?.length) {
    const sheet5 = workbook.addSheet('Recent Activity Log');
    sheet5.column('A').width(16);
    sheet5.column('B').width(26);
    sheet5.column('C').width(28);
    sheet5.column('D').width(22);
    sheet5.column('E').width(18);
    sheet5.column('F').width(18);
    sheet5.column('G').width(18);

    sheet5.cell('A1').value('DATE');
    sheet5.cell('B1').value('CANDIDATE NAME');
    sheet5.cell('C1').value('EMAIL');
    sheet5.cell('D1').value('APPLIED BY (STAFF)');
    sheet5.cell('E1').value('PREVIOUS TOTAL');
    sheet5.cell('F1').value('APPLIED (+)');
    sheet5.cell('G1').value('NEW TOTAL');
    sheet5
      .range('A1:G1')
      .style({ bold: true, fontColor: 'FFFFFF', fill: '4F46E5', horizontalAlignment: 'center' });
    sheet5.row(1).height(26);

    charts.recentActivity.forEach((act, idx) => {
      const r = 2 + idx;
      const dStr = new Date(act.applicationDate).toLocaleDateString();
      sheet5.cell(`A${r}`).value(dStr).style({ horizontalAlignment: 'center' });
      sheet5.cell(`B${r}`).value(safeSpreadsheetValue(act.student?.candidateName));
      sheet5.cell(`C${r}`).value(safeSpreadsheetValue(act.student?.personalEmail));
      sheet5.cell(`D${r}`).value(safeSpreadsheetValue(act.recordedBy?.name || 'Staff'));
      sheet5.cell(`E${r}`).value(act.previousCount).style({ horizontalAlignment: 'right' });
      sheet5
        .cell(`F${r}`)
        .value(act.dailyCount)
        .style({ horizontalAlignment: 'right', bold: true });
      sheet5
        .cell(`G${r}`)
        .value(act.currentCount)
        .style({ horizontalAlignment: 'right', bold: true });
    });
  }

  const filename = `SmartTracker_Dashboard_Report_${range.from || 'start'}_to_${range.to || 'now'}.xlsx`;
  await triggerDownload(workbook, filename);
}

export async function exportStudentsExcel(
  students = [],
  filename = 'SmartTracker_Candidates_List.xlsx',
) {
  const XlsxPopulate = await loadXlsx();
  const workbook = await XlsxPopulate.fromBlankAsync();
  const sheet = workbook.sheet(0).name('Candidates');

  const headers = [
    ['Candidate Name', 26],
    ['Mobile Number', 18],
    ['Personal Email', 28],
    ['Naukri Email', 28],
    ['Technology', 20],
    ['Batch', 14],
    ['Trainer', 20],
    ['City', 16],
    ['College Name', 24],
    ['Membership', 16],
    ['Status', 14],
    ['Previous Count', 16],
    ['Today Applied (+)', 18],
    ['Total Applications', 18],
    ['Assigned Staff', 20],
  ];

  headers.forEach(([title, width], index) => {
    const colLetter = String.fromCharCode(65 + index);
    sheet.column(colLetter).width(width);
    sheet.cell(`${colLetter}1`).value(title);
  });

  const lastCol = String.fromCharCode(65 + headers.length - 1);
  sheet.range(`A1:${lastCol}1`).style({
    bold: true,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
  });
  sheet.row(1).height(28);

  students.forEach((s, idx) => {
    const r = 2 + idx;
    sheet.cell(`A${r}`).value(safeSpreadsheetValue(s.candidateName));
    sheet.cell(`B${r}`).value(safeSpreadsheetValue(s.mobileNumber));
    sheet.cell(`C${r}`).value(safeSpreadsheetValue(s.personalEmail));
    sheet.cell(`D${r}`).value(safeSpreadsheetValue(s.naukriEmail || ''));
    sheet.cell(`E${r}`).value(safeSpreadsheetValue(s.technology?.name || s.technology || '-'));
    sheet.cell(`F${r}`).value(safeSpreadsheetValue(s.batch || '-'));
    sheet.cell(`G${r}`).value(safeSpreadsheetValue(s.trainerName || '-'));
    sheet.cell(`H${r}`).value(safeSpreadsheetValue(s.city || '-'));
    sheet.cell(`I${r}`).value(safeSpreadsheetValue(s.collegeName || '-'));
    sheet
      .cell(`J${r}`)
      .value(safeSpreadsheetValue(s.membershipType || 'free'))
      .style({ horizontalAlignment: 'center' });
    sheet
      .cell(`K${r}`)
      .value(safeSpreadsheetValue(s.status || 'active'))
      .style({ horizontalAlignment: 'center' });
    sheet
      .cell(`L${r}`)
      .value(s.previousDayApplicationCount || 0)
      .style({ horizontalAlignment: 'right' });
    sheet
      .cell(`M${r}`)
      .value(s.todayApplicationCount || 0)
      .style({ horizontalAlignment: 'right', bold: s.todayApplicationCount > 0 });
    sheet
      .cell(`N${r}`)
      .value(s.currentTotalApplicationCount || 0)
      .style({ horizontalAlignment: 'right', bold: true });
    sheet.cell(`O${r}`).value(safeSpreadsheetValue(assignedStaffName(s)));
  });

  await triggerDownload(workbook, filename);
}

export async function exportHistoryExcel(
  historyItems = [],
  filename = 'SmartTracker_History_Ledger.xlsx',
) {
  const XlsxPopulate = await loadXlsx();
  const workbook = await XlsxPopulate.fromBlankAsync();
  const sheet = workbook.sheet(0).name('Application History');

  const headers = [
    ['Application Date', 18],
    ['Candidate Name', 26],
    ['Personal Email', 28],
    ['Recorded By', 22],
    ['Previous Count', 16],
    ['Daily Applied (+)', 18],
    ['Current Total', 18],
    ['Source', 14],
    ['Note', 28],
  ];

  headers.forEach(([title, width], index) => {
    const colLetter = String.fromCharCode(65 + index);
    sheet.column(colLetter).width(width);
    sheet.cell(`${colLetter}1`).value(title);
  });

  const lastCol = String.fromCharCode(65 + headers.length - 1);
  sheet.range(`A1:${lastCol}1`).style({
    bold: true,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
  });
  sheet.row(1).height(28);

  historyItems.forEach((h, idx) => {
    const r = 2 + idx;
    const dateStr = new Date(h.applicationDate).toLocaleDateString();
    sheet.cell(`A${r}`).value(dateStr).style({ horizontalAlignment: 'center' });
    sheet.cell(`B${r}`).value(safeSpreadsheetValue(h.student?.candidateName || 'My Account'));
    sheet.cell(`C${r}`).value(safeSpreadsheetValue(h.student?.personalEmail || ''));
    sheet.cell(`D${r}`).value(safeSpreadsheetValue(h.recordedBy?.name || 'Staff'));
    sheet.cell(`E${r}`).value(h.previousCount).style({ horizontalAlignment: 'right' });
    sheet.cell(`F${r}`).value(h.dailyCount).style({ horizontalAlignment: 'right', bold: true });
    sheet.cell(`G${r}`).value(h.currentCount).style({ horizontalAlignment: 'right', bold: true });
    sheet
      .cell(`H${r}`)
      .value(safeSpreadsheetValue(h.source || ''))
      .style({ horizontalAlignment: 'center' });
    sheet.cell(`I${r}`).value(safeSpreadsheetValue(h.note || ''));
  });

  await triggerDownload(workbook, filename);
}

const getColLetter = (n) => {
  let s = '';
  let temp = n;
  while (temp > 0) {
    const m = (temp - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    temp = Math.floor((temp - m) / 26);
  }
  return s;
};

export async function exportDateWiseMatrixExcel({
  dateRange = {},
  days = [],
  students = [],
  totals = {},
  selectedStaff = null,
  includeAssignedTo = true,
  filename = 'SmartTracker_DateWise_Tracking_Matrix.xlsx',
}) {
  const XlsxPopulate = await loadXlsx();
  const workbook = await XlsxPopulate.fromBlankAsync();
  const sheet = workbook.sheet(0).name('Daily Tracking Matrix');

  const baseHeaders = [
    ['Candidate', 34],
    ['Stack', 26],
    ...(includeAssignedTo ? [['Assigned Staff', 26]] : []),
  ];

  const matrixHeaders = [
    ['Opening Count', 16],
    ...days.map((d) => [`${d.label}\n${d.dayName || ''}`, 12]),
    ['Period Applied', 18],
    ['Cumulative Total', 18],
  ];

  const allHeaders = [...baseHeaders, ...matrixHeaders];
  const totalCols = allHeaders.length;
  const lastColLetter = getColLetter(totalCols);

  sheet.cell('A1').value('SmartTracker — Date-wise Daily Application Tracking Matrix');
  sheet.range(`A1:${lastColLetter}1`).merged(true).style({
    bold: true,
    fontSize: 14,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet.row(1).height(32);

  const fromStr = dateRange.from ? new Date(dateRange.from).toLocaleDateString() : 'Start';
  const toStr = dateRange.to ? new Date(dateRange.to).toLocaleDateString() : 'Present';
  const staffStr = selectedStaff?.name || 'All Staff Combined';
  sheet
    .cell('A2')
    .value(
      `Period: ${fromStr} to ${toStr}  |  Staff Scope: ${staffStr}  |  Total Candidates: ${students.length}  |  Period Applied: +${totals.periodAppliedTotal || 0}  |  Exported: ${new Date().toLocaleString()}`,
    );
  sheet.range(`A2:${lastColLetter}2`).merged(true).style({
    italic: true,
    fontSize: 10,
    fontColor: '475569',
    fill: 'F1F5F9',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet.row(2).height(22);

  sheet.row(3).height(8);

  allHeaders.forEach(([title, width], idx) => {
    const col = getColLetter(idx + 1);
    sheet.column(col).width(width);
    sheet.cell(`${col}4`).value(title);
  });

  sheet.range(`A4:${getColLetter(baseHeaders.length)}4`).style({
    bold: true,
    fontColor: 'FFFFFF',
    fill: '334155',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });

  const startColLetter = getColLetter(baseHeaders.length + 1);
  sheet.cell(`${startColLetter}4`).style({
    bold: true,
    fontColor: 'FFFFFF',
    fill: '312E81',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });

  if (days.length > 0) {
    const firstDayCol = getColLetter(baseHeaders.length + 2);
    const lastDayCol = getColLetter(baseHeaders.length + 1 + days.length);
    sheet.range(`${firstDayCol}4:${lastDayCol}4`).style({
      bold: true,
      fontColor: 'FFFFFF',
      fill: '4F46E5',
      horizontalAlignment: 'center',
      verticalAlignment: 'center',
    });
  }

  const periodColLetter = getColLetter(baseHeaders.length + days.length + 2);
  sheet.cell(`${periodColLetter}4`).style({
    bold: true,
    fontColor: 'FFFFFF',
    fill: '0D9488',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });

  const totalColLetter = getColLetter(baseHeaders.length + days.length + 3);
  sheet.cell(`${totalColLetter}4`).style({
    bold: true,
    fontColor: 'FFFFFF',
    fill: '1E1B4B',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });

  sheet.row(4).height(36);
  sheet.range(`A4:${lastColLetter}4`).style({ wrapText: true });
  sheet.freezePanes(baseHeaders.length, 4);

  students.forEach((s, idx) => {
    const r = 5 + idx;
    sheet.row(r).height(36);
    sheet.range(`A${r}:${lastColLetter}${r}`).style({ verticalAlignment: 'center', fill: idx % 2 === 0 ? 'F0F7FF' : 'FFFFFF', fontSize: 11 });
    sheet.cell(`A${r}`).value(safeSpreadsheetValue([s.candidateName, s.personalEmail].filter(Boolean).join('\n'))).style({ wrapText: true });
    sheet.cell(`B${r}`).value(safeSpreadsheetValue(s.technology?.name || 'General')).style({ wrapText: true });
    if (includeAssignedTo) sheet.cell(`C${r}`).value(safeSpreadsheetValue(assignedStaffName(s))).style({ wrapText: true });

    sheet
      .cell(`${startColLetter}${r}`)
      .value(s.startingCount || 0)
      .style({
        horizontalAlignment: 'right',
        bold: true,
        fill: idx % 2 === 0 ? 'EEF2FF' : 'FFFFFF',
      });

    days.forEach((d, dIdx) => {
      const col = getColLetter(baseHeaders.length + 2 + dIdx);
      const count = s.dailyCounts?.[d.key] || 0;
      const cell = sheet.cell(`${col}${r}`).value(count).style({ numberFormat: '+0;-0;"—"' });
      if (count > 0) {
        cell.style({
          horizontalAlignment: 'right',
          bold: true,
          fontColor: '047857',
          fill: idx % 2 === 0 ? 'ECFDF5' : 'F0FDF4',
        });
      } else {
        cell.style({
          horizontalAlignment: 'right',
          fontColor: '94A3B8',
          fill: idx % 2 === 0 ? 'F8FAFC' : 'FFFFFF',
        });
      }
    });

    sheet
      .cell(`${periodColLetter}${r}`)
      .value(s.periodApplied || 0)
      .style({
        horizontalAlignment: 'right',
        bold: true,
        fontColor: s.periodApplied > 0 ? '0F766E' : '64748B',
        fill: idx % 2 === 0 ? 'F0FDFA' : 'FFFFFF',
      });

    sheet
      .cell(`${totalColLetter}${r}`)
      .value(s.endingCount || 0)
      .style({
        horizontalAlignment: 'right',
        bold: true,
        fill: idx % 2 === 0 ? 'F1F5F9' : 'FFFFFF',
      });
  });

  const totalsRow = 5 + students.length;
  sheet.row(totalsRow).height(26);

  sheet.cell(`A${totalsRow}`).value('TOTALS');
  sheet.range(`A${totalsRow}:${getColLetter(baseHeaders.length)}${totalsRow}`).merged(true).style({
    bold: true,
    fontColor: '1E293B',
    fill: 'E2E8F0',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });

  sheet
    .cell(`${startColLetter}${totalsRow}`)
    .value(totals.startingTotal || 0)
    .style({
      bold: true,
      horizontalAlignment: 'right',
      fill: 'E0E7FF',
      fontColor: '312E81',
    });

  days.forEach((d, dIdx) => {
    const col = getColLetter(baseHeaders.length + 2 + dIdx);
    const dayTotal = totals.dailyTotals?.[d.key] || 0;
    sheet
      .cell(`${col}${totalsRow}`)
      .value(dayTotal)
      .style({
        bold: true,
        horizontalAlignment: 'right',
        fill: dayTotal > 0 ? 'DCFCE7' : 'F1F5F9',
        fontColor: dayTotal > 0 ? '166534' : '64748B',
      });
  });

  sheet
    .cell(`${periodColLetter}${totalsRow}`)
    .value(totals.periodAppliedTotal || 0)
    .style({
      bold: true,
      horizontalAlignment: 'right',
      fill: 'CCFBF1',
      fontColor: '115E59',
    });

  sheet
    .cell(`${totalColLetter}${totalsRow}`)
    .value(totals.endingTotal || 0)
    .style({
      bold: true,
      horizontalAlignment: 'right',
      fill: 'C7D2FE',
      fontColor: '1E1B4B',
    });

  await triggerDownload(workbook, filename);
}

export async function exportBDRecoveryExcel({
  items = [],
  filterSummary = 'All candidates',
} = {}) {
  const XlsxPopulate = await loadXlsx();
  const workbook = await XlsxPopulate.fromBlankAsync();

  const sheet = workbook.sheet(0).name('Candidate Payments');
  const widths = [6, 26, 15, 28, 18, 24, 15, 15, 16, 16, 16, 16, 14, 22];
  widths.forEach((w, i) => sheet.column(getColLetter(i + 1)).width(w));

  const totalReceivable = items.reduce((s, r) => s + Number(r.totalAmount || 0), 0);
  const totalPaid = items.reduce((s, r) => s + Number(r.paidAmount || 0), 0);
  const totalPending = items.reduce((s, r) => s + Number(r.pendingAmount || 0), 0);
  const overdueCount = items.filter((r) => r.status === 'Overdue').length;

  sheet.cell('A1').value('SmartTracker — BD Recovery Candidate Payments Report');
  sheet.range('A1:N1').merged(true).style({
    bold: true,
    fontSize: 14,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet.row(1).height(32);

  sheet
    .cell('A2')
    .value(
      `Filter: ${filterSummary}  |  Candidates: ${items.length}  |  Receivable: ₹${totalReceivable.toLocaleString('en-IN')}  |  Collected: ₹${totalPaid.toLocaleString('en-IN')}  |  Pending: ₹${totalPending.toLocaleString('en-IN')}  |  Overdue: ${overdueCount}  |  Exported: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
    );
  sheet.range('A2:N2').merged(true).style({
    italic: true,
    fontSize: 10,
    fontColor: '334155',
    fill: 'EEF2FF',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet.row(2).height(22);

  const headers = [
    '#',
    'Candidate Name',
    'Mobile',
    'Email',
    'Technology',
    'Company',
    'Selected Date',
    'Due Date',
    'Total Fee (₹)',
    'Paid (₹)',
    'Pending (₹)',
    'Status',
    'Installments',
    'Added By',
  ];
  headers.forEach((h, i) => sheet.cell(`${getColLetter(i + 1)}4`).value(h));
  sheet.range('A4:N4').style({
    bold: true,
    fill: '312E81',
    fontColor: 'FFFFFF',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet.row(4).height(26);

  const fmtDate = (v) =>
    v ? new Date(v).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';

  items.forEach((item, index) => {
    const r = index + 5;
    const installmentCount = (item.advancePaidAmount > 0 ? 1 : 0) + (item.payments?.length || 0);
    const values = [
      index + 1,
      safeSpreadsheetValue(`${item.name || ''} ${item.surname || ''}`.trim()),
      safeSpreadsheetValue(item.mobile || ''),
      safeSpreadsheetValue(item.email || ''),
      safeSpreadsheetValue(item.technology || ''),
      safeSpreadsheetValue(item.company || ''),
      fmtDate(item.selectedDate),
      fmtDate(item.dueDate),
      Number(item.totalAmount || 0),
      Number(item.paidAmount || 0),
      Number(item.pendingAmount || 0),
      safeSpreadsheetValue(item.status || ''),
      installmentCount,
      safeSpreadsheetValue(item.createdByName || ''),
    ];
    values.forEach((val, cIdx) => {
      const cell = sheet.cell(`${getColLetter(cIdx + 1)}${r}`).value(val);
      if (index % 2 === 1) cell.style({ fill: 'F8FAFC' });
      if (cIdx >= 8 && cIdx <= 10) cell.style({ numberFormat: '#,##0', horizontalAlignment: 'right' });
    });
    sheet.cell(`K${r}`).style({
      bold: Number(item.pendingAmount || 0) > 0,
      fontColor: Number(item.pendingAmount || 0) > 0 ? 'DC2626' : '0F172A',
    });
    sheet.cell(`L${r}`).style({
      bold: true,
      fontColor:
        item.status === 'Overdue'
          ? 'DC2626'
          : item.status === 'Paid'
            ? '047857'
            : 'B45309',
    });
    sheet.row(r).height(20);
  });

  const totalsRow = items.length + 5;
  sheet.cell(`B${totalsRow}`).value('TOTALS').style({ bold: true });
  sheet.cell(`I${totalsRow}`).value(totalReceivable).style({ bold: true, numberFormat: '#,##0', horizontalAlignment: 'right' });
  sheet.cell(`J${totalsRow}`).value(totalPaid).style({ bold: true, numberFormat: '#,##0', horizontalAlignment: 'right', fontColor: '047857' });
  sheet.cell(`K${totalsRow}`).value(totalPending).style({ bold: true, numberFormat: '#,##0', horizontalAlignment: 'right', fontColor: 'DC2626' });
  sheet.range(`A${totalsRow}:N${totalsRow}`).style({ fill: 'E2E8F0', bold: true });
  sheet.row(totalsRow).height(24);

  // Sheet 2: Installment History
  const sheet2 = workbook.addSheet('Installment History');
  [26, 15, 22, 16, 16, 24, 24, 34].forEach((w, i) => sheet2.column(getColLetter(i + 1)).width(w));
  sheet2.cell('A1').value('BD Recovery — Detailed Installment History');
  sheet2.range('A1:H1').merged(true).style({
    bold: true,
    fontSize: 13,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet2.row(1).height(28);

  const h2 = ['Candidate Name', 'Mobile', 'Company', 'Payment Type', 'Amount (₹)', 'Date (IST)', 'Recorded By', 'Note'];
  h2.forEach((h, i) => sheet2.cell(`${getColLetter(i + 1)}3`).value(h));
  sheet2.range('A3:H3').style({ bold: true, fill: '312E81', fontColor: 'FFFFFF' });
  sheet2.row(3).height(24);

  let row2 = 4;
  items.forEach((item) => {
    const candidateName = `${item.name || ''} ${item.surname || ''}`.trim();
    if (item.advancePaidAmount > 0) {
      sheet2.cell(`A${row2}`).value(safeSpreadsheetValue(candidateName));
      sheet2.cell(`B${row2}`).value(safeSpreadsheetValue(item.mobile || ''));
      sheet2.cell(`C${row2}`).value(safeSpreadsheetValue(item.company || ''));
      sheet2.cell(`D${row2}`).value('Opening Payment');
      sheet2.cell(`E${row2}`).value(Number(item.advancePaidAmount || 0)).style({ numberFormat: '#,##0', horizontalAlignment: 'right' });
      sheet2.cell(`F${row2}`).value(item.createdAt ? new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '-');
      sheet2.cell(`G${row2}`).value(safeSpreadsheetValue(item.createdByName || 'Historical balance'));
      sheet2.cell(`H${row2}`).value('Opening payment');
      row2 += 1;
    }
    (item.payments || []).forEach((p, idx) => {
      sheet2.cell(`A${row2}`).value(safeSpreadsheetValue(candidateName));
      sheet2.cell(`B${row2}`).value(safeSpreadsheetValue(item.mobile || ''));
      sheet2.cell(`C${row2}`).value(safeSpreadsheetValue(item.company || ''));
      sheet2.cell(`D${row2}`).value(`Installment #${idx + (item.advancePaidAmount > 0 ? 2 : 1)}`);
      sheet2.cell(`E${row2}`).value(Number(p.amount || 0)).style({ numberFormat: '#,##0', horizontalAlignment: 'right' });
      sheet2.cell(`F${row2}`).value(p.paidAt ? new Date(p.paidAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '-');
      sheet2.cell(`G${row2}`).value(safeSpreadsheetValue(p.recorderName || 'System'));
      sheet2.cell(`H${row2}`).value(safeSpreadsheetValue(p.note || ''));
      row2 += 1;
    });
  });

  await triggerDownload(workbook, `bd-recovery-payments-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function exportBDAlertLogsExcel({ logs = [] } = {}) {
  const XlsxPopulate = await loadXlsx();
  const workbook = await XlsxPopulate.fromBlankAsync();
  const sheet = workbook.sheet(0).name('Alert Delivery History');
  [24, 30, 18, 12, 12, 50, 32].forEach((w, i) => sheet.column(getColLetter(i + 1)).width(w));

  sheet.cell('A1').value('SmartTracker — BD Recovery Alert Delivery History');
  sheet.range('A1:G1').merged(true).style({
    bold: true,
    fontSize: 14,
    fontColor: 'FFFFFF',
    fill: '4F46E5',
    horizontalAlignment: 'center',
    verticalAlignment: 'center',
  });
  sheet.row(1).height(30);

  const headers = ['Date & Time (IST)', 'Recipient', 'Type', 'Channel', 'Status', 'Message', 'Error'];
  headers.forEach((h, i) => sheet.cell(`${getColLetter(i + 1)}3`).value(h));
  sheet.range('A3:G3').style({ bold: true, fill: '312E81', fontColor: 'FFFFFF' });
  sheet.row(3).height(24);

  logs.forEach((log, idx) => {
    const r = idx + 4;
    sheet.cell(`A${r}`).value(log.sentAt ? new Date(log.sentAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) : '-');
    sheet.cell(`B${r}`).value(safeSpreadsheetValue(log.recipient || ''));
    sheet.cell(`C${r}`).value(safeSpreadsheetValue(log.type || ''));
    sheet.cell(`D${r}`).value(safeSpreadsheetValue(log.channel || ''));
    sheet.cell(`E${r}`).value(safeSpreadsheetValue(log.status || '')).style({
      bold: true,
      fontColor: log.status === 'Sent' ? '047857' : 'DC2626',
    });
    sheet.cell(`F${r}`).value(safeSpreadsheetValue(log.message || ''));
    sheet.cell(`G${r}`).value(safeSpreadsheetValue(log.error || ''));
    sheet.row(r).height(22);
  });

  await triggerDownload(workbook, `bd-recovery-alert-logs-${new Date().toISOString().slice(0, 10)}.xlsx`);
}
