import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CreditCard, Eye, Info, Receipt, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { SectionCard } from '@/components/dashboard/SectionCard';
import { Modal } from '@/components/common/Modal';
import { FormInput } from '@/components/forms/FormInput';
import { FormSelect } from '@/components/forms/FormSelect';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useToastContext } from '@/context/ToastContext';
import { farmerService, paymentService } from '@/services';
import type {
  ApiError,
  BackendInvoiceResponse,
  FarmerInvoiceSummaryResponse,
  FarmerPaymentSummaryResponse,
  FarmerProfileResponse,
  Invoice,
  Payment,
  PaymentMethod,
} from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';

export function FarmerPaymentsPage() {
  const { user } = useAuth();
  const { invoices, payments, farmers, recordPreviewPayment, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [profile, setProfile] = useState<FarmerProfileResponse | null>(null);
  const [liveInvoices, setLiveInvoices] = useState<FarmerInvoiceSummaryResponse[]>([]);
  const [livePayments, setLivePayments] = useState<FarmerPaymentSummaryResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const [viewPreviewInvoice, setViewPreviewInvoice] = useState<Invoice | null>(null);
  const [viewLiveInvoice, setViewLiveInvoice] = useState<BackendInvoiceResponse | null>(null);
  const [loadingInvoiceDetail, setLoadingInvoiceDetail] = useState(false);

  const [payInvoice, setPayInvoice] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentMethod>('UPI');
  const [payError, setPayError] = useState<string | null>(null);

  const loadLiveBilling = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [profileRes, invRes, payRes] = await Promise.all([
        farmerService.getProfile(),
        farmerService.getInvoices(0, 50),
        farmerService.getPayments(0, 50),
      ]);
      setProfile(profileRes.data);
      setLiveInvoices(invRes.data.items);
      setLivePayments(payRes.data.items);
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load invoices and payments.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveBilling();
    }
  }, [isPreviewMode, user, loadLiveBilling]);

  if (!user) return null;

  const myInvoices = isPreviewMode ? invoices.filter((inv) => inv.farmerId === user.id) : [];
  const myPayments = isPreviewMode ? payments.filter((p) => p.farmerId === user.id) : [];
  const farmerRecord = isPreviewMode ? farmers.find((f) => f.id === user.id) : null;

  const totalBilled = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.totalAmount, 0)
    : liveInvoices.reduce((s, inv) => s + Number(inv.totalAmount), 0);
  const totalPaid = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.paidAmount, 0)
    : liveInvoices.reduce((s, inv) => s + Number(inv.paidAmount), 0);
  const totalPending = isPreviewMode
    ? myInvoices.reduce((s, inv) => s + inv.pendingAmount, 0)
    : liveInvoices.reduce((s, inv) => s + Number(inv.outstandingBalance), 0);

  const handleViewLiveInvoice = async (invoiceId: string) => {
    setLoadingInvoiceDetail(true);
    try {
      const res = await paymentService.getInvoiceById(invoiceId);
      setViewLiveInvoice(res.data);
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to load invoice details', apiErr.message);
    } finally {
      setLoadingInvoiceDetail(false);
    }
  };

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

  const liveInvoiceColumns: DataTableColumn<FarmerInvoiceSummaryResponse>[] = [
    {
      key: 'number',
      header: 'Invoice #',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.invoiceNumber}</p>
          <p className="text-xs text-slate-500">Booking {row.bookingReference}</p>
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
      render: (row) => (
        <span className="font-medium text-slate-900">
          {formatCurrency(Number(row.totalAmount))}
        </span>
      ),
    },
    {
      key: 'pending',
      header: 'Outstanding',
      render: (row) => (
        <span
          className={
            Number(row.outstandingBalance) > 0
              ? 'font-semibold text-amber-700'
              : 'text-emerald-700'
          }
        >
          {formatCurrency(Number(row.outstandingBalance))}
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
        <button
          type="button"
          disabled={loadingInvoiceDetail}
          onClick={() => void handleViewLiveInvoice(row.id)}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          View
        </button>
      ),
    },
  ];

  const livePaymentColumns: DataTableColumn<FarmerPaymentSummaryResponse>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.paymentReference}</p>
          <p className="text-xs text-slate-500">Invoice {row.invoiceNumber}</p>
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
      render: (row) => (
        <span className="font-semibold text-emerald-700">
          {formatCurrency(Number(row.amount))}
        </span>
      ),
    },
    {
      key: 'date',
      header: 'Recorded',
      render: (row) => (
        <span className="text-xs text-slate-600">{formatDateTime(row.paidAt ?? row.createdAt)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  const previewInvoiceColumns: DataTableColumn<Invoice>[] = [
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
            onClick={() => setViewPreviewInvoice(row)}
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

  const previewPaymentColumns: DataTableColumn<Payment>[] = [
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

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading invoices and payment records..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & Credit"
        description={
          isPreviewMode
            ? 'Review sample invoices, simulated payment history, and credit balance.'
            : 'Review your rental invoices, recorded manual payments, and credit exposure.'
        }
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Simulated Sample Data" showDot={false} />
          ) : undefined
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          {isPreviewMode ? (
            <>
              <strong>No real payment gateway is connected.</strong> Invoices and payment actions on
              this page are simulated in browser local preview state only.
            </>
          ) : (
            <>
              <strong>Manual payment tracking only (no online payment gateway configured).</strong>{' '}
              Payments are recorded by the rental owner upon receipt of UPI, cash, card, or bank
              transfer.
            </>
          )}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button
            type="button"
            onClick={() => void loadLiveBilling()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Billed"
          value={formatCurrency(totalBilled)}
          subtitle={isPreviewMode ? 'Sample invoices' : 'Issued invoices'}
          icon={<Receipt className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Total Paid"
          value={formatCurrency(totalPaid)}
          subtitle={isPreviewMode ? 'Simulated payments' : 'Recorded payments'}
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
          title={isPreviewMode ? 'Sample Credit Limit' : 'Pending Credit'}
          value={formatCurrency(
            isPreviewMode
              ? farmerRecord?.creditLimit ?? 0
              : Number(profile?.pendingCredit ?? 0)
          )}
          subtitle={
            isPreviewMode
              ? 'Available seasonal limit'
              : `Limit: ${formatCurrency(Number(profile?.creditLimit ?? 0))}`
          }
          icon={<CreditCard className="h-5 w-5" />}
          tone="info"
        />
      </div>

      <SectionCard
        title="Invoices"
        description="Invoices linked to your completed/verified bookings."
        bodyClassName="p-0"
      >
        {isPreviewMode ? (
          <DataTable
            columns={previewInvoiceColumns}
            data={myInvoices}
            keyExtractor={(row) => row.id}
            emptyTitle="No invoices yet"
            emptyDescription="Invoices appear once you submit equipment bookings."
            className="rounded-none border-0 shadow-none"
          />
        ) : (
          <DataTable
            columns={liveInvoiceColumns}
            data={liveInvoices}
            keyExtractor={(row) => row.id}
            emptyTitle="No invoices yet"
            emptyDescription="Invoices created by equipment owners will appear here."
            className="rounded-none border-0 shadow-none"
          />
        )}
      </SectionCard>

      <SectionCard
        title={isPreviewMode ? 'Payment History (Simulated)' : 'Payment History (Tracking Only)'}
        description="Recorded transactions."
        bodyClassName="p-0"
      >
        {isPreviewMode ? (
          <DataTable
            columns={previewPaymentColumns}
            data={myPayments}
            keyExtractor={(row) => row.id}
            emptyTitle="No payments recorded yet"
            emptyDescription="Use the Simulate Pay button on an open invoice to simulate a payment."
            className="rounded-none border-0 shadow-none"
          />
        ) : (
          <DataTable
            columns={livePaymentColumns}
            data={livePayments}
            keyExtractor={(row) => row.id}
            emptyTitle="No payments recorded yet"
            emptyDescription="Payments recorded by rental owners against your invoices will appear here."
            className="rounded-none border-0 shadow-none"
          />
        )}
      </SectionCard>

      {/* Live Invoice details modal */}
      <Modal
        open={Boolean(viewLiveInvoice)}
        onClose={() => setViewLiveInvoice(null)}
        title={viewLiveInvoice ? `Invoice ${viewLiveInvoice.invoiceNumber}` : 'Invoice'}
        description={viewLiveInvoice ? `Tracking mode: ${viewLiveInvoice.paymentMode}` : undefined}
        footer={
          <button type="button" onClick={() => setViewLiveInvoice(null)} className="btn-secondary">
            Close
          </button>
        }
      >
        {viewLiveInvoice && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{viewLiveInvoice.ownerBusinessName}</p>
                <p className="text-xs text-slate-500">
                  Issued {formatDate(viewLiveInvoice.issueDate)} · Due{' '}
                  {formatDate(viewLiveInvoice.dueDate)}
                </p>
              </div>
              <StatusBadge status={viewLiveInvoice.status} />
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
                {viewLiveInvoice.lineItems.map((line) => (
                  <tr key={line.id}>
                    <td className="px-3 py-2 text-slate-800">{line.description}</td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {Number(line.quantity)} {line.unit ?? ''}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatCurrency(Number(line.unitPrice))}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-slate-900">
                      {formatCurrency(Number(line.amount))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-right text-xs">
              <p>
                Subtotal: <strong>{formatCurrency(Number(viewLiveInvoice.subtotal))}</strong>
              </p>
              {Number(viewLiveInvoice.extraCharges) > 0 && (
                <p>
                  Extra Charges:{' '}
                  <strong>{formatCurrency(Number(viewLiveInvoice.extraCharges))}</strong>
                </p>
              )}
              {Number(viewLiveInvoice.taxAmount) > 0 && (
                <p>
                  Tax: <strong>{formatCurrency(Number(viewLiveInvoice.taxAmount))}</strong>
                </p>
              )}
              <p>
                Total:{' '}
                <strong className="text-slate-900">
                  {formatCurrency(Number(viewLiveInvoice.totalAmount))}
                </strong>
              </p>
              <p>
                Paid:{' '}
                <strong className="text-emerald-700">
                  {formatCurrency(Number(viewLiveInvoice.paidAmount))}
                </strong>
              </p>
              <p className="text-sm">
                Outstanding:{' '}
                <strong className="text-amber-700">
                  {formatCurrency(Number(viewLiveInvoice.outstandingBalance))}
                </strong>
              </p>
            </div>
            {viewLiveInvoice.notes && (
              <p className="text-xs text-slate-500">{viewLiveInvoice.notes}</p>
            )}
          </div>
        )}
      </Modal>

      {/* Preview Invoice details modal */}
      <Modal
        open={Boolean(viewPreviewInvoice)}
        onClose={() => setViewPreviewInvoice(null)}
        title={viewPreviewInvoice ? `Invoice ${viewPreviewInvoice.invoiceNumber}` : 'Invoice'}
        description="Sample invoice preview"
        footer={
          <button
            type="button"
            onClick={() => setViewPreviewInvoice(null)}
            className="btn-secondary"
          >
            Close
          </button>
        }
      >
        {viewPreviewInvoice && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">{viewPreviewInvoice.ownerBusinessName}</p>
                <p className="text-xs text-slate-500">
                  Issued {formatDate(viewPreviewInvoice.issueDate)} · Due{' '}
                  {formatDate(viewPreviewInvoice.dueDate)}
                </p>
              </div>
              <StatusBadge status={viewPreviewInvoice.status} />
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
                {viewPreviewInvoice.lineItems.map((line, i) => (
                  <tr key={i}>
                    <td className="px-3 py-2 text-slate-800">{line.description}</td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {line.quantity} {line.unit}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-600">
                      {formatCurrency(line.unitPrice)}
                    </td>
                    <td className="px-3 py-2 text-right font-medium text-slate-900">
                      {formatCurrency(line.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-right text-xs">
              <p>
                Total:{' '}
                <strong className="text-slate-900">
                  {formatCurrency(viewPreviewInvoice.totalAmount)}
                </strong>
              </p>
              <p>
                Paid:{' '}
                <strong className="text-emerald-700">
                  {formatCurrency(viewPreviewInvoice.paidAmount)}
                </strong>
              </p>
              <p className="text-sm">
                Pending:{' '}
                <strong className="text-amber-700">
                  {formatCurrency(viewPreviewInvoice.pendingAmount)}
                </strong>
              </p>
            </div>
            {viewPreviewInvoice.notes && (
              <p className="text-xs text-slate-500">{viewPreviewInvoice.notes}</p>
            )}
          </div>
        )}
      </Modal>

      {/* Simulated payment modal (preview mode only) */}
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
