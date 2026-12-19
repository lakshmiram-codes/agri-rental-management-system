import { useState } from 'react';
import { CreditCard, Eye, Info, Receipt } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import type { Invoice, Payment, PaymentMethod } from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';

export function FarmerPaymentsPage() {
  const { user } = useAuth();
  const { invoices, payments, farmers, recordPreviewPayment, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payError, setPayError] = useState<string | null>(null);

  if (!user) return null;

  const myInvoices = invoices.filter((inv) => inv.farmerId === user.id);
  const myPayments = payments.filter((p) => p.farmerId === user.id);
  const farmerRecord = farmers.find((f) => f.id === user.id);

  const totalBilled = myInvoices.reduce((s, inv) => s + inv.totalAmount, 0);
  const totalPaid = myInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
  const totalPending = myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0);

  const openPayModal = (invoice: Invoice) => {
    setPayInvoice(invoice);
    setPayAmount(String(invoice.pendingAmount));
    setPayMethod('UPI');
    setPayError(null);
  };

  const handleSimulatedPayment = () => {
    if (!payInvoice) return;
    const numeric = Number(payAmount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > payInvoice.pendingAmount) {
      setPayError(`Enter an amount between ₹1 and ${formatCurrency(payInvoice.pendingAmount)}.`);
      return;
    }

    const result = recordPreviewPayment({
      invoiceId: payInvoice.id,
      amount: numeric,
      method: payMethod,
      notes: 'Simulated frontend sample payment — no real payment gateway used.',
      recordedBy: user.fullName,
    });

    if (result) {
      toast.success(
        'Simulated payment recorded',
        `${formatCurrency(result.amount)} applied to sample invoice ${payInvoice.invoiceNumber}.`
      );
    }
    setPayInvoice(null);
  };

  const invoiceColumns: DataTableColumn<Invoice>[] = [
    {
      key: 'number',
      header: 'Invoice #',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.invoiceNumber}</p>
          <p className="text-xs text-slate-500">Booking {row.bookingId}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Vendor',
      render: (row) => <span className="text-xs text-slate-700">{row.ownerBusinessName}</span>,
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (row) => <span className="text-xs text-slate-700">{formatDate(row.dueDate)}</span>,
    },
    {
      key: 'total',
      header: 'Total',
      render: (row) => <span className="font-medium text-slate-900">{formatCurrency(row.totalAmount)}</span>,
    },
    {
      key: 'pending',
      header: 'Pending',
      render: (row) => (
        <span className={row.pendingAmount > 0 ? 'font-semibold text-amber-700' : 'text-emerald-700'}>
          {formatCurrency(row.pendingAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setViewInvoice(row)}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            View
          </button>
          {row.pendingAmount > 0 && (
            <button
              type="button"
              onClick={() => openPayModal(row)}
              className="btn-primary px-2.5 py-1.5 text-xs"
            >
              Simulate Pay
            </button>
          )}
        </div>
      ),
    },
  ];

  const paymentColumns: DataTableColumn<Payment>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.referenceNumber ?? row.id}</p>
          <p className="text-xs text-slate-500">Booking {row.bookingId}</p>
        </div>
      ),
    },
    {
      key: 'method',
      header: 'Method',
      render: (row) => <span className="text-xs font-medium text-slate-700">{row.method}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => <span className="font-semibold text-emerald-700">{formatCurrency(row.amount)}</span>,
    },
    {
      key: 'date',
      header: 'Recorded',
      render: (row) => <span className="text-xs text-slate-600">{formatDateTime(row.paidAt ?? row.createdAt)}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Credit"
        description="Review sample invoices, simulated payment history, and credit balance."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Simulated Sample Data" showDot={false} /> : undefined}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          <strong>No real payment gateway is connected.</strong> Invoices and payment actions on this
          page are simulated in browser local preview state only.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Billed"
          value={formatCurrency(totalBilled)}
          subtitle="Sample invoices"
          icon={<Receipt className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Total Paid"
          value={formatCurrency(totalPaid)}
          subtitle="Simulated payments"
          icon={<CreditCard className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Pending Amount"
          value={formatCurrency(totalPending)}
          subtitle="Due balance"
          icon={<CreditCard className="h-5 w-5" />}
          tone={totalPending > 0 ? 'warning' : 'success'}
        />
        <StatCard
          title="Sample Credit Limit"
          value={formatCurrency(farmerRecord?.creditLimit ?? 0)}
          subtitle="Available seasonal limit"
          icon={<CreditCard className="h-5 w-5" />}
          tone="info"
        />
      </div>

      <SectionCard
        title="Invoices"
        description="Sample invoices linked to your booking requests."
        bodyClassName="p-0"
      >
        <DataTable
          columns={invoiceColumns}
          data={myInvoices}
          keyExtractor={(row) => row.id}
          emptyTitle="No invoices yet"
          emptyDescription="Invoices appear once you submit equipment bookings."
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <SectionCard
        title="Payment History (Simulated)"
        description="Recorded sample transactions."
        bodyClassName="p-0"
      >
        <DataTable
          columns={paymentColumns}
          data={myPayments}
          keyExtractor={(row) => row.id}
          emptyTitle="No payments recorded yet"
          emptyDescription="Use the Simulate Pay button on an open invoice to simulate a payment."
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      {/* Invoice details modal */}
      <Modal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={viewInvoice ? `Invoice ${viewInvoice.invoiceNumber}` : 'Invoice'}
        description="Sample invoice preview"
        footer={
          <button type="button" onClick={() => setViewInvoice(null)} className="btn-secondary">
            Close
          </button>
        }
      >
        {viewInvoice && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{viewInvoice.ownerBusinessName}</p>
                <p className="text-xs text-slate-500">Issued {formatDate(viewInvoice.issueDate)} · Due {formatDate(viewInvoice.dueDate)}</p>
              </div>
              <StatusBadge status={viewInvoice.status} />
            </div>

            <table className="min-w-full divide-y divide-slate-200 border-y border-slate-200 text-xs">
              <thead>
                <tr className="bg-slate-50">
                  <th className="px-3 py-2 text-left font-semibold text-slate-500">Item</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-500">Qty</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-500">Rate</th>
                  <th className="px-3 py-2 text-right font-semibold text-slate-500">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {viewInvoice.lineItems.map((line, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 text-slate-800">{line.description}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{line.quantity} {line.unit}</td>
                    <td className="px-3 py-2 text-right text-slate-600">{formatCurrency(line.unitPrice)}</td>
                    <td className="px-3 py-2 text-right font-medium text-slate-900">{formatCurrency(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-right text-xs">
              <p>Total: <strong className="text-slate-900">{formatCurrency(viewInvoice.totalAmount)}</strong></p>
              <p>Paid: <strong className="text-emerald-700">{formatCurrency(viewInvoice.paidAmount)}</strong></p>
              <p className="text-sm">Pending: <strong className="text-amber-700">{formatCurrency(viewInvoice.pendingAmount)}</strong></p>
            </div>
            {viewInvoice.notes && <p className="text-xs text-slate-500">{viewInvoice.notes}</p>}
          </div>
        )}
      </Modal>

      {/* Simulated payment modal */}
      <Modal
        open={Boolean(payInvoice)}
        onClose={() => setPayInvoice(null)}
        title="Simulated Payment"
        description={
          payInvoice
            ? `No real money is charged. Simulates paying ${payInvoice.invoiceNumber}.`
            : undefined
        }
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setPayInvoice(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleSimulatedPayment} className="btn-primary">
              Record Simulated Payment
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <FormInput
            label="Amount (₹)"
            type="number"
            min="1"
            max={payInvoice?.pendingAmount}
            value={payAmount}
            onChange={(e) => {
              setPayAmount(e.target.value);
              setPayError(null);
            }}
            error={payError ?? undefined}
            required
          />
          <FormSelect
            label="Payment Method (Sample)"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
            options={[
              { value: 'UPI', label: 'UPI (Simulated)' },
              { value: 'BANK_TRANSFER', label: 'Bank Transfer (Simulated)' },
              { value: 'CASH', label: 'Cash (Simulated)' },
              { value: 'CARD', label: 'Card (Simulated)' },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
