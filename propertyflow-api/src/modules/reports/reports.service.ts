import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { PeriodQueryDto } from '../../common/dto/period-query.dto';
import { daysBetween, today } from '../../common/utils/dates';
import { dec, fmt } from '../../common/utils/decimal';
import { PrismaService } from '../../prisma/prisma.service';
import { OrganizationContextService } from '../organizations/organization-context.service';

export type ReportType =
  | 'collection'
  | 'outstanding'
  | 'property-performance'
  | 'income-expense'
  | 'security-deposits';
export type ReportRow = Record<string, string | number>;

const COLUMNS: Record<ReportType, { key: string; title: string }[]> = {
  'income-expense': [
    { key: 'date', title: 'Date' },
    { key: 'type', title: 'Type' },
    { key: 'property', title: 'Property' },
    { key: 'description', title: 'Description' },
    { key: 'amount', title: 'Amount' },
  ],
  'security-deposits': [
    { key: 'date', title: 'Date' },
    { key: 'tenant', title: 'Tenant' },
    { key: 'unit', title: 'Unit' },
    { key: 'type', title: 'Type' },
    { key: 'amount', title: 'Amount' },
  ],
  collection: [
    { key: 'tenant', title: 'Tenant' },
    { key: 'property', title: 'Property' },
    { key: 'unit', title: 'Unit' },
    { key: 'rent', title: 'Rent' },
    { key: 'collected', title: 'Collected' },
    { key: 'balance', title: 'Balance' },
    { key: 'status', title: 'Status' },
  ],
  outstanding: [
    { key: 'tenant', title: 'Tenant' },
    { key: 'property', title: 'Property' },
    { key: 'unit', title: 'Unit' },
    { key: 'dueDate', title: 'Due date' },
    { key: 'dueAmount', title: 'Due amount' },
    { key: 'daysOverdue', title: 'Days overdue' },
  ],
  'property-performance': [
    { key: 'property', title: 'Property' },
    { key: 'occupiedUnits', title: 'Occupied' },
    { key: 'vacantUnits', title: 'Vacant' },
    { key: 'expectedIncome', title: 'Expected' },
    { key: 'collectedIncome', title: 'Collected' },
  ],
};

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly org: OrganizationContextService,
  ) {}

  period(query: PeriodQueryDto): { month: number; year: number } {
    const now = today();
    return { month: query.month ?? now.getUTCMonth() + 1, year: query.year ?? now.getUTCFullYear() };
  }

  async rows(type: ReportType, query: PeriodQueryDto, actor: string): Promise<ReportRow[]> {
    const { organizationId } = await this.org.resolve(actor);
    const { month, year } = this.period(query);
    switch (type) {
      case 'collection':
        return this.collection(organizationId, month, year);
      case 'outstanding':
        return this.outstanding(organizationId, month, year);
      case 'income-expense':
        return this.incomeExpense(organizationId, month, year);
      case 'security-deposits':
        return this.securityDeposits(organizationId, month, year);
      default:
        return this.propertyPerformance(organizationId, month, year);
    }
  }

  async export(
    type: ReportType,
    format: 'pdf' | 'excel',
    query: PeriodQueryDto,
    actor: string,
  ): Promise<{ bytes: Buffer; contentType: string; filename: string }> {
    const { month, year } = this.period(query);
    const rows = await this.rows(type, query, actor);
    const base = `propertyflow-${type}-${year}-${String(month).padStart(2, '0')}`;
    if (format === 'excel') {
      return {
        bytes: await this.toExcel(type, rows),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `${base}.xlsx`,
      };
    }
    return {
      bytes: await this.toPdf(type, rows, `${type} report ${month}/${year}`),
      contentType: 'application/pdf',
      filename: `${base}.pdf`,
    };
  }

  private async invoices(organizationId: string, month: number, year: number) {
    return this.prisma.invoice.findMany({
      where: { isDeleted: false, organizationId, month, year },
      include: {
        agreement: { include: { tenant: true, property: true, unit: true } },
      },
      orderBy: { dueDate: 'asc' },
    });
  }

  private async incomeExpense(organizationId: string, month: number, year: number): Promise<ReportRow[]> {
    const entries = await this.prisma.accountingEntry.findMany({
      where: {
        organizationId,
        entryDate: { gte: new Date(Date.UTC(year, month - 1, 1)), lt: new Date(Date.UTC(year, month, 1)) },
      },
      include: { property: { select: { propertyName: true } } },
      orderBy: { entryDate: 'asc' },
    });
    return entries.map((e) => ({
      date: e.entryDate.toISOString().slice(0, 10),
      type: e.type,
      property: e.property?.propertyName ?? '-',
      description: e.description,
      amount: fmt(e.amount),
    }));
  }

  private async securityDeposits(organizationId: string, month: number, year: number): Promise<ReportRow[]> {
    const rows = await this.prisma.securityDepositTransaction.findMany({
      where: {
        organizationId,
        transactionDate: {
          gte: new Date(Date.UTC(year, month - 1, 1)),
          lt: new Date(Date.UTC(year, month, 1)),
        },
      },
      include: { agreement: { include: { tenant: true, unit: true } } },
      orderBy: { transactionDate: 'asc' },
    });
    return rows.map((r) => ({
      date: r.transactionDate.toISOString().slice(0, 10),
      tenant: `${r.agreement.tenant.firstName} ${r.agreement.tenant.lastName}`,
      unit: r.agreement.unit.unitNumber,
      type: r.type,
      amount: fmt(r.amount),
    }));
  }

  private async collection(organizationId: string, month: number, year: number): Promise<ReportRow[]> {
    return (await this.invoices(organizationId, month, year)).map((i) => ({
      tenant: `${i.agreement.tenant.firstName} ${i.agreement.tenant.lastName}`,
      property: i.agreement.property.propertyName,
      unit: i.agreement.unit.unitNumber,
      rent: fmt(i.rentAmount),
      collected: fmt(i.paidAmount),
      balance: fmt(dec(i.rentAmount).minus(dec(i.paidAmount))),
      status: i.status,
    }));
  }

  private async outstanding(organizationId: string, month: number, year: number): Promise<ReportRow[]> {
    const now = today();
    return (await this.invoices(organizationId, month, year))
      .filter((i) => dec(i.rentAmount).gt(dec(i.paidAmount)))
      .map((i) => ({
        tenant: `${i.agreement.tenant.firstName} ${i.agreement.tenant.lastName}`,
        property: i.agreement.property.propertyName,
        unit: i.agreement.unit.unitNumber,
        dueDate: i.dueDate.toISOString().slice(0, 10),
        dueAmount: fmt(dec(i.rentAmount).minus(dec(i.paidAmount))),
        daysOverdue: Math.max(0, daysBetween(i.dueDate, now)),
      }));
  }

  private async propertyPerformance(organizationId: string, month: number, year: number): Promise<ReportRow[]> {
    const properties = await this.prisma.property.findMany({
      where: { isDeleted: false, organizationId },
      include: { units: { where: { isDeleted: false } } },
      orderBy: { propertyName: 'asc' },
    });
    const invoices = await this.invoices(organizationId, month, year);
    return properties.map((p) => {
      const own = invoices.filter((i) => i.agreement.propertyId === p.id);
      const sum = (pick: (i: (typeof own)[number]) => unknown) =>
        own.reduce((total, i) => total.plus(dec(pick(i) as string)), dec(0));
      return {
        property: p.propertyName,
        occupiedUnits: p.units.filter((u) => u.status === 'OCCUPIED').length,
        vacantUnits: p.units.filter((u) => u.status === 'VACANT').length,
        expectedIncome: fmt(sum((i) => i.rentAmount)),
        collectedIncome: fmt(sum((i) => i.paidAmount)),
      };
    });
  }

  private async toExcel(type: ReportType, rows: ReportRow[]): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Report');
    sheet.columns = COLUMNS[type].map((c) => ({ header: c.title, key: c.key, width: 20 }));
    sheet.getRow(1).font = { bold: true };
    rows.forEach((row) => sheet.addRow(row));
    return Buffer.from(await workbook.xlsx.writeBuffer());
  }

  private toPdf(type: ReportType, rows: ReportRow[], title: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4', layout: 'landscape' });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const columns = COLUMNS[type];
      const width = (doc.page.width - 80) / columns.length;
      doc.fontSize(16).text(`PropertyFlow - ${title}`).moveDown();
      const line = (values: string[], bold: boolean) => {
        const y = doc.y;
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
        values.forEach((v, i) => doc.text(v, 40 + i * width, y, { width: width - 6, lineBreak: false }));
        doc.y = y + 16;
        doc.x = 40;
      };
      line(columns.map((c) => c.title), true);
      rows.forEach((row) => {
        if (doc.y > doc.page.height - 60) doc.addPage();
        line(columns.map((c) => String(row[c.key] ?? '')), false);
      });
      if (rows.length === 0) doc.font('Helvetica').text('No records for this period.');
      doc.end();
    });
  }
}
