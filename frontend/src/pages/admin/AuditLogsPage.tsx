import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { Pagination } from '@/components/common/Pagination';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import { adminService } from '@/services';
import type { ApiError, AuditActionStatus, BackendAuditLogResponse } from '@/types';
import { formatDateTime } from '@/utils/format';

const PAGE_SIZE = 20;

interface AuditRow {
  id: string;
  createdAt: string;
  actorName: string;
  actorRole: string;
  action: string;
  targetEntity: string;
  targetId?: string | null;
  details: string;
  status: AuditActionStatus;
}

/**
 * Platform audit log view — immutable read-only operational events, no private financial payloads.
 */
export function AuditLogsPage() {
  const { auditLogs, isPreviewMode } = useAppData();

  const [liveLogs, setLiveLogs] = useState<BackendAuditLogResponse[]>([]);
  const [liveTotal, setLiveTotal] = useState(0);
  const [liveTotalPages, setLiveTotalPages] = useState(1);
  const [livePage, setLivePage] = useState(1);
  const [loading, setLoading] = useState(!isPreviewMode);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const debouncedSearch = useDebounce(search, 200);

  const loadLiveLogs = useCallback(async () => {
    if (isPreviewMode) return;
    setLoading(true);
    setError(null);
    try {
      const res = await adminService.getAuditLogs(Math.max(0, livePage - 1), PAGE_SIZE);
      setLiveLogs(res.data.items);
      setLiveTotal(res.data.total);
      setLiveTotalPages(Math.max(1, res.data.totalPages));
    } catch (err) {
      const apiErr = err as ApiError;
      setError(apiErr.message || 'Unable to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [isPreviewMode, livePage]);

  useEffect(() => {
    if (!isPreviewMode) {
      void loadLiveLogs();
    }
  }, [isPreviewMode, loadLiveLogs]);

  const filtered = useMemo<AuditRow[]>(() => {
    const base: AuditRow[] = isPreviewMode ? auditLogs : liveLogs;
    const q = debouncedSearch.trim().toLowerCase();
    return base.filter((log) => {
      if (
        q &&
        !`${log.action} ${log.actorName} ${log.targetEntity} ${log.details}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      if (roleFilter !== 'ALL' && log.actorRole !== roleFilter) return false;
      if (statusFilter !== 'ALL' && log.status !== statusFilter) return false;
      return true;
    });
  }, [isPreviewMode, auditLogs, liveLogs, debouncedSearch, roleFilter, statusFilter]);

  const previewPagination = usePagination(filtered, 10);
  const rows = isPreviewMode ? previewPagination.paginatedItems : filtered;

  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: 'time',
      header: 'Date & Time',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-slate-600">
          {formatDateTime(row.createdAt)}
        </span>
      ),
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div>
          <p className="text-xs font-semibold text-slate-900">{row.actorName}</p>
          <p className="text-[11px] text-slate-500">{row.actorRole}</p>
        </div>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-800">
          {row.action}
        </span>
      ),
    },
    {
      key: 'target',
      header: 'Entity',
      render: (row) => (
        <span className="text-xs text-slate-700">
          {row.targetEntity}
          {row.targetId ? ` (${row.targetId.slice(0, 12)})` : ''}
        </span>
      ),
    },
    {
      key: 'details',
      header: 'Summary',
      render: (row) => <span className="text-xs text-slate-600">{row.details}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
  ];

  if (!isPreviewMode && loading) {
    return <LoadingSpinner label="Loading immutable audit logs..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Read-only platform-level administrative and security events without exposing private business financials."
        badge={
          isPreviewMode ? (
            <StatusBadge status="PENDING" label="Sample Logs" showDot={false} />
          ) : undefined
        }
      />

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
            onClick={() => void loadLiveLogs()}
            className="btn-secondary px-3 py-1.5 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              if (isPreviewMode) previewPagination.resetPage();
            }}
            placeholder="Search action, actor, or summary..."
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterDropdown
            label="Actor Role"
            value={roleFilter}
            onChange={(val) => {
              setRoleFilter(val);
              if (isPreviewMode) previewPagination.resetPage();
            }}
            allLabel="All Actors"
            options={[
              { value: 'ADMIN', label: 'Admin' },
              { value: 'OWNER', label: 'Owner' },
              { value: 'OPERATOR', label: 'Operator' },
              { value: 'FARMER', label: 'Farmer' },
              { value: 'SYSTEM', label: 'System' },
            ]}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              if (isPreviewMode) previewPagination.resetPage();
            }}
            allLabel="All Statuses"
            options={[
              { value: 'SUCCESS', label: 'Success' },
              { value: 'WARNING', label: 'Warning' },
              { value: 'FAILED', label: 'Failed' },
            ]}
          />
        </div>
      </div>

      <DataTable
        columns={columns}
        data={rows}
        keyExtractor={(row) => row.id}
        emptyTitle="No audit events match your filters"
        footer={
          isPreviewMode ? (
            <Pagination
              currentPage={previewPagination.currentPage}
              totalPages={previewPagination.totalPages}
              totalItems={previewPagination.totalItems}
              startIndex={previewPagination.startIndex}
              endIndex={previewPagination.endIndex}
              onPageChange={previewPagination.setPage}
            />
          ) : (
            <Pagination
              currentPage={livePage}
              totalPages={liveTotalPages}
              totalItems={liveTotal}
              startIndex={liveTotal === 0 ? 0 : (livePage - 1) * PAGE_SIZE + 1}
              endIndex={Math.min(livePage * PAGE_SIZE, liveTotal)}
              onPageChange={setLivePage}
            />
          )
        }
      />
    </div>
  );
}
