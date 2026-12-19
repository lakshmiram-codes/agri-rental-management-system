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

export function OwnerBillingPage() {
  const { user } = useAuth();
  const { invoices, payments, recordPreviewPayment, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [recordInvoice, setRecordInvoice] = useState<Invoice | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [error, setError] = useState<string | null>(null);

  if (!user) return null;

  // Strict business isolation — private to this owner only (Admin cannot see this)
  const myInvoices = invoices.filter((inv) => inv.ownerId === user.id);
  const myPayments = payments.filter((p) => p.ownerId === user.id);

  const totalRevenue = myInvoices.reduce((s, inv) => s + inv.totalAmount, 0);
  const totalCollected = myInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
  const totalPending = myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0);

  const handleRecordPayment = () => {
    if (!recordInvoice) return;
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > recordInvoice.pendingAmount) {
      setError(`Enter an amount between ₹1 and ${formatCurrency(recordInvoice.pendingAmount)}.`);
      return;
    }
    const created = recordPreviewPayment({
      invoiceId: recordInvoice.id,
      amount: numeric,
      method,
      notes: 'Simulated payment recorded by owner (sample data).',
      recordedBy: user.fullName,
    });
    if (created) {
      toast.success(
        'Sample payment recorded',
        `${formatCurrency(created.amount)} logged on ${recordInvoice.invoiceNumber}.`
      );
    }
    setRecordInvoice(null);
  };

  const invoiceColumns: DataTableColumn<Invoice>[] = [
    {
      key: 'invoice',
      header: 'Invoice #',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.invoiceNumber}</p>
          <p className="text-xs text-slate-500">{row.bookingId}</p>
        </div>
      ),
    },
    {
      key: 'farmer',
      header: 'Farmer',
      render: (row) => <span className="text-xs font-medium text-slate-800">{row.farmerName}</span>,
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (row) => <span className="text-xs text-slate-600">{formatDate(row.dueDate)}</span>,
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
              onClick={() => {
                setRecordInvoice(row);
                setAmount(String(row.pendingAmount));
                setMethod('CASH');
                setError(null);
              }}
              className="btn-primary px-2.5 py-1.5 text-xs"
            >
              Record Simulated Payment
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
      render: (row) => <span className="font-semibold text-slate-900">{row.referenceNumber ?? row.id}</span>,
    },
    {
      key: 'farmer',
      header: 'Farmer',
      render: (row) => <span className="text-xs text-slate-800">{row.farmerName}</span>,
    },
    {
      key: 'method',
      header: 'Method',
      render: (row) => <span className="text-xs text-slate-600">{row.method}</span>,
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => <span className="font-semibold text-emerald-700">{formatCurrency(row.amount)}</span>,
    },
    {
      key: 'date',
      header: 'Date',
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
        title="Billing & Payments"
        description="Private business invoices, credit dues, and simulated payment records."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Simulated Sample Data" showDot={false} /> : undefined}
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          <strong>Sample data only:</strong> All invoices, credit balances, and payments here
          are simulated locally. No real financial transaction occurs, and these private vendor
          records are not exposed in the Admin dashboard.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Invoiced (Sample)"
          value={formatCurrency(totalRevenue)}
          icon={<Receipt className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Collected (Sample)"
          value={formatCurrency(totalCollected)}
          icon={<CreditCard className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Pending Dues (Sample)"
          value={formatCurrency(totalPending)}
          icon={<CreditCard className="h-5 w-5" />}
          tone={totalPending > 0 ? 'warning' : 'success'}
        />
      </div>

      <SectionCard title="Invoices" bodyClassName="p-0">
        <DataTable
          columns={invoiceColumns}
          data={myInvoices}
          keyExtractor={(row) => row.id}
          emptyTitle="No invoices generated for your business yet"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <SectionCard title="Payment Records (Simulated)" bodyClassName="p-0">
        <DataTable
          columns={paymentColumns}
          data={myPayments}
          keyExtractor={(row) => row.id}
          emptyTitle="No payments recorded yet"
          className="rounded-none border-0 shadow-none"
        />
      </SectionCard>

      <Modal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={viewInvoice ? `Invoice ${viewInvoice.invoiceNumber}` : 'Invoice'}
        description="Simulated sample invoice"
        footer={
          <button type="button" onClick={() => setViewInvoice(null)} className="btn-secondary">
            Close
          </button>
        }
      >
        {viewInvoice && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{viewInvoice.farmerName}</p>
                <p className="text-xs text-slate-500">Booking {viewInvoice.bookingId} · Due {formatDate(viewInvoice.dueDate)}</p>
              </div>
              <StatusBadge status={viewInvoice.status} />
            </div>
            <ul className="divide-y divide-slate-100 border-y border-slate-200 text-xs">
              {viewInvoice.lineItems.map((line, i) => (
                <li key={i} className="flex justify-between py-2">
                  <span>{line.description}</span>
                  <span className="font-semibold">{formatCurrency(line.amount)}</span>
                </li>
              ))}
            </ul>
            <div className="text-right text-xs space-y-1">
              <p>Total: <strong>{formatCurrency(viewInvoice.totalAmount)}</strong></p>
              <p>Paid: <strong className="text-emerald-700">{formatCurrency(viewInvoice.paidAmount)}</strong></p>
              <p>Pending: <strong className="text-amber-700">{formatCurrency(viewInvoice.pendingAmount)}</strong></p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(recordInvoice)}
        onClose={() => setRecordInvoice(null)}
        title="Record Simulated Payment"
        description={recordInvoice ? `Simulates updating ${recordInvoice.invoiceNumber} locally.` : undefined}
        size="sm"
        footer={
          <>
            <button type="button" onClick={() => setRecordInvoice(null)} className="btn-secondary">
              Cancel
            </button>
            <button type="button" onClick={handleRecordPayment} className="btn-primary">
              Save Simulated Payment
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <FormInput
            label="Amount (₹)"
            type="number"
            min="1"
            max={recordInvoice?.pendingAmount}
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setError(null);
            }}
            error={error ?? undefined}
            required
          />
          <FormSelect
            label="Method (Simulated)"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
            options={[
              { value: 'CASH', label: 'Cash (Sample)' },
              { value: 'UPI', label: 'UPI (Sample)' },
              { value: 'BANK_TRANSFER', label: 'Bank Transfer (Sample)' },
              { value: 'CARD', label: 'Card (Sample)' },
            ]}
          />
        </div>
      </Modal>
    </div>
  );
}
