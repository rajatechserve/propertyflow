import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import * as Sharing from 'expo-sharing';
import {
  downloadReport,
  errorMessage,
  getCollectionReport,
  getOutstandingReport,
  getPropertyPerformanceReport,
} from '../api/client';
import { AppButton, Card, Field, Loading, Notice, Row, ScreenFrame } from '../components/ui';
import type {
  CollectionRow,
  OutstandingRow,
  PropertyPerformanceRow,
} from '../types';
import { colors } from '../theme';

type ReportType = 'collection' | 'outstanding' | 'property-performance';
type ReportRows = CollectionRow[] | OutstandingRow[] | PropertyPerformanceRow[];
type Format = 'excel' | 'pdf';
type ReportRow = ReportRows[number];

function isCollectionRow(row: ReportRow): row is CollectionRow {
  return 'rent' in row && 'collected' in row && 'balance' in row;
}

function isOutstandingRow(row: ReportRow): row is OutstandingRow {
  return 'dueAmount' in row && 'daysOverdue' in row;
}

function isPropertyPerformanceRow(row: ReportRow): row is PropertyPerformanceRow {
  return 'property' in row && 'expectedIncome' in row && 'collectedIncome' in row;
}

const reportOptions: { type: ReportType; label: string }[] = [
  { type: 'collection', label: 'Collection' },
  { type: 'outstanding', label: 'Outstanding' },
  { type: 'property-performance', label: 'Property' },
];

function monthYear() {
  const now = new Date();
  return { month: String(now.getMonth() + 1), year: String(now.getFullYear()) };
}

function money(value: number | string) {
  const amount = Number(value);
  return `₹${(Number.isFinite(amount) ? amount : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function ReportsScreen() {
  const initialPeriod = monthYear();
  const [type, setType] = useState<ReportType>('collection');
  const [monthText, setMonthText] = useState(initialPeriod.month);
  const [yearText, setYearText] = useState(initialPeriod.year);
  const [period, setPeriod] = useState({
    month: Number(initialPeriod.month),
    year: Number(initialPeriod.year),
  });
  const [rows, setRows] = useState<ReportRows>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState<Format | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const { month, year } = period;

  const load = useCallback(async () => {
    setError('');
    setNotice('');
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      setError('Month must be a number from 1 to 12.');
      setLoading(false);
      return;
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2200) {
      setError('Enter a valid report year.');
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (type === 'collection') setRows(await getCollectionReport(month, year));
      else if (type === 'outstanding') setRows(await getOutstandingReport(month, year));
      else setRows(await getPropertyPerformanceReport(month, year));
    } catch (reason) {
      setError(errorMessage(reason));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [month, type, year]);

  useEffect(() => {
    void load();
  }, [load]);

  function applyPeriod() {
    const selectedMonth = Number(monthText);
    const selectedYear = Number(yearText);
    if (!Number.isInteger(selectedMonth) || selectedMonth < 1 || selectedMonth > 12) {
      setError('Month must be a number from 1 to 12.');
      return;
    }
    if (!Number.isInteger(selectedYear) || selectedYear < 2000 || selectedYear > 2200) {
      setError('Enter a valid report year.');
      return;
    }
    setError('');
    setPeriod({ month: selectedMonth, year: selectedYear });
  }

  async function exportFile(format: Format) {
    setError('');
    setNotice('');
    setExporting(format);
    try {
      const uri = await downloadReport(type, format, month, year);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType:
            format === 'pdf'
              ? 'application/pdf'
              : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          dialogTitle: 'Export PropertyFlow report',
        });
      } else {
        setNotice(`Report saved to ${uri}`);
      }
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setExporting(null);
    }
  }

  return (
    <ScreenFrame
      title="Reports"
      subtitle="Review rent collection, outstanding dues and property performance."
      refreshing={loading}
      onRefresh={() => void load()}
    >
      {error ? <Notice message={error} /> : null}
      {notice ? <Notice message={notice} tone="success" /> : null}
      <Row>
        {reportOptions.map((option) => (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ selected: type === option.type }}
            key={option.type}
            style={[styles.reportTab, type === option.type && styles.selectedTab]}
            onPress={() => setType(option.type)}
          >
            <Text style={[styles.reportTabText, type === option.type && styles.selectedTabText]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        ))}
      </Row>
      <Row>
        <Field
          label="Month (1–12)"
          value={monthText}
          onChangeText={(value) => setMonthText(value.replace(/\D/g, '').slice(0, 2))}
          keyboardType="number-pad"
          containerStyle={styles.periodField}
        />
        <Field
          label="Year"
          value={yearText}
          onChangeText={(value) => setYearText(value.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          containerStyle={styles.periodField}
        />
      </Row>
      <AppButton title="Apply period" secondary onPress={applyPeriod} />
      <Row>
        <AppButton
          title={exporting === 'excel' ? 'Preparing…' : 'Export Excel'}
          onPress={() => void exportFile('excel')}
          disabled={exporting !== null}
          style={styles.exportButton}
        />
        <AppButton
          title={exporting === 'pdf' ? 'Preparing…' : 'Export PDF'}
          secondary
          onPress={() => void exportFile('pdf')}
          disabled={exporting !== null}
          style={styles.exportButton}
        />
      </Row>
      {loading ? <Loading /> : null}
      {!loading && rows.length === 0 ? (
        <Notice message="No report data found for this period." tone="info" />
      ) : null}
      {!loading && type === 'collection'
        ? rows.filter(isCollectionRow).map((row, index) => (
            <Card key={`${row.tenant}-${index}`}>
              <Text style={styles.cardTitle}>{row.tenant}</Text>
              <Text style={styles.detail}>Rent {money(row.rent)}</Text>
              <Text style={styles.detail}>Collected {money(row.collected)}</Text>
              <Text style={styles.balance}>Balance {money(row.balance)}</Text>
            </Card>
          ))
        : null}
      {!loading && type === 'outstanding'
        ? rows.filter(isOutstandingRow).map((row, index) => (
            <Card key={`${row.tenant}-${index}`}>
              <Text style={styles.cardTitle}>{row.tenant}</Text>
              <Text style={styles.balance}>Due {money(row.dueAmount)}</Text>
              <Text style={styles.detail}>{row.daysOverdue} days overdue</Text>
            </Card>
          ))
        : null}
      {!loading && type === 'property-performance'
        ? rows.filter(isPropertyPerformanceRow).map((row, index) => (
            <Card key={`${row.property}-${index}`}>
              <Text style={styles.cardTitle}>{row.property}</Text>
              <Text style={styles.detail}>
                Occupied {row.occupiedUnits} · Vacant {row.vacantUnits}
              </Text>
              <Text style={styles.detail}>Expected {money(row.expectedIncome)}</Text>
              <Text style={styles.balance}>Collected {money(row.collectedIncome)}</Text>
            </Card>
          ))
        : null}
    </ScreenFrame>
  );
}

const styles = StyleSheet.create({
  reportTab: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderWidth: 1,
  },
  selectedTab: { borderColor: colors.primary, backgroundColor: colors.cardBlue },
  reportTabText: { fontSize: 11, color: colors.muted, fontWeight: '600' },
  selectedTabText: { color: colors.primary },
  exportButton: { flex: 1 },
  periodField: { flex: 1 },
  cardTitle: { color: colors.text, fontSize: 15, fontWeight: '700' },
  detail: { color: colors.muted, fontSize: 13 },
  balance: { color: colors.primary, fontSize: 14, fontWeight: '700' },
});
