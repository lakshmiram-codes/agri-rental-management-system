import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, Eye, Plus, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Pagination } from '@/components/common/Pagination';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import { bookingService } from '@/services';
import type { ApiError, BackendBookingResponse, Booking, BookingStatus } from '@/types';
import { formatCurrency, formatDate, formatDateTime, formatTime } from '@/utils/format';

const PAGE_SIZE = 8;

interface BookingRowItem {
  id: string;
  reference: string;
  bookingType: Booking['bookingType'];
  equipmentName: string;
  fieldLabel: string;
  scheduleDateLabel: string;
  scheduleSubLabel: string;
  ownerBusinessName: string;
  operatorLabel: string;
  estimatedCost: number;
  status: BookingStatus;
}

function mapPreviewBooking(row: Booking): BookingRowItem {
  return {
    id: row.id,
    reference: row.id,
    bookingType: row.bookingType,
    equipmentName: row.equipmentName,
    fieldLabel: row.fieldName,
    scheduleDateLabel: formatDate(row.scheduledDate),
    scheduleSubLabel: `${formatTime(row.startTime)} · ${row.durationHours}h`,
    ownerBusinessName: row.ownerBusinessName,
    operatorLabel: row.assignedOperatorName ?? 'Not assigned yet',
    estimatedCost: row.estimatedCost,
    status: row.status,
  };
}

function mapBackendBooking(row: BackendBookingResponse): BookingRowItem {
  return {
    id: row.id,
    reference: row.bookingReference,
    bookingType: row.bookingType,
    equipmentName: row.equipmentName,
    fieldLabel: row.fieldLocation,
    scheduleDateLabel: formatDate(row.startDateTime),
    scheduleSubLabel: `${formatDateTime(row.startDateTime)} · ${Number(row.durationHours)}h`,
    ownerBusinessName: row.ownerBusinessName,
    operatorLabel: row.assignedUnitNumber ? `Unit #${row.assignedUnitNumber}` : 'Pending allocation',
    estimatedCost: Number(row.estimatedCost),
    status: row.status,
  };
}

