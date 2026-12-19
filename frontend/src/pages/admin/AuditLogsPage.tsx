import { useMemo, useState } from 'react';
import { PageHeader } from '@/components/common/PageHeader';
import { SearchBar } from '@/components/common/SearchBar';
import { FilterDropdown } from '@/components/common/FilterDropdown';
import { DataTable, type DataTableColumn } from '@/components/common/DataTable';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Pagination } from '@/components/common/Pagination';
import { useAppData } from '@/context/AppDataContext';
import { useDebounce, usePagination } from '@/hooks';
import type { AuditLog } from '@/types';
import { formatDateTime } from '@/utils/format';

/**
 * Platform audit log view — operational events only, no private financial payloads.
 */
export function AuditLogsPage() {
  const { auditLogs, isPreviewMode } = useAppData();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const debouncedSearch = useDebounce(search, 200);

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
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
  }, [auditLogs, debouncedSearch, roleFilter, statusFilter]);

  const pagination = usePagination(filtered, 10);

  const columns: DataTableColumn<AuditLog>[] = [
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
          {row.targetId ? ` (${row.targetId})` : ''}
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Audit Logs"
        description="Track platform-level administrative and account events without exposing private business financials."
        badge={isPreviewMode ? <StatusBadge status="PENDING" label="Sample Logs" showDot={false} /> : undefined}
      />

      <div className="card flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:max-w-sm">
          <SearchBar
            value={search}
            onChange={(val) => {
              setSearch(val);
              pagination.resetPage();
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
              pagination.resetPage();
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
              pagination.resetPage();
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
        data={pagination.paginatedItems}
        keyExtractor={(row) => row.id}
        emptyTitle="No audit events match your filters"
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
