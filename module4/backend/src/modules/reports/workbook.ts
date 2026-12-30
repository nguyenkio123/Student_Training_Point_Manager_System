import ExcelJS from 'exceljs';

export interface SheetSpec {
  name: string;
  title: string;
  columns: Array<{ header: string; width: number; numFmt?: string }>;
  rows: Array<Array<string | number | Date | null>>;
}

// Excel has no time zones: shift so cells show Vietnam local time (UTC+7).
export function toLocalExcelDate(date: Date | null): Date | null {
  return date ? new Date(date.getTime() + 7 * 60 * 60 * 1000) : null;
}

export async function buildWorkbook(sheets: SheetSpec[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();

  for (const spec of sheets) {
    const sheet = workbook.addWorksheet(spec.name, {
      views: [{ state: 'frozen', ySplit: 2 }],
      pageSetup: { orientation: 'landscape', fitToPage: true, fitToHeight: 0, paperSize: 9 },
    });

    sheet.addRow([spec.title]);
    sheet.mergeCells(1, 1, 1, spec.columns.length);
    sheet.getRow(1).font = { bold: true, size: 14 };

    const header = sheet.addRow(spec.columns.map((c) => c.header));
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.eachCell((cell) => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } };
      cell.alignment = { vertical: 'middle', wrapText: true };
    });

    // Plain strings are stored as text cells, so user input is never evaluated as a formula.
    for (const row of spec.rows) sheet.addRow(row);

    spec.columns.forEach((column, index) => {
      const target = sheet.getColumn(index + 1);
      target.width = column.width;
      if (column.numFmt) target.numFmt = column.numFmt;
    });
    sheet.autoFilter = {
      from: { row: 2, column: 1 },
      to: { row: 2 + spec.rows.length, column: spec.columns.length },
    };
  }

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
