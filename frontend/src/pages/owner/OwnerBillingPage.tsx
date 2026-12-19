import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, CreditCard, Eye, Info, Plus, Receipt, RefreshCw } from 'lucide-react';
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
import { bookingService, paymentService } from '@/services';
import type {
  ApiError,
  BackendBookingResponse,
  BackendInvoiceResponse,
  BackendPaymentResponse,
  CreditRecordResponse,
  Invoice,
  Payment,
  PaymentMethod,
} from '@/types';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/format';

export function OwnerBillingPage() {
  const { user } = useAuth();
  const { invoices, payments, recordPreviewPayment, isPreviewMode } = useAppData();
  const { toast } = useToastContext();

  const [liveInvoices, setLiveInvoices] = useState<BackendInvoiceResponse[]>([]);
  const [livePayments, setLivePayments] = useState<BackendPaymentResponse[]>([]);
  const [liveCredits, setLiveCredits] = useState<CreditRecordResponse[]>([]);
  const [invoiceableBookings, setInvoiceableBookings] = useState<BackendBookingResponse[]>([]);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [viewPreviewInvoice, setViewPreviewInvoice] = useState<Invoice | null>(null);
  const [viewLiveInvoice, setViewLiveInvoice] = useState<BackendInvoiceResponse | null>(null);

  const [recordPreviewInvoice, setRecordPreviewInvoice] = useState<Invoice | null>(null);
  const [recordLiveInvoice, setRecordLiveInvoice] = useState<BackendInvoiceResponse | null>(null);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<Exclude<PaymentMethod, 'CREDIT'>>('CASH');
  const [payReference, setPayReference] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);

  // Create invoice modal (live mode)
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [itemDesc, setItemDesc] = useState('Equipment rental service');
  const [itemQty, setItemQty] = useState('4');
  const [itemPrice, setItemPrice] = useState('900');
  const [createCredit, setCreateCredit] = useState(false);

  const loadLiveBilling = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const [invRes, payRes, crRes, bkRes] = await Promise.all([
        paymentService.getOwnerInvoices(),
        paymentService.getOwnerPayments(),
        paymentService.getOwnerCreditRecords(),
        bookingService.getOwnerBookings({ page: 0, size: 50 }),
      ]);
      setLiveInvoices(invRes.data);
      setLivePayments(payRes.data);
      setLiveCredits(crRes.data);

      const invoicedBookingIds = new Set(invRes.data.map((i) => i.bookingId));
      const candidates = bkRes.data.items.filter(
        (b) =>
          ['COMPLETED', 'VERIFIED', 'DISPUTED'].includes(b.status) &&
          !invoicedBookingIds.has(b.id)
      );
      setInvoiceableBookings(candidates);
      if (candidates[0]) {
        setSelectedBookingId(candidates[0].id);
        setItemDesc(`${candidates[0].equipmentName} (${candidates[0].bookingReference})`);
        setItemQty(String(candidates[0].durationHours));
        const unitRate =
          Number(candidates[0].durationHours) > 0
            ? Math.round(
                Number(candidates[0].estimatedCost) / Number(candidates[0].durationHours)
              )
            : Number(candidates[0].estimatedCost);
        setItemPrice(String(unitRate));
      }
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load owner billing records.');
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

  const myPreviewInvoices = isPreviewMode ? invoices.filter((inv) => inv.ownerId === user.id) : [];
  const myPreviewPayments = isPreviewMode ? payments.filter((p) => p.ownerId === user.id) : [];

  const totalRevenue = isPreviewMode
    ? myPreviewInvoices.reduce((s, inv) => s + inv.totalAmount, 0)
    : liveInvoices.reduce((s, inv) => s + Number(inv.totalAmount), 0);
  const totalCollected = isPreviewMode
    ? myPreviewInvoices.reduce((s, inv) => s + inv.paidAmount, 0)
    : liveInvoices.reduce((s, inv) => s + Number(inv.paidAmount), 0);
  const totalPending = isPreviewMode
    ? myPreviewInvoices.reduce((s, inv) => s + inv.pendingAmount, 0)
    : liveInvoices.reduce((s, inv) => s + Number(inv.outstandingBalance), 0);

  const handleRecordPayment = async () => {
    const numeric = Number(amount);
    if (!isPreviewMode && recordLiveInvoice) {
      const maxDue = Number(recordLiveInvoice.outstandingBalance);
      if (!Number.isFinite(numeric) || numeric <= 0 || numeric > maxDue) {
        setModalError(`Enter an amount between ₹1 and ${formatCurrency(maxDue)}.`);
        return;
      }
      setSaving(true);
      try {
        await paymentService.recordPayment({
          invoiceId: recordLiveInvoice.id,
          amount: numeric,
          method,
          externalReference: payReference.trim() || undefined,
          notes: 'Manual payment recorded by owner (tracking only).',
        });
        toast.success(
          'Payment recorded (tracking only)',
          `${formatCurrency(numeric)} logged on ${recordLiveInvoice.invoiceNumber}.`
        );
        setRecordLiveInvoice(null);
        await loadLiveBilling();
      } catch (err) {
        const apiErr = err as ApiError;
        setModalError(apiErr.message || 'Unable to record payment.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!recordPreviewInvoice) return;
    if (!Number.isFinite(numeric) || numeric <= 0 || numeric > recordPreviewInvoice.pendingAmount) {
      setModalError(
        `Enter an amount between ₹1 and ${formatCurrency(recordPreviewInvoice.pendingAmount)}.`
      );
      return;
    }
    const created = recordPreviewPayment({
      invoiceId: recordPreviewInvoice.id,
      amount: numeric,
      method,
      notes: 'Simulated payment recorded by owner (sample data).',
      recordedBy: user.fullName,
    });
    if (created) {
      toast.success(
        'Sample payment recorded',
        `${formatCurrency(created.amount)} logged on ${recordPreviewInvoice.invoiceNumber}.`
      );
    }
    setRecordPreviewInvoice(null);
  };

  const handleCreateInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedBookingId || !itemDesc.trim() || Number(itemQty) <= 0 || Number(itemPrice) <= 0) {
      toast.warning('Select a completed booking and enter valid line item details.');
      return;
    }
    setSaving(true);
    try {
      const res = await paymentService.createInvoice({
        bookingId: selectedBookingId,
        lineItems: [
          {
            description: itemDesc.trim(),
            quantity: Number(itemQty),
            unit: 'hr',
            unitPrice: Number(itemPrice),
          },
        ],
        createCreditRecord: createCredit,
      });
      toast.success('Invoice created', `${res.data.invoiceNumber} issued.`);
      setCreateOpen(false);
      await loadLiveBilling();
    } catch (err) {
      const apiErr = err as ApiError;
      toast.error('Unable to create invoice', apiErr.message);
    } finally {
      setSaving(false);
    }
  };

  const liveInvoiceColumns: DataTableColumn<BackendInvoiceResponse>[] = [
    {
      key: 'invoice',
      header: 'Invoice #',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.invoiceNumber}</p>
          <p className="text-xs text-slate-500">{row.bookingReference}</p>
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
      render: (row) => (
        <span className="font-medium text-slate-900">{formatCurrency(Number(row.totalAmount))}</span>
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
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setViewLiveInvoice(row)}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            View
          </button>
          {Number(row.outstandingBalance) > 0 && row.status !== 'CANCELLED' && (
            <button
              type="button"
              onClick={() => {
                setRecordLiveInvoice(row);
                setRecordPreviewInvoice(null);
                setAmount(String(row.outstandingBalance));
                setMethod('CASH');
                setPayReference('');
                setModalError(null);
              }}
              className="btn-primary px-2.5 py-1.5 text-xs"
            >
              Record Payment
            </button>
          )}
        </div>
      ),
    },
  ];

  const livePaymentColumns: DataTableColumn<BackendPaymentResponse>[] = [
    {
      key: 'ref',
      header: 'Reference',
      render: (row) => <span className="font-semibold text-slate-900">{row.paymentReference}</span>,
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
      render: (row) => (
        <span className="font-semibold text-emerald-700">{formatCurrency(Number(row.amount))}</span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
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

  const creditColumns: DataTableColumn<CreditRecordResponse>[] = [
    {
      key: 'inv',
      header: 'Invoice #',
      render: (row) => <span className="font-semibold text-slate-900">{row.invoiceNumber}</span>,
    },
    {
      key: 'farmer',
      header: 'Farmer',
      render: (row) => <span className="text-xs text-slate-800">{row.farmerName}</span>,
    },
    {
      key: 'total',
      header: 'Credit Total',
      render: (row) => <span className="text-xs">{formatCurrency(Number(row.totalAmount))}</span>,
    },
    {
      key: 'outstanding',
      header: 'Outstanding',
      render: (row) => (
        <span className="font-semibold text-amber-700">
          {formatCurrency(Number(row.outstandingAmount))}
        </span>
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
            onClick={() => setViewPreviewInvoice(row)}
            className="btn-secondary px-2.5 py-1.5 text-xs"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            View
          </button>
          {row.pendingAmount > 0 && (
            <button
              type="button"
              onClick={() => {
                setRecordPreviewInvoice(row);
                setRecordLiveInvoice(null);
                setAmount(String(row.pendingAmount));
                setMethod('CASH');
                setModalError(null);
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

  const previewPaymentColumns: DataTableColumn<Payment>[] = [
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

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading owner billing records..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing & Payments"
        description="Private business invoices, credit records, and manual payment tracking."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Simulated Sample Data" showDot={false} />
          ) : undefined
        }
        actions={
          !isPreviewMode && invoiceableBookings.length > 0 ? (
            <button type="button" onClick={() => setCreateOpen(true)} className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Invoice
            </button>
          ) : undefined
        }
      />

      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
        <p>
          {isPreviewMode ? (
            <>
              <strong>Sample data only:</strong> All invoices, credit balances, and payments here are
              simulated locally.
            </>
          ) : (
            <>
              <strong>Manual tracking only (TRACKING_ONLY_NO_GATEWAY):</strong> Record payments
              after verifying offline UPI, cash, card, or bank transfer receipt. Private vendor
              records are isolated from Admin dashboards.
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

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title="Total Invoiced"
          value={formatCurrency(totalRevenue)}
          icon={<Receipt className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          title="Collected"
          value={formatCurrency(totalCollected)}
          icon={<CreditCard className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          title="Pending Dues"
          value={formatCurrency(totalPending)}
          icon={<CreditCard className="h-5 w-5" />}
          tone={totalPending > 0 ? 'warning' : 'success'}
        />
      </div>

      <SectionCard title="Invoices" bodyClassName="p-0">
        {isPreviewMode ? (
          <DataTable
            columns={previewInvoiceColumns}
            data={myPreviewInvoices}
            keyExtractor={(row) => row.id}
            emptyTitle="No invoices generated for your business yet"
            className="rounded-none border-0 shadow-none"
          />
        ) : (
          <DataTable
            columns={liveInvoiceColumns}
            data={liveInvoices}
            keyExtractor={(row) => row.id}
            emptyTitle="No invoices generated for your business yet"
            className="rounded-none border-0 shadow-none"
          />
        )}
      </SectionCard>

      <SectionCard title="Payment Records (Tracking Only)" bodyClassName="p-0">
        {isPreviewMode ? (
          <DataTable
            columns={previewPaymentColumns}
            data={myPreviewPayments}
            keyExtractor={(row) => row.id}
            emptyTitle="No payments recorded yet"
            className="rounded-none border-0 shadow-none"
          />
        ) : (
          <DataTable
            columns={livePaymentColumns}
            data={livePayments}
            keyExtractor={(row) => row.id}
            emptyTitle="No payments recorded yet"
            className="rounded-none border-0 shadow-none"
          />
        )}
      </SectionCard>

      {!isPreviewMode && (
        <SectionCard title="Credit Records" bodyClassName="p-0">
          <DataTable
            columns={creditColumns}
            data={liveCredits}
            keyExtractor={(row) => row.id}
            emptyTitle="No credit records"
            className="rounded-none border-0 shadow-none"
          />
        </SectionCard>
      )}

      {/* View Invoice Modal */}
      <Modal
        open={Boolean(viewPreviewInvoice || viewLiveInvoice)}
        onClose={() => {
          setViewPreviewInvoice(null);
          setViewLiveInvoice(null);
        }}
        title={
          viewLiveInvoice
            ? `Invoice ${viewLiveInvoice.invoiceNumber}`
            : viewPreviewInvoice
              ? `Invoice ${viewPreviewInvoice.invoiceNumber}`
              : 'Invoice'
        }
        description={viewLiveInvoice ? viewLiveInvoice.paymentMode : 'Simulated sample invoice'}
        footer={
          <button
            type="button"
            onClick={() => {
              setViewPreviewInvoice(null);
              setViewLiveInvoice(null);
            }}
            className="btn-secondary"
          >
            Close
          </button>
        }
      >
        {(viewLiveInvoice || viewPreviewInvoice) && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-slate-900">
                  {viewLiveInvoice ? viewLiveInvoice.farmerName : viewPreviewInvoice!.farmerName}
                </p>
                <p className="text-xs text-slate-500">
                  Booking{' '}
                  {viewLiveInvoice
                    ? viewLiveInvoice.bookingReference
                    : viewPreviewInvoice!.bookingId}{' '}
                  · Due{' '}
                  {formatDate(
                    viewLiveInvoice ? viewLiveInvoice.dueDate : viewPreviewInvoice!.dueDate
                  )}
                </p>
              </div>
              <StatusBadge
                status={viewLiveInvoice ? viewLiveInvoice.status : viewPreviewInvoice!.status}
              />
            </div>
            <ul className="divide-y divide-slate-100 border-y border-slate-200 text-xs">
              {(viewLiveInvoice
                ? viewLiveInvoice.lineItems
                : viewPreviewInvoice!.lineItems
              ).map((line, i) => (
                <li key={i} className="flex justify-between py-2">
                  <span>{line.description}</span>
                  <span className="font-semibold">{formatCurrency(Number(line.amount))}</span>
                </li>
              ))}
            </ul>
            <div className="text-right text-xs space-y-1">
              <p>
                Total:{' '}
                <strong>
                  {formatCurrency(
                    Number(
                      viewLiveInvoice
                        ? viewLiveInvoice.totalAmount
                        : viewPreviewInvoice!.totalAmount
                    )
                  )}
                </strong>
              </p>
              <p>
                Paid:{' '}
                <strong className="text-emerald-700">
                  {formatCurrency(
                    Number(
                      viewLiveInvoice
                        ? viewLiveInvoice.paidAmount
                        : viewPreviewInvoice!.paidAmount
                    )
                  )}
                </strong>
              </p>
              <p>
                Pending:{' '}
                <strong className="text-amber-700">
                  {formatCurrency(
                    Number(
                      viewLiveInvoice
                        ? viewLiveInvoice.outstandingBalance
                        : viewPreviewInvoice!.pendingAmount
                    )
                  )}
                </strong>
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(recordPreviewInvoice || recordLiveInvoice)}
        onClose={() => {
          setRecordPreviewInvoice(null);
          setRecordLiveInvoice(null);
        }}
        title={isPreviewMode ? 'Record Simulated Payment' : 'Record Verified Payment'}
        description={
          recordLiveInvoice
            ? `Manual tracking record for ${recordLiveInvoice.invoiceNumber}.`
            : recordPreviewInvoice
              ? `Simulates updating ${recordPreviewInvoice.invoiceNumber} locally.`
              : undefined
        }
        size="sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => {
                setRecordPreviewInvoice(null);
                setRecordLiveInvoice(null);
              }}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleRecordPayment()}
              className="btn-primary"
            >
              {saving ? 'Recording...' : 'Save Payment'}
            </button>
          </>
        }
      >
        <div className="space-y-3">
          <FormInput
            label="Amount (₹)"
            type="number"
            min="1"
            max={
              recordLiveInvoice
                ? Number(recordLiveInvoice.outstandingBalance)
                : recordPreviewInvoice?.pendingAmount
            }
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value);
              setModalError(null);
            }}
            error={modalError ?? undefined}
            required
          />
          <FormSelect
            label="Payment Method"
            value={method}
            onChange={(e) => setMethod(e.target.value as Exclude<PaymentMethod, 'CREDIT'>)}
            options={[
              { value: 'CASH', label: 'Cash' },
              { value: 'UPI', label: 'UPI' },
              { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
              { value: 'CARD', label: 'Card' },
            ]}
          />
          {!isPreviewMode && (
            <FormInput
              label="External Reference (optional)"
              value={payReference}
              onChange={(e) => setPayReference(e.target.value)}
              placeholder="UPI UTR or bank receipt #"
            />
          )}
        </div>
      </Modal>

      {/* Create Invoice Modal (live mode) */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Invoice"
        description="Totals are calculated server-side from line items."
        footer={
          <>
            <button type="button" onClick={() => setCreateOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              form="create-invoice-form"
              className="btn-primary"
            >
              {saving ? 'Creating...' : 'Issue Invoice'}
            </button>
          </>
        }
      >
        <form id="create-invoice-form" onSubmit={handleCreateInvoice} className="space-y-3">
          <FormSelect
            label="Completed / Verified Booking"
            value={selectedBookingId}
            onChange={(e) => setSelectedBookingId(e.target.value)}
            options={invoiceableBookings.map((b) => ({
              value: b.id,
              label: `${b.bookingReference} — ${b.farmerName} (${b.equipmentName})`,
            }))}
          />
          <FormInput
            label="Line Item Description"
            value={itemDesc}
            onChange={(e) => setItemDesc(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <FormInput
              label="Quantity (hrs)"
              type="number"
              min="0.5"
              step="0.5"
              value={itemQty}
              onChange={(e) => setItemQty(e.target.value)}
              required
            />
            <FormInput
              label="Unit Price (₹)"
              type="number"
              min="1"
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
              required
            />
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={createCredit}
              onChange={(e) => setCreateCredit(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-agri-700"
            />
            <span>Create credit record for deferred settlement</span>
          </label>
        </form>
      </Modal>
    </div>
  );
}
