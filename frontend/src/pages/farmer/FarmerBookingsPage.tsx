import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, Plus } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Pagination } from '@/components/common/Pagination';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import type { Booking } from '@/types';
import { formatCurrency, formatDate, formatTime } from '@/utils/format';

export function FarmerBookingsPage() {
  const { user } = useAuth();
  const { bookings, isPreviewMode } = useAppData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const debouncedSearch = useDebounce(search, 200);

  const myBookings = useMemo(
    () => bookings.filter((bk) => bk.farmerId === user?.id),
    [bookings, user?.id]
  );

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return myBookings.filter((bk) => {
      if (q) {
        const hay = `${bk.id} ${bk.equipmentName} ${bk.ownerBusinessName} ${bk.fieldName} ${bk.assignedOperatorName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter !== 'ALL' && bk.status !== statusFilter) return false;
      if (typeFilter !== 'ALL' && bk.bookingType !== typeFilter) return false;
      return true;
    });
  }, [myBookings, debouncedSearch, statusFilter, typeFilter]);

  const pagination = usePagination(filtered, 8);

  const columns: DataTableColumn<Booking>[] = [
    {
      key: 'id',
      header: 'Booking ID',
      render: (row) => (
        <div>
          <span className="font-semibold text-slate-900">{row.id}</span>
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
          <p className="text-xs text-slate-500">{row.fieldName}</p>
        </div>
      ),
    },
    {
      key: 'schedule',
      header: 'Schedule',
      render: (row) => (
        <div className="whitespace-nowrap">
          <p className="text-slate-900">{formatDate(row.scheduledDate)}</p>
          <p className="text-xs text-slate-500">
            {formatTime(row.startTime)} · {row.durationHours}h
          </p>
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
      header: 'Assigned Operator',
      render: (row) => (
        <span className="text-xs text-slate-700">{row.assignedOperatorName ?? 'Not assigned yet'}</span>
      ),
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
        <Link
          to={`/farmer/bookings/${row.id}`}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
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
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Bookings" showDot={false} /> : undefined}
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
              pagination.resetPage();
            }}
            placeholder="Search by ID, machine, owner, operator..."
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterDropdown
            label="Type"
            value={typeFilter}
            onChange={(val) => {
              setTypeFilter(val);
              pagination.resetPage();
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
              pagination.resetPage();
            }}
            allLabel="All Statuses"
            options={[
              { value: 'PENDING', label: 'Pending' },
              { value: 'APPROVED', label: 'Approved' },
              { value: 'SCHEDULED', label: 'Scheduled' },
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

      <DataTable
        columns={columns}
        data={pagination.paginatedItems}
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
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
          />
        }
      />
    </div>
  );
}
