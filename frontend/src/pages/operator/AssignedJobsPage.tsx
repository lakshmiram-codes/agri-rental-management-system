import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardCheck, MapPin } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Pagination } from '@/components/common/Pagination';
import { useAuth } from '@/context/AuthContext';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import type { Job } from '@/types';
import { formatDate, formatTime } from '@/utils/format';

export function AssignedJobsPage() {
  const { user } = useAuth();
  const { jobs, isPreviewMode } = useAppData();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const debouncedSearch = useDebounce(search, 200);

  // Strictly filtered to logged-in operator
  const myJobs = useMemo(
    () => jobs.filter((job) => job.operatorId === user?.id),
    [jobs, user?.id]
  );

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return myJobs.filter((job) => {
      if (q) {
        const hay = `${job.id} ${job.bookingId} ${job.farmerName} ${job.equipmentName} ${job.fieldLocation}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'PENDING_VERIFICATION') {
        return job.status === 'COMPLETED' && job.verificationStatus === 'PENDING_REVIEW';
      }
      if (statusFilter !== 'ALL' && job.status !== statusFilter) return false;
      return true;
    });
  }, [myJobs, debouncedSearch, statusFilter]);

  const pagination = usePagination(filtered, 8);

  const columns: DataTableColumn<Job>[] = [
    {
      key: 'id',
      header: 'Booking / Job ID',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-900">{row.bookingId}</p>
          <p className="text-xs text-slate-500">{row.id}</p>
        </div>
      ),
    },
    {
      key: 'farmer',
      header: 'Farmer',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.farmerName}</p>
          <p className="text-xs text-slate-500">{row.farmerPhone}</p>
        </div>
      ),
    },
    {
      key: 'equipment',
      header: 'Equipment',
      render: (row) => <span className="text-xs font-medium text-slate-800">{row.equipmentName}</span>,
    },
    {
      key: 'location',
      header: 'Field Location',
      render: (row) => (
        <span className="inline-flex items-start gap-1 text-xs text-slate-600">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-agri-700" aria-hidden="true" />
          <span>{row.fieldLocation}</span>
        </span>
      ),
    },
    {
      key: 'schedule',
      header: 'Scheduled',
      render: (row) => (
        <div className="whitespace-nowrap text-xs">
          <p className="font-medium text-slate-900">{formatDate(row.scheduledDate)}</p>
          <p className="text-slate-500">
            {formatTime(row.startTime)} · {row.estimatedDurationHours}h
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Job / Verification Status',
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <StatusBadge status={row.status} />
          {row.status === 'COMPLETED' && row.verificationStatus && (
            <StatusBadge
              status={row.verificationStatus}
              label={
                row.verificationStatus === 'PENDING_REVIEW'
                  ? 'Pending Farmer Verification'
                  : undefined
              }
              showDot={false}
            />
          )}
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <Link
          to={`/operator/execution?jobId=${encodeURIComponent(row.id)}`}
          className="btn-secondary px-2.5 py-1.5 text-xs"
        >
          <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
          {row.status === 'COMPLETED' ? 'View' : 'Execute'}
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assigned Jobs"
        description="Jobs assigned exclusively to your operator account. Text landmarks only (no live GPS tracking)."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Jobs" showDot={false} /> : undefined}
      />

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              pagination.resetPage();
            }}
            placeholder="Search booking ID, farmer, equipment, location..."
          />
        </div>
        <FilterDropdown
          label="Status"
          value={statusFilter}
          onChange={(val) => {
            setStatusFilter(val);
            pagination.resetPage();
          }}
          allLabel="All Jobs"
          options={[
            { value: 'ASSIGNED', label: 'Assigned' },
            { value: 'IN_PROGRESS', label: 'In Progress' },
            { value: 'COMPLETED', label: 'Completed' },
            { value: 'PENDING_VERIFICATION', label: 'Pending Verification' },
          ]}
        />
      </div>

      <DataTable
        columns={columns}
        data={pagination.paginatedItems}
        keyExtractor={(row) => row.id}
        emptyTitle="No assigned jobs found"
        emptyDescription="Jobs assigned to your operator account by rental owners will appear here."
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