export function FarmerBookingsPage() {
  const { user } = useAuth();
  const { bookings, isPreviewMode } = useAppData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [livePage, setLivePage] = useState(1);

  const [liveBookings, setLiveBookings] = useState<BookingRowItem[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [liveTotalPages, setLiveTotalPages] = useState(1);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 200);

  const loadLiveBookings = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await bookingService.getBookings({
        status: statusFilter !== 'ALL' ? (statusFilter as BookingStatus) : undefined,
        page: Math.max(0, livePage - 1),
        size: PAGE_SIZE,
      });
      setLiveBookings(res.data.items.map(mapBackendBooking));
      setLiveTotal(res.data.total);
      setLiveTotalPages(Math.max(1, res.data.totalPages));
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode, statusFilter, livePage]);

  useEffect(() => {
    if (!isPreviewMode && user) {
      void loadLiveBookings();
    }
  }, [isPreviewMode, user, loadLiveBookings]);

  const myPreviewBookings = useMemo(
    () => (isPreviewMode ? bookings.filter((bk) => bk.farmerId === user?.id).map(mapPreviewBooking) : []),
    [isPreviewMode, bookings, user?.id]
  );

  const filtered = useMemo(() => {
    const base = isPreviewMode ? myPreviewBookings : liveBookings;
    const q = debouncedSearch.trim().toLowerCase();
    return base.filter((bk) => {
      if (q) {
        const hay = `${bk.reference} ${bk.equipmentName} ${bk.ownerBusinessName} ${bk.fieldLabel} ${bk.operatorLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (isPreviewMode && statusFilter !== 'ALL' && bk.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && bk.bookingType !== typeFilter) return false;
      return true;
    });
  }, [isPreviewMode, myPreviewBookings, liveBookings, debouncedSearch, statusFilter, typeFilter]);

  const previewPagination = usePagination(filtered, PAGE_SIZE);
  const rows = isPreviewMode ? previewPagination.paginatedItems : filtered;

  const currentPage = isPreviewMode ? previewPagination.currentPage : livePage;
  const totalPages = isPreviewMode ? previewPagination.totalPages : liveTotalPages;
  const totalItems = isPreviewMode ? previewPagination.totalItems : liveTotal;
  const startIndex = isPreviewMode
    ? previewPagination.startIndex
    : totalItems === 0
      ? 0
      : (livePage - 1) * PAGE_SIZE + 1;
  const endIndex = isPreviewMode
    ? previewPagination.endIndex
    : Math.min(livePage * PAGE_SIZE, totalItems);

  const resetPage = () => {
    if (isPreviewMode) {
      previewPagination.resetPage();
    } else {
      setLivePage(1);
    }
  };

  const columns: DataTableColumn<BookingRowItem>[] = [
    {
      key: 'id',
      header: 'Booking ID',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">{row.reference}</span>
          {row.bookingType === 'GROUP' && (
            <span className="ml-1.5 rounded bg-agri-100 px-1.5 py-0.5 text-[10px] font-semibold text-agri-800">
              GROUP
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Equipment & Field',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.equipmentName}</p>
          <p className="text-xs text-slate-500">{row.fieldLabel}</p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-slate-900">{row.scheduleDateLabel}</p>
          <p className="text-xs text-slate-500">{row.scheduleSubLabel}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) => <span className="text-xs text-slate-700">{row.ownerBusinessName}</span>,
    },
    {
      key: 'operator',
      header: 'Allocation / Operator',
      render: (row) => <span className="text-xs text-slate-700">{row.operatorLabel}</span>,
    },
    {
      key: 'cost',
      header: 'Est. Cost',
      render: (row) => (
        <span className="font-semibold text-slate-900">{formatCurrency(row.estimatedCost)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <Link to={`/farmer/bookings/${row.id}`} className="btn-secondary px-2.5 py-1.5 text-xs">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Details
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Bookings"
        description="Track equipment requests, operator assignments, and job progress."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Bookings" showDot={false} />
          ) : undefined
        }
        actions={
          <Link to="/farmer/book" className="btn-primary">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Booking
          </Link>
        }
      />

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              if (isPreviewMode) previewPagination.resetPage();
            }}
            placeholder="Search by ID, machine, owner, field..."
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterDropdown
            label="Type"
            value={typeFilter}
            onChange={(val) => {
              setTypeFilter(val);
              if (isPreviewMode) previewPagination.resetPage();
            }}
            allLabel="All Types"
            options={[
              { value: 'INDIVIDUAL', label: 'Individual' },
              { value: 'GROUP', label: 'Group' },
            ]}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              resetPage();
            }}
            allLabel="All Statuses"
            options={[
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'ASSIGNED', label: 'Assigned' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'COMPLETED', label: 'Completed' },
              { value: 'VERIFIED', label: 'Verified' },
              { value: 'DISPUTED', label: 'Disputed' },
              { value: 'REJECTED', label: 'Rejected' },
              { value: 'CANCELLED', label: 'Cancelled' },
            ]}
          />
        </div>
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
            onClick={() => void loadLiveBookings()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      {!isPreviewMode && loading ? (
        <LoadingSpinner label="Loading bookings..." />
      ) : (
        <DataTable
          columns={columns}
          data={rows}
          keyExtractor={(row) => row.id}
          emptyTitle="No bookings match your filters"
          emptyDescription="Place a new equipment booking or adjust your search criteria."
          emptyAction={
            <Link to="/farmer/book" className="btn-primary">
              Book Equipment
            </Link>
          }
          footer={
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={totalItems}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={(nextPage) => {
                if (isPreviewMode) {
                  previewPagination.setPage(nextPage);
                } else {
                  setLivePage(nextPage);
                }
              }}
            />
          }
        />
      )}
    </div>
  );
}
